import pool from "../config/database.js";

const tiposPermitidos = ["ENTRADA", "SALIDA", "AJUSTE"];
const motivosManuales = ["DEVOLUCION", "MERMA", "CONTEO_FISICO", "CORRECCION"];

const idValido = (valor) =>
  /^[1-9]\d*$/.test(String(valor)) && Number.isSafeInteger(Number(valor));

const cantidadValida = (valor) =>
  typeof valor === "number" &&
  Number.isFinite(valor) &&
  valor > 0 &&
  /^\d+(\.\d{1,3})?$/.test(String(valor));

// GET /api/inventario/stock
export const consultarStock = async (_req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT
        p.id,
        p.nombre,
        p.unidad_base,
        p.stock_actual,
        p.stock_minimo,
        p.activo,
        p.imagen_url,
        c.nombre AS categoria,
        (
          SELECT dc.costo_unitario
          FROM detalle_compras dc
          INNER JOIN presentaciones pr ON pr.id = dc.presentacion_id
          WHERE pr.producto_id = p.id
          ORDER BY dc.id DESC
          LIMIT 1
        ) AS costo_unitario
      FROM productos p
      INNER JOIN categorias c ON c.id = p.categoria_id
      ORDER BY p.nombre ASC
    `);

    return res.status(200).json({
      success: true,
      total: resultado.rowCount,
      data: resultado.rows,
    });
  } catch (error) {
    console.error("Error al consultar stock:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al consultar el stock",
    });
  }
};

// GET /api/inventario/movimientos
export const listarMovimientos = async (_req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT
        m.*,
        p.nombre AS producto,
        p.unidad_base,
        u.nombre AS usuario
      FROM movimientos_inventario m
      INNER JOIN productos p ON p.id = m.producto_id
      INNER JOIN usuarios u ON u.id = m.usuario_id
      ORDER BY m.creado_en DESC, m.id DESC
      LIMIT 100
    `);

    return res.status(200).json({
      success: true,
      total: resultado.rowCount,
      data: resultado.rows,
    });
  } catch (error) {
    console.error("Error al listar movimientos:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al consultar los movimientos",
    });
  }
};

// POST /api/inventario/movimientos
export const registrarMovimiento = async (req, res) => {
  const { producto_id, tipo_movimiento, motivo, cantidad, observaciones } =
    req.body ?? {};

  if (!idValido(producto_id)) {
    return res.status(400).json({
      success: false,
      message: "Debe indicar un producto válido",
    });
  }

  if (!tiposPermitidos.includes(tipo_movimiento)) {
    return res.status(400).json({
      success: false,
      message: "El tipo debe ser ENTRADA, SALIDA o AJUSTE",
    });
  }

  if (!motivosManuales.includes(motivo)) {
    return res.status(400).json({
      success: false,
      message: "El motivo indicado no está permitido para movimientos manuales",
    });
  }

  if (!cantidadValida(cantidad)) {
    return res.status(400).json({
      success: false,
      message: "La cantidad debe ser positiva y tener máximo 3 decimales",
    });
  }

  if (
    observaciones != null &&
    (typeof observaciones !== "string" || observaciones.length > 1000)
  ) {
    return res.status(400).json({
      success: false,
      message: "Las observaciones deben ser texto de máximo 1000 caracteres",
    });
  }

  // Evitar movimientos con combinaciones incoherentes.
  const combinacionesValidas = {
    ENTRADA: ["DEVOLUCION", "CORRECCION"],
    SALIDA: ["MERMA", "CORRECCION"],
    AJUSTE: ["CONTEO_FISICO", "CORRECCION"],
  };

  if (!combinacionesValidas[tipo_movimiento].includes(motivo)) {
    return res.status(400).json({
      success: false,
      message: "El motivo no corresponde al tipo de movimiento",
    });
  }

  // Los ajustes necesitan indicar si suman o restan.
  const { direccion } = req.body ?? {};

  if (
    tipo_movimiento === "AJUSTE" &&
    !["SUMAR", "RESTAR"].includes(direccion)
  ) {
    return res.status(400).json({
      success: false,
      message: "Para AJUSTE indique direccion: SUMAR o RESTAR",
    });
  }

  let cliente;

  try {
    cliente = await pool.connect();
    await cliente.query("BEGIN");

    // Bloquear la fila para evitar cambios simultáneos de stock.
    const producto = await cliente.query(
      `SELECT id, nombre, stock_actual, activo
       FROM productos
       WHERE id = $1
       FOR UPDATE`,
      [producto_id],
    );

    if (producto.rowCount === 0) {
      await cliente.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Producto no encontrado",
      });
    }

    if (!producto.rows[0].activo) {
      await cliente.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        message: "No se puede modificar el stock de un producto inactivo",
      });
    }

    const sumar =
      tipo_movimiento === "ENTRADA" ||
      (tipo_movimiento === "AJUSTE" && direccion === "SUMAR");

    // Calcular en PostgreSQL para mantener precisión NUMERIC(14,3).
    const calculo = await cliente.query(
      `SELECT
         $1::numeric(14,3) AS anterior,
         $2::numeric(14,3) AS cantidad,
         CASE
           WHEN $3::boolean
           THEN $1::numeric(14,3) + $2::numeric(14,3)
           ELSE $1::numeric(14,3) - $2::numeric(14,3)
         END AS nuevo`,
      [producto.rows[0].stock_actual, cantidad, sumar],
    );

    const { anterior, nuevo } = calculo.rows[0];

    if (Number(nuevo) < 0) {
      await cliente.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        message: "Stock insuficiente para realizar el movimiento",
      });
    }

    // Actualizar stock.
    await cliente.query(
      `UPDATE productos
       SET stock_actual = $1
       WHERE id = $2`,
      [nuevo, producto_id],
    );

    // Registrar el movimiento en el historial.
    const resultado = await cliente.query(
      `INSERT INTO movimientos_inventario
        (
          producto_id,
          usuario_id,
          tipo_movimiento,
          motivo,
          cantidad,
          stock_anterior,
          stock_nuevo,
          observaciones
        )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        producto_id,
        req.usuario.id,
        tipo_movimiento,
        motivo,
        cantidad,
        anterior,
        nuevo,
        observaciones?.trim() || null,
      ],
    );

    await cliente.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Movimiento de inventario registrado correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    if (cliente) {
      try {
        await cliente.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Error al revertir transacción:", rollbackError);
      }
    }

    console.error("Error al registrar movimiento:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al registrar el movimiento",
    });
  } finally {
    cliente?.release();
  }
};
