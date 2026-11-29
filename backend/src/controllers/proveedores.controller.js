import pool from "../config/database.js";

const camposProveedor = `
  id, nombre, ruc, telefono, email, direccion, activo, creado_en
`;

const limpiarOpcional = (valor) =>
  typeof valor === "string" ? valor.trim() || null : null;

const validarProveedor = (datos) => {
  const { nombre, ruc, telefono, email, direccion } = datos;

  if (typeof nombre !== "string" || !nombre.trim()) {
    return "El nombre del proveedor es obligatorio";
  }

  if (nombre.trim().length > 150) {
    return "El nombre no puede superar los 150 caracteres";
  }

  const opcionales = { ruc, telefono, email, direccion };

  for (const [campo, valor] of Object.entries(opcionales)) {
    if (valor !== undefined && valor !== null && typeof valor !== "string") {
      return `El campo ${campo} debe ser un texto`;
    }
  }

  if (ruc && !/^\d{11}$/.test(ruc.trim())) {
    return "El RUC debe contener exactamente 11 dígitos";
  }

  if (telefono?.trim().length > 20) {
    return "El teléfono no puede superar los 20 caracteres";
  }

  if (email?.trim().length > 150) {
    return "El correo no puede superar los 150 caracteres";
  }

  if (email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return "El correo electrónico no tiene un formato válido";
  }

  return null;
};

