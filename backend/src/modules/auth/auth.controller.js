import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pool from "../../config/database.js";

export async function iniciarSesion(req, res) {
  try {
    const { email, password } = req.body ?? {};

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Correo y contraseña son obligatorios",
      });
    }

    if (email.length > 150 || password.length > 1024) {
      return res.status(400).json({
        message: "Credenciales inválidas",
      });
    }

    const resultado = await pool.query(
      `SELECT
         u.id,
         u.nombre,
         u.email,
         u.password_hash,
         u.activo,
         r.nombre AS rol,
         r.activo AS rol_activo
       FROM usuarios u
       JOIN roles r ON r.id = u.rol_id
       WHERE LOWER(u.email) = LOWER($1)
       LIMIT 1`,
      [email.trim()],
    );

    const usuario = resultado.rows[0];

    if (
      !usuario ||
      !usuario.activo ||
      !usuario.rol_activo ||
      !(await bcrypt.compare(password, usuario.password_hash))
    ) {
      return res.status(401).json({
        message: "Credenciales incorrectas",
      });
    }

    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET no está configurado");
      return res.status(503).json({
        message: "Servicio de autenticación no disponible",
      });
    }

    const token = jwt.sign(
      {
        rol: usuario.rol,
      },
      process.env.JWT_SECRET,
      {
        subject: String(usuario.id),
        expiresIn: "2h",
        algorithm: "HS256",
      },
    );

    return res.status(200).json({
      message: "Inicio de sesión exitoso",
      token,
      token_type: "Bearer",
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol,
      },
    });
  } catch (error) {
    console.error("Error en autenticación:", error.message);

    return res.status(500).json({
      message: "Error interno del servidor",
    });
  }
}
