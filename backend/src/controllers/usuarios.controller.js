import bcrypt from "bcryptjs";
import pool from "../config/database.js";

/**
 * Validador básico de formato de correo electrónico.
 */
function esEmailValido(email) {
  if (typeof email !== "string") return false;
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return regex.test(email.trim());
}

/**
 * GET /api/usuarios
 * Lista los usuarios reales del sistema con su rol asociado.
 * Excluye estrictamente los hashes de contraseñas de la respuesta.
 */
export async function listarUsuarios(req, res) {
  try {
    const { busqueda, rol, estado } = req.query;

    let query = `
      SELECT
        u.id,
        u.nombre,
        u.email,
        u.activo,
        u.creado_en,
        r.id AS rol_id,
        r.nombre AS rol
      FROM usuarios u
      JOIN roles r ON r.id = u.rol_id
      WHERE 1=1
    `;
    const params = [];

    if (busqueda && typeof busqueda === "string" && busqueda.trim()) {
      params.push(`%${busqueda.trim()}%`);
      query += ` AND (LOWER(u.nombre) LIKE LOWER($${params.length}) OR LOWER(u.email) LIKE LOWER($${params.length}))`;
    }

    if (rol && typeof rol === "string" && rol.trim()) {
      params.push(rol.trim().toUpperCase());
      query += ` AND r.nombre = $${params.length}`;
    }

    if (estado !== undefined && estado !== "") {
      const activoBool = estado === "true" || estado === true || estado === "activo";
      params.push(activoBool);
      query += ` AND u.activo = $${params.length}`;
    }

    query += ` ORDER BY u.id ASC`;

    const resultado = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      total: resultado.rowCount,
      data: resultado.rows,
    });
  } catch (error) {
    console.error("Error al listar usuarios:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno al consultar los usuarios",
    });
  }
}

/**
 * POST /api/usuarios
 * Registra un nuevo usuario en la base de datos PostgreSQL.
 * Cifra la contraseña con bcryptjs y asigna el rol indicado.
 */
export async function crearUsuario(req, res) {
  try {
    const { nombre, email, password, rol } = req.body ?? {};

    // 1. Validaciones de entrada
    if (!nombre || typeof nombre !== "string" || nombre.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: "El nombre completo es obligatorio (mínimo 2 caracteres)",
      });
    }

    if (!email || !esEmailValido(email)) {
      return res.status(400).json({
        success: false,
        message: "Proporciona un correo electrónico válido",
      });
    }

    if (!password || typeof password !== "string" || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "La contraseña inicial debe tener al menos 6 caracteres",
      });
    }

    const rolNormalizado = (rol || "CAJERO").toString().trim().toUpperCase();
    if (!["ADMINISTRADOR", "CAJERO"].includes(rolNormalizado)) {
      return res.status(400).json({
        success: false,
        message: "El rol asignado debe ser ADMINISTRADOR o CAJERO",
      });
    }

    // 2. Verificar existencia de rol
    const rolRes = await pool.query(
      "SELECT id FROM roles WHERE nombre = $1 LIMIT 1",
      [rolNormalizado]
    );

    if (rolRes.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: `El rol ${rolNormalizado} no está configurado en el sistema`,
      });
    }
    const rolId = rolRes.rows[0].id;

    // 3. Comprobar unicidad de correo
    const emailNormalizado = email.trim().toLowerCase();
    const existeEmail = await pool.query(
      "SELECT id FROM usuarios WHERE LOWER(email) = $1 LIMIT 1",
      [emailNormalizado]
    );

    if (existeEmail.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Ya existe un usuario registrado con ese correo electrónico",
      });
    }

    // 4. Cifrar contraseña con bcryptjs
    const passwordHash = await bcrypt.hash(password, 10);

    // 5. Insertar usuario
    const insertRes = await pool.query(
      `INSERT INTO usuarios (rol_id, nombre, email, password_hash, activo)
       VALUES ($1, $2, $3, $4, true)
       RETURNING id, nombre, email, activo, creado_en`,
      [rolId, nombre.trim(), emailNormalizado, passwordHash]
    );

    const usuarioCreado = insertRes.rows[0];
    usuarioCreado.rol = rolNormalizado;
    usuarioCreado.rol_id = rolId;

    return res.status(201).json({
      success: true,
      message: "Usuario registrado satisfactoriamente",
      data: usuarioCreado,
    });
  } catch (error) {
    console.error("Error al crear usuario:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno al registrar el usuario",
    });
  }
}

