import pool from "../config/database.js";

// GET /api/productos
// Listar productos con su categoría y stock.
export const listarProductos = async (_req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT
        p.id,
        p.nombre,
        p.descripcion,
        p.categoria_id,
        c.nombre AS categoria,
        p.unidad_base,
        p.stock_actual,
        p.stock_minimo,
        p.activo,
        p.creado_en
      FROM productos p
      INNER JOIN categorias c
        ON p.categoria_id = c.id
      ORDER BY p.nombre ASC
    `);

    return res.status(200).json({
      success: true,
      total: resultado.rowCount,
      data: resultado.rows,
    });
  } catch (error) {
    console.error("Error al listar productos:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al consultar los productos",
    });
  }
};

// POST /api/productos
export const crearProducto = async (req, res) => {
  try {
    const {
      categoria_id,
      nombre,
      descripcion,
      unidad_base = "UND",
      stock_minimo = 0,
    } = req.body ?? {};

    const categoriaId = Number(categoria_id);

    if (!Number.isSafeInteger(categoriaId) || categoriaId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Debe indicar una categoría válida",
      });
    }

    if (
      typeof nombre !== "string" ||
      !nombre.trim() ||
      nombre.trim().length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "El nombre es obligatorio y debe tener máximo 150 caracteres",
      });
    }

    if (descripcion != null && typeof descripcion !== "string") {
      return res.status(400).json({
        success: false,
        message: "La descripción debe ser un texto",
      });
    }

    if (!["UND", "KG", "L"].includes(unidad_base)) {
      return res.status(400).json({
        success: false,
        message: "La unidad base debe ser UND, KG o L",
      });
    }

    if (
      typeof stock_minimo !== "number" ||
      !Number.isFinite(stock_minimo) ||
      stock_minimo < 0 ||
      Math.round(stock_minimo * 1000) !== stock_minimo * 1000
    ) {
      return res.status(400).json({
        success: false,
        message:
          "El stock mínimo debe ser un número no negativo con máximo 3 decimales",
      });
    }

    const resultado = await pool.query(
      `INSERT INTO productos
        (categoria_id, nombre, descripcion, unidad_base, stock_minimo)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        categoriaId,
        nombre.trim(),
        descripcion?.trim() || null,
        unidad_base,
        stock_minimo,
      ],
    );

    return res.status(201).json({
      success: true,
      message: "Producto registrado correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    if (error.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "La categoría indicada no existe",
      });
    }

    console.error("Error al crear producto:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al registrar el producto",
    });
  }
};

// PUT /api/productos/:id
export const actualizarProducto = async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "El ID del producto no es válido",
      });
    }

    const { categoria_id, nombre, descripcion, unidad_base, stock_minimo } =
      req.body ?? {};

    const categoriaId = Number(categoria_id);

    if (!Number.isSafeInteger(categoriaId) || categoriaId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Debe indicar una categoría válida",
      });
    }

    if (
      typeof nombre !== "string" ||
      !nombre.trim() ||
      nombre.trim().length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "El nombre es obligatorio y debe tener máximo 150 caracteres",
      });
    }

    if (descripcion != null && typeof descripcion !== "string") {
      return res.status(400).json({
        success: false,
        message: "La descripción debe ser un texto",
      });
    }

    if (!["UND", "KG", "L"].includes(unidad_base)) {
      return res.status(400).json({
        success: false,
        message: "La unidad base debe ser UND, KG o L",
      });
    }

    if (
      typeof stock_minimo !== "number" ||
      !Number.isFinite(stock_minimo) ||
      stock_minimo < 0 ||
      Math.round(stock_minimo * 1000) !== stock_minimo * 1000
    ) {
      return res.status(400).json({
        success: false,
        message:
          "El stock mínimo debe ser un número no negativo con máximo 3 decimales",
      });
    }

    const resultado = await pool.query(
      `UPDATE productos
       SET categoria_id = $1,
           nombre = $2,
           descripcion = $3,
           unidad_base = $4,
           stock_minimo = $5
       WHERE id = $6
       RETURNING *`,
      [
        categoriaId,
        nombre.trim(),
        descripcion?.trim() || null,
        unidad_base,
        stock_minimo,
        id,
      ],
    );

    if (resultado.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Producto no encontrado",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Producto actualizado correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    if (error.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "La categoría indicada no existe",
      });
    }

    console.error("Error al actualizar producto:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al actualizar el producto",
    });
  }
};

export const obtenerProductoPorId = async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "El ID del producto no es válido",
      });
    }

    const resultado = await pool.query(
      `SELECT
        p.id,
        p.nombre,
        p.descripcion,
        p.categoria_id,
        c.nombre AS categoria,
        p.unidad_base,
        p.stock_actual,
        p.stock_minimo,
        p.activo,
        p.creado_en
       FROM productos p
       INNER JOIN categorias c ON p.categoria_id = c.id
       WHERE p.id = $1`,
      [id],
    );

    if (resultado.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Producto no encontrado",
      });
    }

    return res.status(200).json({
      success: true,
      data: resultado.rows[0],
    });
  } catch (error) {
    console.error("Error al consultar producto:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al consultar el producto",
    });
  }
};

export const desactivarProducto = async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "El ID del producto no es válido",
      });
    }

    const resultado = await pool.query(
      `UPDATE productos
       SET activo = false
       WHERE id = $1 AND activo = true
       RETURNING *`,
      [id],
    );

    if (resultado.rowCount === 0) {
      const existe = await pool.query(
        "SELECT activo FROM productos WHERE id = $1",
        [id],
      );

      if (existe.rowCount === 0) {
        return res.status(404).json({
          success: false,
          message: "Producto no encontrado",
        });
      }

      return res.status(409).json({
        success: false,
        message: "El producto ya está desactivado",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Producto desactivado correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    console.error("Error al desactivar producto:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al desactivar el producto",
    });
  }
};
