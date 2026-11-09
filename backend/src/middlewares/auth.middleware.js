import jwt from "jsonwebtoken";
import pool from "../config/database.js";

export const verificarToken = async (req, res, next) => {
  try {
    const authorization = req.headers.authorization;

    if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) {
      return res.status(401).json({
        success: false,
        message: "Token de autenticación requerido",
      });
    }

    const token = authorization.split(/\s+/)[1];

    if (!process.env.JWT_SECRET) {
      return res.status(503).json({
        success: false,
        message: "Servicio de autenticación no disponible",
      });
    }

    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: ["HS256"],
      });
    } catch {
      return res.status(401).json({
        success: false,
        message: "Token inválido o expirado",
      });
    }

    const usuarioId = Number(decoded.sub);

    if (!Number.isSafeInteger(usuarioId) || usuarioId <= 0) {
      return res.status(401).json({
        success: false,
        message: "Token inválido",
      });
    }

    const resultado = await pool.query(
      `SELECT
         u.id,
         u.nombre,
         u.email,
         u.activo,
         r.nombre AS rol,
         r.activo AS rol_activo
       FROM usuarios u
       JOIN roles r ON r.id = u.rol_id
       WHERE u.id = $1
       LIMIT 1`,
      [usuarioId],
    );

    const usuario = resultado.rows[0];

    if (!usuario || !usuario.activo || !usuario.rol_activo) {
      return res.status(401).json({
        success: false,
        message: "Usuario no autorizado o inactivo",
      });
    }

    req.usuario = {
      id: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol,
    };

    next();
  } catch (error) {
    console.error("Error de autenticación:", error.message);

    return res.status(500).json({
      success: false,
      message: "Error interno de autenticación",
    });
  }
};

export const autorizarRoles = (...rolesPermitidos) => {
  return (req, res, next) => {
    if (!req.usuario) {
      return res.status(401).json({
        success: false,
        message: "Autenticación requerida",
      });
    }

    if (!rolesPermitidos.includes(req.usuario.rol)) {
      return res.status(403).json({
        success: false,
        message: "No tienes permisos para realizar esta operación",
      });
    }

    next();
  };
};