/**
 * PUT /api/usuarios/:id
 * Actualiza los datos de un usuario (nombre, email, rol y opcionalmente contraseña).
 * Protege contra degradar al último administrador activo a cajero.
 */
export async function actualizarUsuario(req, res) {
  try {
    const usuarioId = Number(req.params.id);

    if (!Number.isSafeInteger(usuarioId) || usuarioId <= 0) {
      return res.status(400).json({
        success: false,
        message: "ID de usuario inválido",
      });
    }

    const { nombre, email, rol, password } = req.body ?? {};

    // 1. Obtener usuario actual
    const userRes = await pool.query(
      `SELECT u.id, u.nombre, u.email, u.activo, r.nombre AS rol, r.id AS rol_id
       FROM usuarios u
       JOIN roles r ON r.id = u.rol_id
       WHERE u.id = $1 LIMIT 1`,
      [usuarioId]
    );

    if (userRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Usuario no encontrado",
      });
    }

    const usuarioActual = userRes.rows[0];

    // 2. Validaciones de campos
    const nuevoNombre = nombre !== undefined ? nombre.trim() : usuarioActual.nombre;
    if (nuevoNombre.length < 2) {
      return res.status(400).json({
        success: false,
        message: "El nombre debe contener al menos 2 caracteres",
      });
    }

    const nuevoEmail = email !== undefined ? email.trim().toLowerCase() : usuarioActual.email;
    if (!esEmailValido(nuevoEmail)) {
      return res.status(400).json({
        success: false,
        message: "Proporciona un correo electrónico válido",
      });
    }

    // Verificar si el nuevo email ya pertenece a otro usuario
    if (nuevoEmail !== usuarioActual.email.toLowerCase()) {
      const emailDuplicado = await pool.query(
        "SELECT id FROM usuarios WHERE LOWER(email) = $1 AND id <> $2 LIMIT 1",
        [nuevoEmail, usuarioId]
      );
      if (emailDuplicado.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: "El correo electrónico ya está registrado por otro usuario",
        });
      }
    }

    // 3. Manejo y validación de Rol
    let nuevoRolId = usuarioActual.rol_id;
    let nuevoRolNombre = usuarioActual.rol;

    if (rol !== undefined) {
      const rolUpper = rol.toString().trim().toUpperCase();
      if (!["ADMINISTRADOR", "CAJERO"].includes(rolUpper)) {
        return res.status(400).json({
          success: false,
          message: "El rol asignado debe ser ADMINISTRADOR o CAJERO",
        });
      }

      // Si se intenta degradar a un ADMINISTRADOR activo a CAJERO
      if (usuarioActual.rol === "ADMINISTRADOR" && rolUpper === "CAJERO" && usuarioActual.activo) {
        const adminCountRes = await pool.query(
          `SELECT COUNT(u.id) AS total_admins
           FROM usuarios u
           JOIN roles r ON r.id = u.rol_id
           WHERE r.nombre = 'ADMINISTRADOR' AND u.activo = true`
        );
        const totalAdmins = Number(adminCountRes.rows[0]?.total_admins || 0);

        if (totalAdmins <= 1) {
          return res.status(400).json({
            success: false,
            message: "No es posible cambiar el rol del único administrador activo del sistema",
          });
        }
      }

      const rolRes = await pool.query(
        "SELECT id FROM roles WHERE nombre = $1 LIMIT 1",
        [rolUpper]
      );
      nuevoRolId = rolRes.rows[0].id;
      nuevoRolNombre = rolUpper;
    }

    // 4. Actualización opcional de contraseña
    let nuevoPasswordHash = null;
    if (password !== undefined && password !== null && String(password).trim().length > 0) {
      if (String(password).length < 6) {
        return res.status(400).json({
          success: false,
          message: "La nueva contraseña debe tener al menos 6 caracteres",
        });
      }
      nuevoPasswordHash = await bcrypt.hash(String(password), 10);
    }

    // 5. Ejecutar actualización
    let updateQuery = `
      UPDATE usuarios
      SET nombre = $1, email = $2, rol_id = $3
    `;
    const updateParams = [nuevoNombre, nuevoEmail, nuevoRolId];

    if (nuevoPasswordHash) {
      updateParams.push(nuevoPasswordHash);
      updateQuery += `, password_hash = $${updateParams.length}`;
    }

    updateParams.push(usuarioId);
    updateQuery += ` WHERE id = $${updateParams.length}
      RETURNING id, nombre, email, activo, creado_en`;

    const resultado = await pool.query(updateQuery, updateParams);
    const usuarioActualizado = resultado.rows[0];
    usuarioActualizado.rol = nuevoRolNombre;
    usuarioActualizado.rol_id = nuevoRolId;

    return res.status(200).json({
      success: true,
      message: "Usuario actualizado correctamente",
      data: usuarioActualizado,
    });
  } catch (error) {
    console.error("Error al actualizar usuario:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno al actualizar el usuario",
    });
  }
}

