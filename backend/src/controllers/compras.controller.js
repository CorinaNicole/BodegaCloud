import pool from "../config/database.js";

// POST /api/compras
export const registrarCompra = async (req, res) => {
  const {
    proveedor_id,
    tipo_comprobante = "NINGUNO",
    numero_comprobante = null,
    observaciones = null,
    detalles,
  } = req.body ?? {};

  const tiposPermitidos = ["NINGUNO", "BOLETA", "FACTURA", "OTRO"];

  const idValido = (valor) =>
    (typeof valor === "number" && Number.isSafeInteger(valor) && valor > 0) ||
    (typeof valor === "string" && /^[1-9]\d*$/.test(valor));

  const decimalValido = (valor, enteros, decimales, positivo = false) => {
    if (typeof valor !== "number" && typeof valor !== "string") return false;

    const texto = String(valor);
    const patron = new RegExp(`^\\d{1,${enteros}}(?:\\.\\d{1,${decimales}})?$`);

    return (
      patron.test(texto) &&
      Number.isFinite(Number(texto)) &&
      (positivo ? Number(texto) > 0 : Number(texto) >= 0)
    );
  };

  if (!idValido(proveedor_id)) {
    return res.status(400).json({
      success: false,
      message: "El proveedor es obligatorio y debe tener un ID válido",
    });
  }

  if (!tiposPermitidos.includes(tipo_comprobante)) {
    return res.status(400).json({
      success: false,
      message: "Tipo de comprobante inválido",
    });
  }

  if (
    numero_comprobante !== null &&
    (typeof numero_comprobante !== "string" || numero_comprobante.length > 50)
  ) {
    return res.status(400).json({
      success: false,
      message: "Número de comprobante inválido",
    });
  }

  if (observaciones !== null && typeof observaciones !== "string") {
    return res.status(400).json({
      success: false,
      message: "Las observaciones deben ser un texto",
    });
  }

  if (!Array.isArray(detalles) || detalles.length === 0) {
    return res.status(400).json({
      success: false,
      message: "La compra debe contener al menos una presentación",
    });
  }

  for (const detalle of detalles) {
    if (
      !detalle ||
      !idValido(detalle.presentacion_id) ||
      !decimalValido(detalle.cantidad, 11, 3, true) ||
      !decimalValido(detalle.costo_unitario, 10, 2)
    ) {
      return res.status(400).json({
        success: false,
        message: "Uno o más detalles de compra son inválidos",
      });
    }
  }

  let cliente;

  try {
    cliente = await pool.connect();
    await cliente.query("BEGIN");

    const proveedor = await cliente.query(
      `SELECT id, activo
       FROM proveedores
       WHERE id = $1`,
      [proveedor_id],
    );

    if (!proveedor.rowCount || !proveedor.rows[0].activo) {
      await cliente.query("ROLLBACK");

      return res.status(400).json({
        success: false,
        message: "El proveedor no existe o está inactivo",
      });
    }

    // Bloquear productos en orden fijo para evitar conflictos.
    const presentaciones = new Map();

    for (const detalle of detalles) {
      const id = String(detalle.presentacion_id);

      if (!presentaciones.has(id)) {
        const resultado = await cliente.query(
          `SELECT
             pr.id,
             pr.producto_id,
             pr.factor_conversion,
             pr.activo AS presentacion_activa,
             p.activo AS producto_activo
           FROM presentaciones pr
           JOIN productos p ON p.id = pr.producto_id
           WHERE pr.id = $1`,
          [id],
        );

        if (
          !resultado.rowCount ||
          !resultado.rows[0].presentacion_activa ||
          !resultado.rows[0].producto_activo
        ) {
          await cliente.query("ROLLBACK");

          return res.status(400).json({
            success: false,
            message: `La presentación ${id} no existe o está inactiva`,
          });
        }

        presentaciones.set(id, resultado.rows[0]);
      }
    }

    const productosIds = [
      ...new Set([...presentaciones.values()].map((p) => p.producto_id)),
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

      if (!resultado.rowCount || !resultado.rows[0].activo) {
        await cliente.query("ROLLBACK");

        return res.status(400).json({
          success: false,
          message: "Uno de los productos está inactivo",
        });
      }

      stocks.set(String(productoId), resultado.rows[0].stock_actual);
    }

    const compra = await cliente.query(
      `INSERT INTO compras (
         proveedor_id, usuario_id, tipo_comprobante,
         numero_comprobante, observaciones
       )
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        proveedor_id,
        req.usuario.id,
        tipo_comprobante,
        numero_comprobante?.trim() || null,
        observaciones?.trim() || null,
      ],
    );

    const compraId = compra.rows[0].id;
    const detallesRegistrados = [];

    for (const detalle of detalles) {
      const presentacion = presentaciones.get(String(detalle.presentacion_id));

      const registro = await cliente.query(
        `INSERT INTO detalle_compras (
           compra_id, presentacion_id, cantidad, costo_unitario
         )
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [
          compraId,
          detalle.presentacion_id,
          detalle.cantidad,
          detalle.costo_unitario,
        ],
      );

      detallesRegistrados.push(registro.rows[0]);

      const productoId = String(presentacion.producto_id);
      const stockAnterior = stocks.get(productoId);

      const calculo = await cliente.query(
        `SELECT
           ($1::numeric * $2::numeric)::numeric(14,3) AS cantidad_base,
           ($3::numeric + $1::numeric * $2::numeric)::numeric(14,3)
             AS stock_nuevo`,
        [detalle.cantidad, presentacion.factor_conversion, stockAnterior],
      );

      const { cantidad_base, stock_nuevo } = calculo.rows[0];

      if (Number(cantidad_base) <= 0) {
        throw new Error("Cantidad base inválida");
      }

      await cliente.query(
        `UPDATE productos
         SET stock_actual = $1
         WHERE id = $2`,
        [stock_nuevo, productoId],
      );

      await cliente.query(
        `INSERT INTO movimientos_inventario (
           producto_id, usuario_id, tipo_movimiento,
           motivo, cantidad, stock_anterior,
           stock_nuevo, compra_id, observaciones
         )
         VALUES (
           $1, $2, 'ENTRADA', 'COMPRA',
           $3, $4, $5, $6, $7
         )`,
        [
          productoId,
          req.usuario.id,
          cantidad_base,
          stockAnterior,
          stock_nuevo,
          compraId,
          "Ingreso automático por compra",
        ],
      );

      stocks.set(productoId, stock_nuevo);
    }

    const total = await cliente.query(
      `SELECT COALESCE(SUM(subtotal), 0)::numeric(12,2) AS total
       FROM detalle_compras
       WHERE compra_id = $1`,
      [compraId],
    );

    const compraActualizada = await cliente.query(
      `UPDATE compras
       SET total = $1
       WHERE id = $2
       RETURNING *`,
      [total.rows[0].total, compraId],
    );

    await cliente.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Compra registrada correctamente",
      data: {
        ...compraActualizada.rows[0],
        detalles: detallesRegistrados,
      },
    });
  } catch (error) {
    if (cliente) {
      try {
        await cliente.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Error al revertir compra:", rollbackError);
      }
    }

    console.error("Error al registrar compra:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al registrar la compra",
    });
  } finally {
    cliente?.release();
  }
};

