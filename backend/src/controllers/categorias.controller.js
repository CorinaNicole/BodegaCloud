import pool from "../config/database.js";

// GET /api/categorias
export const listarCategorias = async (_req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT id, nombre, descripcion, activo, creado_en
      FROM categorias
      ORDER BY nombre ASC
    `);

    return res.status(200).json({
      success: true,
      total: resultado.rowCount,
      data: resultado.rows,
    });
  } catch (error) {
    console.error("Error al listar categorías:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al consultar las categorías",
    });
  }
};

// POST /api/categorias
export const crearCategoria = async (req, res) => {
  try {
    const { nombre, descripcion } = req.body ?? {};

    if (typeof nombre !== "string" || !nombre.trim()) {
      return res.status(400).json({
        success: false,
        message: "El nombre de la categoría es obligatorio",
      });
    }

    if (
      descripcion !== undefined &&
      descripcion !== null &&
      typeof descripcion !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "La descripción debe ser un texto",
      });
    }

    const resultado = await pool.query(
      `INSERT INTO categorias (nombre, descripcion)
       VALUES ($1, $2)
       RETURNING id, nombre, descripcion, activo, creado_en`,
      [nombre.trim(), descripcion?.trim() || null],
    );

    return res.status(201).json({
      success: true,
      message: "Categoría registrada correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Ya existe una categoría con ese nombre",
      });
    }

    console.error("Error al crear categoría:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al registrar la categoría",
    });
  }
};