/**
 * PATCH /api/usuarios/:id/estado
 * Alterna o establece el estado activo/inactivo de un usuario.
 * Protege contra desactivar al último administrador activo del sistema.
 */
export async function cambiarEstadoUsuario(req, res) {
  try {
    const usuarioId = Number(req.params.id);

    if (!Number.isSafeInteger(usuarioId) || usuarioId <= 0) {
      return res.status(400).json({
        success: false,
        message: "ID de usuario inválido",
      });
    }

    // 1. Obtener usuario objetivo
    const userRes = await pool.query(
      `SELECT u.id, u.nombre, u.activo, r.nombre AS rol
       FROM usuarios u
       JOIN roles r ON r.id = u.rol_id
       WHERE u.id = $1 LIMIT 1`,
      [usuarioId]
    );

    if (userRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Usuario no encontrado",
      });
    }

    const usuario = userRes.rows[0];
    const { activo } = req.body ?? {};

    // Si se pasa 'activo' explícito se usa; de lo contrario se invierte el actual
    const nuevoEstado = typeof activo === "boolean" ? activo : !usuario.activo;

    // 2. Comprobar protección del último administrador activo
    if (usuario.rol === "ADMINISTRADOR" && !nuevoEstado) {
      const adminCountRes = await pool.query(
        `SELECT COUNT(u.id) AS total_admins
         FROM usuarios u
         JOIN roles r ON r.id = u.rol_id
         WHERE r.nombre = 'ADMINISTRADOR' AND u.activo = true`
      );
      const totalAdmins = Number(adminCountRes.rows[0]?.total_admins || 0);

      if (totalAdmins <= 1) {
        return res.status(400).json({
          success: false,
          message: "No es posible desactivar al único administrador activo del sistema",
        });
      }
    }

    // 3. Actualizar estado
    const resultado = await pool.query(
      `UPDATE usuarios
       SET activo = $1
       WHERE id = $2
       RETURNING id, nombre, email, activo, creado_en`,
      [nuevoEstado, usuarioId]
    );

    const usuarioActualizado = resultado.rows[0];
    usuarioActualizado.rol = usuario.rol;

    return res.status(200).json({
      success: true,
      message: `Usuario ${nuevoEstado ? "activado" : "desactivado"} correctamente`,
      data: usuarioActualizado,
    });
  } catch (error) {
    console.error("Error al cambiar estado de usuario:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno al modificar el estado del usuario",
    });
  }
}
