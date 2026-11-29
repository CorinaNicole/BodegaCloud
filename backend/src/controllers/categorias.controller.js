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

// PUT /api/categorias/:id
export const actualizarCategoria = async (req, res) => {
  try {
    const categoriaId = Number(req.params.id);

    if (!Number.isSafeInteger(categoriaId) || categoriaId <= 0) {
      return res.status(400).json({
        success: false,
        message: "El ID de la categoría no es válido",
      });
    }

    const { nombre, descripcion, activo } = req.body ?? {};

    // 1. Validar existencia previa de la categoría
    const catActual = await pool.query(
      `SELECT id, nombre, descripcion, activo 
       FROM categorias 
       WHERE id = $1 LIMIT 1`,
      [categoriaId]
    );

    if (catActual.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Categoría no encontrada",
      });
    }

    const actual = catActual.rows[0];

    // 2. Validar nombre
    const nuevoNombre = nombre !== undefined ? String(nombre).trim() : actual.nombre;
    if (!nuevoNombre || nuevoNombre.length < 2) {
      return res.status(400).json({
        success: false,
        message: "El nombre de la categoría es obligatorio (mínimo 2 caracteres)",
      });
    }

    // 3. Validar descripción
    let nuevaDescripcion = actual.descripcion;
    if (descripcion !== undefined) {
      if (descripcion === null || String(descripcion).trim() === "") {
        nuevaDescripcion = null;
      } else if (typeof descripcion === "string") {
        nuevaDescripcion = descripcion.trim();
      } else {
        return res.status(400).json({
          success: false,
          message: "La descripción debe ser una cadena de texto o null",
        });
      }
    }

    // 4. Validar activo
    let nuevoActivo = actual.activo;
    if (activo !== undefined) {
      nuevoActivo = Boolean(activo);
      // Si se intenta desactivar, verificar que no tenga productos activos
      if (actual.activo && !nuevoActivo) {
        const prodCount = await pool.query(
          `SELECT COUNT(id) AS total_productos
           FROM productos
           WHERE categoria_id = $1 AND activo = true`,
          [categoriaId]
        );
        const total = Number(prodCount.rows[0]?.total_productos || 0);
        if (total > 0) {
          return res.status(400).json({
            success: false,
            message: `No se puede desactivar la categoría porque tiene ${total} producto(s) activo(s) asociado(s)`,
          });
        }
      }
    }

    // 5. Prevenir nombres duplicados
    const nombreDuplicado = await pool.query(
      `SELECT id FROM categorias 
       WHERE LOWER(TRIM(nombre)) = LOWER(TRIM($1)) AND id <> $2 
       LIMIT 1`,
      [nuevoNombre, categoriaId]
    );

    if (nombreDuplicado.rowCount > 0) {
      return res.status(409).json({
        success: false,
        message: "Ya existe otra categoría registrada con ese mismo nombre",
      });
    }

    // 6. Actualizar registro en PostgreSQL
    const resultado = await pool.query(
      `UPDATE categorias
       SET nombre = $1, descripcion = $2, activo = $3
       WHERE id = $4
       RETURNING id, nombre, descripcion, activo, creado_en`,
      [nuevoNombre, nuevaDescripcion, nuevoActivo, categoriaId]
    );

    return res.status(200).json({
      success: true,
      message: "Categoría actualizada correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Ya existe una categoría con ese nombre",
      });
    }

    console.error("Error al actualizar categoría:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al actualizar la categoría",
    });
  }
};