// GET /api/proveedores
export const listarProveedores = async (_req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT
        p.id,
        p.nombre,
        p.ruc,
        p.telefono,
        p.email,
        p.direccion,
        p.activo,
        p.creado_en,
        (
          SELECT COUNT(c.id)
          FROM compras c
          WHERE c.proveedor_id = p.id AND c.estado != 'ANULADA'
        ) AS total_compras,
        (
          SELECT COALESCE(SUM(c.total), 0)
          FROM compras c
          WHERE c.proveedor_id = p.id AND c.estado != 'ANULADA'
        ) AS total_comprado,
        (
          SELECT MAX(c.fecha_compra)
          FROM compras c
          WHERE c.proveedor_id = p.id AND c.estado != 'ANULADA'
        ) AS ultima_compra,
        (
          SELECT COUNT(DISTINCT pr.producto_id)
          FROM detalle_compras dc
          INNER JOIN compras c ON c.id = dc.compra_id
          INNER JOIN presentaciones pr ON pr.id = dc.presentacion_id
          WHERE c.proveedor_id = p.id AND c.estado != 'ANULADA'
        ) AS productos_asociados
      FROM proveedores p
      ORDER BY p.nombre ASC
    `);

    return res.status(200).json({
      success: true,
      total: resultado.rowCount,
      data: resultado.rows,
    });
  } catch (error) {
    console.error("Error al listar proveedores:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno al consultar los proveedores",
    });
  }
};

// GET /api/proveedores/:id
export const obtenerProveedorPorId = async (req, res) => {
  const { id } = req.params;

  if (!/^[1-9]\d*$/.test(id)) {
    return res.status(400).json({
      success: false,
      message: "ID de proveedor inválido",
    });
  }

  try {
    const resultado = await pool.query(
      `SELECT
        p.id,
        p.nombre,
        p.ruc,
        p.telefono,
        p.email,
        p.direccion,
        p.activo,
        p.creado_en,
        (
          SELECT COUNT(c.id)
          FROM compras c
          WHERE c.proveedor_id = p.id AND c.estado != 'ANULADA'
        ) AS total_compras,
        (
          SELECT COALESCE(SUM(c.total), 0)
          FROM compras c
          WHERE c.proveedor_id = p.id AND c.estado != 'ANULADA'
        ) AS total_comprado,
        (
          SELECT MAX(c.fecha_compra)
          FROM compras c
          WHERE c.proveedor_id = p.id AND c.estado != 'ANULADA'
        ) AS ultima_compra,
        (
          SELECT COUNT(DISTINCT pr.producto_id)
          FROM detalle_compras dc
          INNER JOIN compras c ON c.id = dc.compra_id
          INNER JOIN presentaciones pr ON pr.id = dc.presentacion_id
          WHERE c.proveedor_id = p.id AND c.estado != 'ANULADA'
        ) AS productos_asociados
      FROM proveedores p
      WHERE p.id = $1`,
      [id],
    );

    if (!resultado.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Proveedor no encontrado",
      });
    }

    return res.status(200).json({
      success: true,
      data: resultado.rows[0],
    });
  } catch (error) {
    console.error("Error al consultar proveedor:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno al consultar el proveedor",
    });
  }
};

// POST /api/proveedores
export const crearProveedor = async (req, res) => {
  const datos = req.body ?? {};
  const errorValidacion = validarProveedor(datos);

  if (errorValidacion) {
    return res.status(400).json({
      success: false,
      message: errorValidacion,
    });
  }

  const { nombre, ruc, telefono, email, direccion } = datos;

  try {
    const resultado = await pool.query(
      `INSERT INTO proveedores
        (nombre, ruc, telefono, email, direccion)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${camposProveedor}`,
      [
        nombre.trim(),
        limpiarOpcional(ruc),
        limpiarOpcional(telefono),
        limpiarOpcional(email),
        limpiarOpcional(direccion),
      ],
    );

    return res.status(201).json({
      success: true,
      message: "Proveedor registrado correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Ya existe un proveedor con ese RUC",
      });
    }

    console.error("Error al registrar proveedor:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno al registrar el proveedor",
    });
  }
};

// PUT /api/proveedores/:id
export const actualizarProveedor = async (req, res) => {
  const { id } = req.params;

  if (!/^[1-9]\d*$/.test(id)) {
    return res.status(400).json({
      success: false,
      message: "ID de proveedor inválido",
    });
  }

  const datos = req.body ?? {};
  const errorValidacion = validarProveedor(datos);

  if (errorValidacion) {
    return res.status(400).json({
      success: false,
      message: errorValidacion,
    });
  }

  const { nombre, ruc, telefono, email, direccion } = datos;

  try {
    const resultado = await pool.query(
      `UPDATE proveedores
       SET nombre = $1,
           ruc = $2,
           telefono = $3,
           email = $4,
           direccion = $5
       WHERE id = $6
       RETURNING ${camposProveedor}`,
      [
        nombre.trim(),
        limpiarOpcional(ruc),
        limpiarOpcional(telefono),
        limpiarOpcional(email),
        limpiarOpcional(direccion),
        id,
      ],
    );

    if (!resultado.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Proveedor no encontrado",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Proveedor actualizado correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Ya existe otro proveedor con ese RUC",
      });
    }

    console.error("Error al actualizar proveedor:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno al actualizar el proveedor",
    });
  }
};

// PATCH /api/proveedores/:id/desactivar
export const desactivarProveedor = async (req, res) => {
  const { id } = req.params;

  if (!/^[1-9]\d*$/.test(id)) {
    return res.status(400).json({
      success: false,
      message: "ID de proveedor inválido",
    });
  }

  try {
    const resultado = await pool.query(
      `UPDATE proveedores
       SET activo = false
       WHERE id = $1
       RETURNING ${camposProveedor}`,
      [id],
    );

    if (!resultado.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Proveedor no encontrado",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Proveedor desactivado correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    console.error("Error al desactivar proveedor:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno al desactivar el proveedor",
    });
  }
};

// PATCH /api/proveedores/:id/activar
export const activarProveedor = async (req, res) => {
  const { id } = req.params;

  if (!/^[1-9]\d*$/.test(id)) {
    return res.status(400).json({
      success: false,
      message: "ID de proveedor inválido",
    });
  }

  try {
    const resultado = await pool.query(
      `UPDATE proveedores
       SET activo = true
       WHERE id = $1
       RETURNING ${camposProveedor}`,
      [id],
    );

    if (!resultado.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Proveedor no encontrado",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Proveedor activado correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    console.error("Error al activar proveedor:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno al activar el proveedor",
    });
  }
};
