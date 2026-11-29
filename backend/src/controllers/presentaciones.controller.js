import pool from "../config/database.js";
import { procesarImagenEntrada } from "../utils/imageStorage.js";

const validarId = (valor) => {
  const id = Number(valor);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

const validarDatos = (body) => {
  const {
    producto_id,
    nombre,
    codigo_barras = null,
    factor_conversion,
    precio_venta,
    imagen_url = null,
  } = body ?? {};

  const productoId = validarId(producto_id);
  if (!productoId) return { error: "El producto_id no es válido" };

  if (
    typeof nombre !== "string" ||
    !nombre.trim() ||
    nombre.trim().length > 100
  ) {
    return { error: "El nombre debe tener entre 1 y 100 caracteres" };
  }

  if (
    codigo_barras != null &&
    (typeof codigo_barras !== "string" ||
      !codigo_barras.trim() ||
      codigo_barras.trim().length > 50)
  ) {
    return { error: "El código de barras no es válido" };
  }

  const factor = Number(factor_conversion);
  const precio = Number(precio_venta);

  if (
    factor_conversion == null ||
    !Number.isFinite(factor) ||
    factor <= 0 ||
    Math.round(factor * 1000) !== factor * 1000
  ) {
    return { error: "El factor debe ser positivo y tener máximo 3 decimales" };
  }

  if (
    precio_venta == null ||
    !Number.isFinite(precio) ||
    precio < 0 ||
    Math.round(precio * 100) !== precio * 100
  ) {
    return {
      error: "El precio debe ser no negativo y tener máximo 2 decimales",
    };
  }

  let imagenFinal = null;
  if (imagen_url != null && imagen_url !== "") {
    try {
      imagenFinal = procesarImagenEntrada(imagen_url, "pres");
    } catch (imgErr) {
      return { error: imgErr.message || "La imagen no es válida" };
    }
  }

  return {
    data: {
      producto_id: productoId,
      nombre: nombre.trim(),
      codigo_barras: codigo_barras?.trim() ?? null,
      factor_conversion: factor,
      precio_venta: precio,
      imagen_url: imagenFinal,
    },
  };
};

const manejarErrorBD = (error, res) => {
  if (error.code === "23505") {
    return res.status(409).json({
      success: false,
      message: "El código de barras o el nombre de presentación ya existe",
    });
  }

  if (error.code === "23503") {
    return res.status(400).json({
      success: false,
      message: "El producto indicado no existe",
    });
  }

  console.error("Error en presentaciones:", error);

  return res.status(500).json({
    success: false,
    message: "Error interno al procesar la presentación",
  });
};

export const listarPresentaciones = async (_req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT
        pr.*,
        p.nombre AS producto,
        p.unidad_base,
        p.stock_actual,
        p.activo AS producto_activo,
        COALESCE(pr.imagen_url, p.imagen_url) AS imagen_url
      FROM presentaciones pr
      INNER JOIN productos p ON p.id = pr.producto_id
      ORDER BY p.nombre, pr.nombre
    `);

    return res.status(200).json({
      success: true,
      total: resultado.rowCount,
      data: resultado.rows,
    });
  } catch (error) {
    return manejarErrorBD(error, res);
  }
};

export const obtenerPresentacionPorId = async (req, res) => {
  const id = validarId(req.params.id);

  if (!id) {
    return res.status(400).json({
      success: false,
      message: "ID de presentación inválido",
    });
  }

  try {
    const resultado = await pool.query(
      `SELECT pr.*, p.nombre AS producto,
              p.unidad_base, p.stock_actual,
              COALESCE(pr.imagen_url, p.imagen_url) AS imagen_url
       FROM presentaciones pr
       JOIN productos p ON p.id = pr.producto_id
       WHERE pr.id = $1`,
      [id],
    );

    if (!resultado.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Presentación no encontrada",
      });
    }

    return res.status(200).json({
      success: true,
      data: resultado.rows[0],
    });
  } catch (error) {
    return manejarErrorBD(error, res);
  }
};

export const crearPresentacion = async (req, res) => {
  const validacion = validarDatos(req.body);

  if (validacion.error) {
    return res.status(400).json({
      success: false,
      message: validacion.error,
    });
  }

  const datos = validacion.data;

  try {
    const producto = await pool.query(
      "SELECT id FROM productos WHERE id = $1 AND activo = true",
      [datos.producto_id],
    );

    if (!producto.rowCount) {
      return res.status(400).json({
        success: false,
        message: "El producto no existe o está desactivado",
      });
    }

    const resultado = await pool.query(
      `INSERT INTO presentaciones
       (producto_id, nombre, codigo_barras,
        factor_conversion, precio_venta, imagen_url)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        datos.producto_id,
        datos.nombre,
        datos.codigo_barras,
        datos.factor_conversion,
        datos.precio_venta,
        datos.imagen_url,
      ],
    );

    return res.status(201).json({
      success: true,
      message: "Presentación registrada correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    return manejarErrorBD(error, res);
  }
};

export const actualizarPresentacion = async (req, res) => {
  const id = validarId(req.params.id);

  if (!id) {
    return res.status(400).json({
      success: false,
      message: "ID de presentación inválido",
    });
  }

  const validacion = validarDatos(req.body);

  if (validacion.error) {
    return res.status(400).json({
      success: false,
      message: validacion.error,
    });
  }

  const datos = validacion.data;

  try {
    const producto = await pool.query(
      "SELECT id FROM productos WHERE id = $1 AND activo = true",
      [datos.producto_id],
    );

    if (!producto.rowCount) {
      return res.status(400).json({
        success: false,
        message: "El producto no existe o está desactivado",
      });
    }

    const resultado = await pool.query(
      `UPDATE presentaciones
       SET producto_id = $1,
           nombre = $2,
           codigo_barras = $3,
           factor_conversion = $4,
           precio_venta = $5,
           imagen_url = COALESCE($6, imagen_url)
       WHERE id = $7
       RETURNING *`,
      [
        datos.producto_id,
        datos.nombre,
        datos.codigo_barras,
        datos.factor_conversion,
        datos.precio_venta,
        datos.imagen_url,
        id,
      ],
    );

    if (!resultado.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Presentación no encontrada",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Presentación actualizada correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    return manejarErrorBD(error, res);
  }
};

export const desactivarPresentacion = async (req, res) => {
  const id = validarId(req.params.id);

  if (!id) {
    return res.status(400).json({
      success: false,
      message: "ID de presentación inválido",
    });
  }

  try {
    const resultado = await pool.query(
      `UPDATE presentaciones
       SET activo = false
       WHERE id = $1 AND activo = true
       RETURNING *`,
      [id],
    );

    if (!resultado.rowCount) {
      const existe = await pool.query(
        "SELECT activo FROM presentaciones WHERE id = $1",
        [id],
      );

      return res.status(existe.rowCount ? 409 : 404).json({
        success: false,
        message: existe.rowCount
          ? "La presentación ya está desactivada"
          : "Presentación no encontrada",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Presentación desactivada correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    return manejarErrorBD(error, res);
  }
};
