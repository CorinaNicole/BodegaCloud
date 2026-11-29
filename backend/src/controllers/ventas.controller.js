import pool from "../config/database.js";

const idValido = (valor) =>
  (typeof valor === "number" && Number.isSafeInteger(valor) && valor > 0) ||
  (typeof valor === "string" && /^[1-9]\d*$/.test(valor));

const decimalValido = (valor, enteros, decimales, positivo = false) => {
  if (typeof valor !== "string" && typeof valor !== "number") return false;

  const texto = String(valor);
  const patron = new RegExp(`^\\d{1,${enteros}}(?:\\.\\d{1,${decimales}})?$`);

  return (
    patron.test(texto) &&
    Number.isFinite(Number(texto)) &&
    (positivo ? Number(texto) > 0 : Number(texto) >= 0)
  );
};

// POST /api/ventas
export const registrarVenta = async (req, res) => {
  const {
    detalles,
    pagos,
    descuento = 0,
    observaciones = null,
  } = req.body ?? {};

  if (!Array.isArray(detalles) || detalles.length === 0) {
    return res.status(400).json({
      success: false,
      message: "La venta debe contener al menos un producto",
    });
  }

  if (!decimalValido(descuento, 10, 2)) {
    return res.status(400).json({
      success: false,
      message: "El descuento es inválido",
    });
  }

  if (
    observaciones !== null &&
    (typeof observaciones !== "string" || observaciones.length > 5000)
  ) {
    return res.status(400).json({
      success: false,
      message: "Las observaciones son inválidas",
    });
  }

  for (const detalle of detalles) {
    if (
      !detalle ||
      !idValido(detalle.presentacion_id) ||
      !decimalValido(detalle.cantidad, 11, 3, true)
    ) {
      return res.status(400).json({
        success: false,
        message: "Uno o más detalles de venta son inválidos",
      });
    }
  }

  const metodosPermitidos = ["EFECTIVO", "YAPE", "PLIN"];

  if (!Array.isArray(pagos) || pagos.length === 0) {
    return res.status(400).json({
      success: false,
      message: "Debes registrar al menos un pago",
    });
  }

  for (const pago of pagos) {
    if (
      !pago ||
      !metodosPermitidos.includes(pago.metodo_pago) ||
      !decimalValido(pago.monto, 10, 2, true) ||
      (pago.referencia != null &&
        (typeof pago.referencia !== "string" || pago.referencia.length > 100))
    ) {
      return res.status(400).json({
        success: false,
        message: "Uno o más pagos son inválidos",
      });
    }
  }

  let cliente;

  try {
    cliente = await pool.connect();
    await cliente.query("BEGIN");

    // 1. Bloquear primero la caja para mantener un orden consistente
    // con la anulación y el cierre de caja.
    const cajaResultado = await cliente.query(
      `SELECT id
       FROM sesiones_caja
       WHERE usuario_id = $1
         AND estado = 'ABIERTA'
       FOR UPDATE`,
      [req.usuario.id],
    );

    if (cajaResultado.rows.length === 0) {
      await cliente.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "Debes abrir una caja antes de registrar ventas",
      });
    }

    const sesionCajaId = cajaResultado.rows[0].id;

    // 2. Obtener presentaciones y precios desde PostgreSQL.
    const presentaciones = new Map();

    for (const detalle of detalles) {
      const id = String(detalle.presentacion_id);

      if (presentaciones.has(id)) continue;

      const resultado = await cliente.query(
        `SELECT
           pr.id,
           pr.producto_id,
           pr.factor_conversion,
           pr.precio_venta,
           pr.activo AS presentacion_activa,
           p.activo AS producto_activo
         FROM presentaciones pr
         JOIN productos p ON p.id = pr.producto_id
         WHERE pr.id = $1`,
        [id],
      );

      const presentacion = resultado.rows[0];

      if (
        !presentacion ||
        !presentacion.presentacion_activa ||
        !presentacion.producto_activo
      ) {
        await cliente.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: `La presentación ${id} no existe o está inactiva`,
        });
      }

      presentaciones.set(id, presentacion);
    }

    // 3. Bloquear productos en orden fijo para minimizar interbloqueos.
    const productosIds = [
      ...new Set(
        [...presentaciones.values()].map((p) => String(p.producto_id)),
      ),
    ].sort((a, b) =>
      BigInt(a) < BigInt(b) ? -1 : BigInt(a) > BigInt(b) ? 1 : 0,
    );

    const stocks = new Map();

    for (const productoId of productosIds) {
      const resultado = await cliente.query(
        `SELECT id, stock_actual, activo
         FROM productos
         WHERE id = $1
         FOR UPDATE`,
        [productoId],
      );

      const producto = resultado.rows[0];

      if (!producto || !producto.activo) {
        await cliente.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: "Uno de los productos está inactivo",
        });
      }

      stocks.set(String(productoId), producto.stock_actual);
    }

    // 4. Calcular subtotales y cantidades en PostgreSQL.
    const lineas = [];
    let subtotalCentimos = 0;

    for (const detalle of detalles) {
      const presentacion = presentaciones.get(String(detalle.presentacion_id));

      const calculo = await cliente.query(
        `SELECT
           round($1::numeric * $2::numeric, 3) AS cantidad_base,
           round($1::numeric * $3::numeric, 2) AS subtotal`,
        [
          detalle.cantidad,
          presentacion.factor_conversion,
          presentacion.precio_venta,
        ],
      );

      const { cantidad_base, subtotal } = calculo.rows[0];

      if (Number(cantidad_base) <= 0) {
        await cliente.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: "La cantidad convertida debe ser mayor que cero",
        });
      }

      subtotalCentimos += Math.round(Number(subtotal) * 100);

      lineas.push({
        presentacion_id: detalle.presentacion_id,
        producto_id: String(presentacion.producto_id),
        cantidad: detalle.cantidad,
        cantidad_base,
        precio_unitario: presentacion.precio_venta,
      });
    }

    const descuentoCentimos = Math.round(Number(descuento) * 100);
    const totalCentimos = subtotalCentimos - descuentoCentimos;

    if (totalCentimos < 0) {
      await cliente.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "El descuento no puede superar el subtotal",
      });
    }

    if (totalCentimos === 0) {
      await cliente.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "El total de la venta debe ser mayor que cero",
      });
    }

    const pagosCentimos = pagos.reduce(
      (suma, pago) => suma + Math.round(Number(pago.monto) * 100),
      0,
    );

    if (pagosCentimos !== totalCentimos) {
      await cliente.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "La suma de los pagos debe coincidir con el total",
      });
    }

    // 5. Comprobar el stock acumulado por producto.
    const cantidadesPorProducto = new Map();

    for (const linea of lineas) {
      const anterior = cantidadesPorProducto.get(linea.producto_id) || 0;
      cantidadesPorProducto.set(
        linea.producto_id,
        anterior + Number(linea.cantidad_base),
      );
    }

    for (const [productoId, cantidad] of cantidadesPorProducto) {
      if (cantidad > Number(stocks.get(productoId))) {
        await cliente.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: `Stock insuficiente para el producto ${productoId}`,
        });
      }
    }

    const subtotal = (subtotalCentimos / 100).toFixed(2);
    const total = (totalCentimos / 100).toFixed(2);

    // 6. Registrar cabecera de venta vinculada a la caja abierta.
    const venta = await cliente.query(
      `INSERT INTO ventas (
         usuario_id,
         sesion_caja_id,
         subtotal,
         descuento,
         total,
         observaciones
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        req.usuario.id,
        sesionCajaId,
        subtotal,
        (descuentoCentimos / 100).toFixed(2),
        total,
        observaciones?.trim() || null,
      ],
    );

    const ventaId = venta.rows[0].id;
    const detallesRegistrados = [];

    // 7. Registrar detalles, descontar stock y guardar movimientos.
    for (const linea of lineas) {
      const registro = await cliente.query(
        `INSERT INTO detalle_ventas (
           venta_id, presentacion_id, cantidad, precio_unitario
         )
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [ventaId, linea.presentacion_id, linea.cantidad, linea.precio_unitario],
      );

      detallesRegistrados.push(registro.rows[0]);

      const stockAnterior = stocks.get(linea.producto_id);

      const calculoStock = await cliente.query(
        `SELECT
           ($1::numeric - $2::numeric)::numeric(14,3) AS stock_nuevo`,
        [stockAnterior, linea.cantidad_base],
      );

      const stockNuevo = calculoStock.rows[0].stock_nuevo;

      await cliente.query(
        `UPDATE productos
         SET stock_actual = $1
         WHERE id = $2`,
        [stockNuevo, linea.producto_id],
      );

      await cliente.query(
        `INSERT INTO movimientos_inventario (
           producto_id, usuario_id, tipo_movimiento,
           motivo, cantidad, stock_anterior,
           stock_nuevo, venta_id, observaciones
         )
         VALUES (
           $1, $2, 'SALIDA', 'VENTA',
           $3, $4, $5, $6, $7
         )`,
        [
          linea.producto_id,
          req.usuario.id,
          linea.cantidad_base,
          stockAnterior,
          stockNuevo,
          ventaId,
          "Salida automática por venta",
        ],
      );

      stocks.set(linea.producto_id, stockNuevo);
    }

    // 8. Registrar pagos.
    const pagosRegistrados = [];

    for (const pago of pagos) {
      const registro = await cliente.query(
        `INSERT INTO pagos (
           venta_id, metodo_pago, monto, referencia
         )
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [
          ventaId,
          pago.metodo_pago,
          pago.monto,
          pago.referencia?.trim() || null,
        ],
      );

      pagosRegistrados.push(registro.rows[0]);
    }

    await cliente.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Venta registrada correctamente",
      data: {
        ...venta.rows[0],
        detalles: detallesRegistrados,
        pagos: pagosRegistrados,
      },
    });
  } catch (error) {
    if (cliente) {
      try {
        await cliente.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Error al revertir venta:", rollbackError);
      }
    }

    console.error("Error al registrar venta:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al registrar la venta",
    });
  } finally {
    cliente?.release();
  }
};

export const listarVentas = async (_req, res) => {
  try {
    const resultado = await pool.query(
      `SELECT
         v.id,
         v.usuario_id,
         u.nombre AS usuario,
         v.fecha_venta,
         v.subtotal,
         v.descuento,
         v.total,
         v.estado,
         v.observaciones,
         v.creado_en,
         v.sesion_caja_id,
         COALESCE(
           (SELECT SUM(dv.cantidad) FROM detalle_ventas dv WHERE dv.venta_id = v.id),
           0
         ) AS cantidad_articulos,
         COALESCE(
           (SELECT json_agg(json_build_object(
              'id', pg.id,
              'metodo_pago', pg.metodo_pago,
              'monto', pg.monto,
              'referencia', pg.referencia,
              'fecha_pago', pg.fecha_pago
            ))
            FROM pagos pg
            WHERE pg.venta_id = v.id),
           '[]'::json
         ) AS pagos
       FROM ventas v
       INNER JOIN usuarios u ON u.id = v.usuario_id
       ORDER BY v.fecha_venta DESC, v.id DESC`,
    );

    return res.status(200).json({
      success: true,
      total: resultado.rowCount,
      data: resultado.rows,
    });
  } catch (error) {
    console.error("Error al listar ventas:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al listar las ventas",
    });
  }
};

export const obtenerVentaPorId = async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^[1-9]\d*$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "ID de venta inválido",
      });
    }

    const venta = await pool.query(
      `SELECT
         v.*,
         u.nombre AS usuario
       FROM ventas v
       INNER JOIN usuarios u ON u.id = v.usuario_id
       WHERE v.id = $1`,
      [id],
    );

    if (venta.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Venta no encontrada",
      });
    }

    const detalles = await pool.query(
      `SELECT
         dv.id,
         dv.venta_id,
         dv.presentacion_id,
         p.nombre AS presentacion,
         pr.id AS producto_id,
         pr.nombre AS producto,
         dv.cantidad,
         dv.precio_unitario,
         dv.subtotal
       FROM detalle_ventas dv
       INNER JOIN presentaciones p ON p.id = dv.presentacion_id
       INNER JOIN productos pr ON pr.id = p.producto_id
       WHERE dv.venta_id = $1
       ORDER BY dv.id`,
      [id],
    );

    const pagos = await pool.query(
      `SELECT
         id,
         venta_id,
         metodo_pago,
         monto,
         referencia,
         fecha_pago
       FROM pagos
       WHERE venta_id = $1
       ORDER BY id`,
      [id],
    );

    return res.status(200).json({
      success: true,
      data: {
        ...venta.rows[0],
        detalles: detalles.rows,
        pagos: pagos.rows,
      },
    });
  } catch (error) {
    console.error("Error al consultar venta:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al consultar la venta",
    });
  }
};

// PATCH /api/ventas/:id/anular
export const anularVenta = async (req, res) => {
  const { id } = req.params;

  if (!idValido(id)) {
    return res.status(400).json({
      success: false,
      message: "ID de venta inválido",
    });
  }

  let cliente;

  try {
    cliente = await pool.connect();
    await cliente.query("BEGIN");

    // Leer la caja asociada sin bloquear la venta todavía.
    // Así podremos bloquear primero caja -> venta -> productos.
    const ventaReferencia = await cliente.query(
      `SELECT sesion_caja_id
       FROM ventas
       WHERE id = $1`,
      [id],
    );

    if (ventaReferencia.rowCount === 0) {
      await cliente.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Venta no encontrada",
      });
    }

    const sesionCajaId = ventaReferencia.rows[0].sesion_caja_id;

    // Bloquear primero la caja, si esta venta pertenece a una sesión.
    if (sesionCajaId !== null) {
      const resultadoCaja = await cliente.query(
        `SELECT estado
         FROM sesiones_caja
         WHERE id = $1
         FOR UPDATE`,
        [sesionCajaId],
      );

      if (
        resultadoCaja.rows.length === 0 ||
        resultadoCaja.rows[0].estado !== "ABIERTA"
      ) {
        await cliente.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: "No se puede anular una venta asociada a una caja cerrada",
        });
      }
    }

    // Bloquear después la venta para impedir anulaciones simultáneas.
    const resultadoVenta = await cliente.query(
      `SELECT id, estado, sesion_caja_id
       FROM ventas
       WHERE id = $1
       FOR UPDATE`,
      [id],
    );

    if (resultadoVenta.rowCount === 0) {
      await cliente.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Venta no encontrada",
      });
    }

    // Comprobación defensiva: no continuar si cambió la asociación a caja.
    if (resultadoVenta.rows[0].sesion_caja_id !== sesionCajaId) {
      await cliente.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message:
          "La sesión de caja asociada a la venta cambió; inténtalo nuevamente",
      });
    }

    if (resultadoVenta.rows[0].estado !== "REGISTRADA") {
      await cliente.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "La venta no está registrada o ya fue anulada",
      });
    }

    // Recuperar las cantidades originales descontadas.
    const movimientos = await cliente.query(
      `SELECT producto_id, SUM(cantidad) AS cantidad
       FROM movimientos_inventario
       WHERE venta_id = $1
         AND tipo_movimiento = 'SALIDA'
         AND motivo = 'VENTA'
       GROUP BY producto_id`,
      [id],
    );

    if (movimientos.rowCount === 0) {
      throw new Error("La venta no tiene movimientos de inventario");
    }

    // Verificar integridad de movimientos por producto vendido.
    const detalles = await cliente.query(
      `SELECT DISTINCT p.producto_id
       FROM detalle_ventas dv
       INNER JOIN presentaciones p ON p.id = dv.presentacion_id
       WHERE dv.venta_id = $1`,
      [id],
    );

    const cantidades = new Map(
      movimientos.rows.map((m) => [String(m.producto_id), m.cantidad]),
    );

    if (
      detalles.rowCount === 0 ||
      detalles.rows.some((d) => !cantidades.has(String(d.producto_id))) ||
      cantidades.size !== detalles.rowCount
    ) {
      throw new Error("Los movimientos de la venta están incompletos");
    }

    // Bloquear productos en orden ascendente, después de caja y venta.
    const productosIds = [...cantidades.keys()].sort((a, b) =>
      BigInt(a) < BigInt(b) ? -1 : BigInt(a) > BigInt(b) ? 1 : 0,
    );

    const devoluciones = [];

    for (const productoId of productosIds) {
      const producto = await cliente.query(
        `SELECT id, stock_actual
         FROM productos
         WHERE id = $1
         FOR UPDATE`,
        [productoId],
      );

      if (producto.rowCount === 0) {
        throw new Error(`Producto ${productoId} no encontrado`);
      }

      const cantidad = cantidades.get(productoId);
      const stockAnterior = producto.rows[0].stock_actual;

      const calculo = await cliente.query(
        `SELECT
           ($1::numeric + $2::numeric)::numeric(14,3) AS stock_nuevo`,
        [stockAnterior, cantidad],
      );

      const stockNuevo = calculo.rows[0].stock_nuevo;

      await cliente.query(
        `UPDATE productos
         SET stock_actual = $1
         WHERE id = $2`,
        [stockNuevo, productoId],
      );

      await cliente.query(
        `INSERT INTO movimientos_inventario (
           producto_id,
           usuario_id,
           tipo_movimiento,
           motivo,
           cantidad,
           stock_anterior,
           stock_nuevo,
           venta_id,
           observaciones
         )
         VALUES (
           $1, $2, 'ENTRADA', 'DEVOLUCION',
           $3, $4, $5, $6, $7
         )`,
        [
          productoId,
          req.usuario.id,
          cantidad,
          stockAnterior,
          stockNuevo,
          id,
          "Devolución automática por anulación de venta",
        ],
      );

      devoluciones.push({
        producto_id: productoId,
        cantidad_devuelta: cantidad,
        stock_anterior: stockAnterior,
        stock_nuevo: stockNuevo,
      });
    }

    const ventaAnulada = await cliente.query(
      `UPDATE ventas
       SET estado = 'ANULADA'
       WHERE id = $1
       RETURNING *`,
      [id],
    );

    await cliente.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "Venta anulada y stock devuelto correctamente",
      data: {
        venta: ventaAnulada.rows[0],
        devoluciones,
      },
    });
  } catch (error) {
    if (cliente) {
      try {
        await cliente.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Error al revertir anulación:", rollbackError);
      }
    }

    console.error("Error al anular venta:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al anular la venta",
    });
  } finally {
    cliente?.release();
  }
};
