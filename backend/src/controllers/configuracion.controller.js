import pool from "../config/database.js";

/**
 * Validador de RUC peruano (11 dígitos numéricos).
 */
function esRucValido(ruc) {
  if (!ruc) return true; // RUC es opcional
  const limpio = String(ruc).trim();
  return /^[0-9]{11}$/.test(limpio);
}

/**
 * Validador de formato de correo.
 */
function esEmailValido(email) {
  if (!email) return true; // Email es opcional
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return regex.test(String(email).trim());
}

/**
 * GET /api/configuracion/negocio
 * Obtiene los datos comerciales oficiales de la bodega.
 * Disponible para administradores y cajeros (necesario para tickets y comprobantes).
 */
export async function obtenerConfiguracion(req, res) {
  try {
    const resultado = await pool.query(
      `SELECT
         id,
         nombre_comercial,
         ruc,
         direccion,
         telefono,
         email,
         texto_ticket,
         actualizado_en
       FROM configuracion_negocio
       WHERE id = 1
       LIMIT 1`
    );

    if (resultado.rows.length === 0) {
      // Si la fila no existe, insertarla con el nombre provisional oficial y campos opcionales vacíos
      const defaultInsert = await pool.query(
        `INSERT INTO configuracion_negocio (id, nombre_comercial, ruc, direccion, telefono, email, texto_ticket)
         VALUES (1, 'BodegaCloud', NULL, NULL, NULL, NULL, 'TICKET INTERNO DE VENTA — NO VÁLIDO COMO COMPROBANTE TRIBUTARIO')
         ON CONFLICT (id) DO UPDATE SET id = 1
         RETURNING id, nombre_comercial, ruc, direccion, telefono, email, texto_ticket, actualizado_en`
      );
      return res.status(200).json({
        success: true,
        data: defaultInsert.rows[0],
      });
    }

    return res.status(200).json({
      success: true,
      data: resultado.rows[0],
    });
  } catch (error) {
    console.error("Error al obtener configuración del negocio:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno al consultar la configuración del negocio",
    });
  }
}

/**
 * PUT /api/configuracion/negocio
 * Actualiza los datos comerciales de la bodega.
 * Restringido exclusivamente al rol ADMINISTRADOR.
 */
export async function actualizarConfiguracion(req, res) {
  try {
    const {
      nombre_comercial,
      ruc,
      direccion,
      telefono,
      email,
      texto_ticket,
    } = req.body ?? {};

    // 1. Validaciones
    if (!nombre_comercial || typeof nombre_comercial !== "string" || nombre_comercial.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: "El nombre comercial de la bodega es obligatorio (mínimo 2 caracteres)",
      });
    }

    const rucLimpio = ruc && String(ruc).trim().length > 0 ? String(ruc).trim() : null;
    if (rucLimpio && !esRucValido(rucLimpio)) {
      return res.status(400).json({
        success: false,
        message: "El RUC debe contener exactamente 11 dígitos numéricos",
      });
    }

    const emailLimpio = email && String(email).trim().length > 0 ? String(email).trim().toLowerCase() : null;
    if (emailLimpio && !esEmailValido(emailLimpio)) {
      return res.status(400).json({
        success: false,
        message: "Proporciona un correo electrónico de contacto válido",
      });
    }

    const nombreLimpio = nombre_comercial.trim();
    const direccionLimpia = direccion && String(direccion).trim().length > 0 ? String(direccion).trim() : null;
    const telefonoLimpio = telefono && String(telefono).trim().length > 0 ? String(telefono).trim() : null;
    const ticketLimpio = texto_ticket && String(texto_ticket).trim().length > 0
      ? String(texto_ticket).trim()
      : "TICKET INTERNO DE VENTA — NO VÁLIDO COMO COMPROBANTE TRIBUTARIO";

    // 2. Actualizar o insertar con UPSERT
    const resultado = await pool.query(
      `INSERT INTO configuracion_negocio (
         id,
         nombre_comercial,
         ruc,
         direccion,
         telefono,
         email,
         texto_ticket,
         actualizado_en
       )
       VALUES (1, $1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (id) DO UPDATE SET
         nombre_comercial = EXCLUDED.nombre_comercial,
         ruc = EXCLUDED.ruc,
         direccion = EXCLUDED.direccion,
         telefono = EXCLUDED.telefono,
         email = EXCLUDED.email,
         texto_ticket = EXCLUDED.texto_ticket,
         actualizado_en = NOW()
       RETURNING id, nombre_comercial, ruc, direccion, telefono, email, texto_ticket, actualizado_en`,
      [nombreLimpio, rucLimpio, direccionLimpia, telefonoLimpio, emailLimpio, ticketLimpio]
    );

    return res.status(200).json({
      success: true,
      message: "Configuración comercial guardada correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    console.error("Error al actualizar configuración del negocio:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno al guardar la configuración del negocio",
    });
  }
}