/**
 * GET /api/compras
 * Listar todas las compras registradas.
 */
export const listarCompras = async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT
        c.id,
        c.proveedor_id,
        p.nombre AS proveedor,
        c.usuario_id,
        c.fecha_compra,
        c.tipo_comprobante,
        c.numero_comprobante,
        c.total,
        c.estado,
        c.observaciones,
        c.creado_en,
        (
          SELECT COALESCE(SUM(dc.cantidad), 0)
          FROM detalle_compras dc
          WHERE dc.compra_id = c.id
        ) AS total_items,
        (
          SELECT COUNT(dc.id)
          FROM detalle_compras dc
          WHERE dc.compra_id = c.id
        ) AS cantidad_productos
      FROM compras c
      INNER JOIN proveedores p
        ON p.id = c.proveedor_id
      ORDER BY c.fecha_compra DESC, c.id DESC
    `);

    return res.status(200).json({
      success: true,
      total: resultado.rowCount,
      data: resultado.rows,
    });
  } catch (error) {
    console.error("Error al listar compras:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al listar las compras",
    });
  }
};

/**
 * GET /api/compras/:id
 * Consultar una compra con sus detalles.
 */
export const obtenerCompraPorId = async (req, res) => {
  const { id } = req.params;

  if (!/^[1-9]\d*$/.test(id)) {
    return res.status(400).json({
      success: false,
      message: "El ID de la compra no es válido",
    });
  }

  try {
    const compra = await pool.query(
      `
      SELECT
        c.*,
        p.nombre AS proveedor
      FROM compras c
      INNER JOIN proveedores p
        ON p.id = c.proveedor_id
      WHERE c.id = $1
      `,
      [id],
    );

    if (compra.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Compra no encontrada",
      });
    }

    const detalles = await pool.query(
      `
      SELECT
        dc.id,
        dc.compra_id,
        dc.presentacion_id,
        pr.nombre AS presentacion,
        pr.factor_conversion,
        pr.producto_id,
        p.nombre AS producto,
        p.unidad_base,
        dc.cantidad,
        dc.costo_unitario,
        dc.subtotal
      FROM detalle_compras dc
      INNER JOIN presentaciones pr
        ON pr.id = dc.presentacion_id
      INNER JOIN productos p
        ON p.id = pr.producto_id
      WHERE dc.compra_id = $1
      ORDER BY dc.id ASC
      `,
      [id],
    );

    return res.status(200).json({
      success: true,
      data: {
        ...compra.rows[0],
        detalles: detalles.rows,
      },
    });
  } catch (error) {
    console.error("Error al consultar compra:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al consultar la compra",
    });
  }
};

/**
 * PATCH /api/compras/:id/anular
 * Anulación lógica y segura de una compra registrada.
 * - Verifica que la compra esté en estado REGISTRADA.
 * - Valida que cada producto cuente con existencias suficientes en stock_actual para revertir.
 * - Descuenta el stock y registra una SALIDA por ANULACION_COMPRA en Kardex con trazabilidad total.
 * - No elimina físicamente la compra ni sus registros de auditoría.
 */
export const anularCompra = async (req, res) => {
  const { id } = req.params;

  if (!/^[1-9]\d*$/.test(id)) {
    return res.status(400).json({
      success: false,
      message: "El ID de la compra no es válido",
    });
  }

  let cliente;

  try {
    cliente = await pool.connect();
    await cliente.query("BEGIN");

    // 1. Obtener y bloquear la compra
    const compraRes = await cliente.query(
      `SELECT * FROM compras WHERE id = $1 FOR UPDATE`,
      [id]
    );

    if (compraRes.rowCount === 0) {
      await cliente.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Compra no encontrada",
      });
    }

    const compra = compraRes.rows[0];

    if (compra.estado === "ANULADA") {
      await cliente.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "La compra ya se encuentra anulada previamente",
      });
    }

    // 2. Obtener los detalles de la compra con sus productos asociados
    const detallesRes = await cliente.query(
      `SELECT
         dc.id,
         dc.compra_id,
         dc.presentacion_id,
         dc.cantidad,
         pr.producto_id,
         pr.factor_conversion,
         p.nombre AS producto_nombre,
         p.stock_actual,
         (dc.cantidad * pr.factor_conversion)::numeric(14,3) AS cantidad_base
       FROM detalle_compras dc
       JOIN presentaciones pr ON pr.id = dc.presentacion_id
       JOIN productos p ON p.id = pr.producto_id
       WHERE dc.compra_id = $1
       ORDER BY pr.producto_id ASC`,
      [id]
    );

    if (detallesRes.rowCount === 0) {
      await cliente.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "La compra no contiene líneas de detalle válidas para revertir",
      });
    }

    // 3. Agrupar la cantidad base total por producto para validar stock disponible
    const productosMap = new Map();
    for (const item of detallesRes.rows) {
      const pId = String(item.producto_id);
      if (!productosMap.has(pId)) {
        productosMap.set(pId, {
          productoId: item.producto_id,
          nombre: item.producto_nombre,
          cantidadRevertir: 0,
        });
      }
      productosMap.get(pId).cantidadRevertir += Number(item.cantidad_base);
    }

    // Bloquear productos en orden y verificar existencias suficientes
    for (const [pId, pData] of productosMap.entries()) {
      const prodLock = await cliente.query(
        `SELECT id, nombre, stock_actual, activo 
         FROM productos 
         WHERE id = $1 
         FOR UPDATE`,
        [pId]
      );

      if (prodLock.rowCount === 0) {
        await cliente.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: `El producto ID ${pId} asociado a la compra no existe en la base de datos`,
        });
      }

      const prod = prodLock.rows[0];
      const stockActual = Number(prod.stock_actual);

      if (stockActual < pData.cantidadRevertir) {
        await cliente.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: `No es posible anular la compra: el producto «${prod.nombre}» cuenta con stock de ${stockActual} UND, insuficiente para revertir las ${pData.cantidadRevertir} UND ingresadas debido a operaciones o ventas posteriores.`,
        });
      }

      pData.stockActual = stockActual;
    }

    // 4. Aplicar la reversión de inventario y registrar en Kardex
    for (const [pId, pData] of productosMap.entries()) {
      const stockAnterior = pData.stockActual;
      const stockNuevo = Number((stockAnterior - pData.cantidadRevertir).toFixed(3));

      // Actualizar stock del producto
      await cliente.query(
        `UPDATE productos
         SET stock_actual = $1
         WHERE id = $2`,
        [stockNuevo, pId]
      );

      // Registrar movimiento de auditoría en Kardex (motivo 'DEVOLUCION' compatible con ck_movimiento_motivo)
      await cliente.query(
        `INSERT INTO movimientos_inventario (
           producto_id, usuario_id, tipo_movimiento,
           motivo, cantidad, stock_anterior,
           stock_nuevo, compra_id, observaciones
         )
         VALUES (
           $1, $2, 'SALIDA',
           'DEVOLUCION', $3, $4,
           $5, $6, $7
         )`,
        [
          pId,
          req.usuario.id,
          pData.cantidadRevertir,
          stockAnterior,
          stockNuevo,
          id,
          `Salida por anulación y devolución de compra #${id}`,
        ]
      );
    }

    // 5. Marcar compra como ANULADA sin eliminarla físicamente
    const ahoraIso = new Date().toISOString();
    const observacionAnulacion = `Anulada por usuario ID ${req.usuario.id} (${req.usuario.nombre || req.usuario.rol}) el ${ahoraIso}`;
    
    const compraActualizada = await cliente.query(
      `UPDATE compras
       SET estado = 'ANULADA',
           observaciones = CASE 
             WHEN observaciones IS NULL OR observaciones = '' THEN $1
             ELSE observaciones || ' | ' || $1
           END
       WHERE id = $2
       RETURNING *`,
      [observacionAnulacion, id]
    );

    await cliente.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: `Compra #${id} anulada exitosamente y stock revertido en inventario/Kardex`,
      data: compraActualizada.rows[0],
    });
  } catch (error) {
    if (cliente) {
      try {
        await cliente.query("ROLLBACK");
      } catch (rbErr) {
        console.error("Error al revertir anulación de compra:", rbErr);
      }
    }

    console.error("Error al anular compra:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al anular la compra",
    });
  } finally {
    cliente?.release();
  }
};
