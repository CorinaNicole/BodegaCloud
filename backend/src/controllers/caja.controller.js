import pool from "../config/database.js";

export const abrirCaja = async (req, res) => {
  try {
    const usuarioId = req.usuario.id;
    const { monto_inicial } = req.body ?? {};

    // Validar el monto inicial
    if (
      monto_inicial === undefined ||
      monto_inicial === null ||
      monto_inicial === "" ||
      typeof monto_inicial === "boolean" ||
      !Number.isFinite(Number(monto_inicial)) ||
      Number(monto_inicial) < 0 ||
      !/^\d+(\.\d{1,2})?$/.test(String(monto_inicial)) ||
      Number(monto_inicial) > 9999999999.99
    ) {
      return res.status(400).json({
        success: false,
        message:
          "El monto inicial debe ser un número válido mayor o igual a cero, con máximo dos decimales",
      });
    }

    // Comprobar si el usuario ya tiene una caja abierta
    const cajaExistente = await pool.query(
      `SELECT id
       FROM sesiones_caja
       WHERE usuario_id = $1 AND estado = 'ABIERTA'
       LIMIT 1`,
      [usuarioId],
    );

    if (cajaExistente.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Ya tienes una sesión de caja abierta",
      });
    }

    // Registrar la apertura
    const resultado = await pool.query(
      `INSERT INTO sesiones_caja (
         usuario_id,
         monto_inicial,
         estado
       )
       VALUES ($1, $2, 'ABIERTA')
       RETURNING *`,
      [usuarioId, monto_inicial],
    );

    return res.status(201).json({
      success: true,
      message: "Caja abierta correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    // El índice único también protege frente a aperturas simultáneas
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Ya tienes una sesión de caja abierta",
      });
    }

    console.error("Error al abrir caja:", error.message);

    return res.status(500).json({
      success: false,
      message: "Error interno al abrir la caja",
    });
  }
};

export const obtenerCajaActual = async (req, res) => {
  try {
    const usuarioId = req.usuario.id;
    const esAdmin = req.usuario.rol === "ADMINISTRADOR";

    // 1. Buscar sesión abierta del usuario
    let resultado = await pool.query(
      `SELECT
         sc.id,
         sc.usuario_id,
         u.nombre AS cajero,
         u.email AS cajero_email,
         sc.fecha_apertura,
         sc.monto_inicial,
         sc.estado,
         sc.fecha_cierre,
         sc.efectivo_esperado,
         sc.efectivo_contado,
         sc.diferencia,
         sc.observaciones
       FROM sesiones_caja sc
       INNER JOIN usuarios u ON u.id = sc.usuario_id
       WHERE sc.usuario_id = $1
         AND sc.estado = 'ABIERTA'
       ORDER BY sc.fecha_apertura DESC
       LIMIT 1`,
      [usuarioId],
    );

    // 2. Si no tiene propia y es administrador, buscar si hay alguna caja abierta en el sistema
    if (resultado.rows.length === 0 && esAdmin) {
      resultado = await pool.query(
        `SELECT
           sc.id,
           sc.usuario_id,
           u.nombre AS cajero,
           u.email AS cajero_email,
           sc.fecha_apertura,
           sc.monto_inicial,
           sc.estado,
           sc.fecha_cierre,
           sc.efectivo_esperado,
           sc.efectivo_contado,
           sc.diferencia,
           sc.observaciones
         FROM sesiones_caja sc
         INNER JOIN usuarios u ON u.id = sc.usuario_id
         WHERE sc.estado = 'ABIERTA'
         ORDER BY sc.fecha_apertura DESC
         LIMIT 1`,
      );
    }

    if (resultado.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No tienes una sesión de caja abierta",
      });
    }

    const sesion = resultado.rows[0];

    // Consultar movimientos de efectivo
    const movimientos = await pool.query(
      `SELECT
         COALESCE(SUM(monto) FILTER (WHERE tipo_movimiento = 'INGRESO'), 0) AS ingresos,
         COALESCE(SUM(monto) FILTER (WHERE tipo_movimiento = 'RETIRO'), 0) AS retiros
       FROM movimientos_caja
       WHERE sesion_caja_id = $1`,
      [sesion.id],
    );

    // Consultar cobros válidos por método de pago
    const pagos = await pool.query(
      `SELECT
         COALESCE(SUM(p.monto) FILTER (WHERE p.metodo_pago = 'EFECTIVO'), 0) AS efectivo,
         COALESCE(SUM(p.monto) FILTER (WHERE p.metodo_pago = 'YAPE'), 0) AS yape,
         COALESCE(SUM(p.monto) FILTER (WHERE p.metodo_pago = 'PLIN'), 0) AS plin
       FROM ventas v
       INNER JOIN pagos p ON p.venta_id = v.id
       WHERE v.sesion_caja_id = $1
         AND v.estado = 'REGISTRADA'`,
      [sesion.id],
    );

    // Total de operaciones de venta válidas
    const ventasTotales = await pool.query(
      `SELECT
         COUNT(id) AS cantidad_ventas,
         COALESCE(SUM(total), 0) AS total_ventas
       FROM ventas
       WHERE sesion_caja_id = $1
         AND estado = 'REGISTRADA'`,
      [sesion.id],
    );

    const m = movimientos.rows[0];
    const p = pagos.rows[0];
    const vt = ventasTotales.rows[0];

    const aCentimos = (v) => Math.round(Number(v || 0) * 100);
    const esperadoCentimos =
      aCentimos(sesion.monto_inicial) +
      aCentimos(m.ingresos) -
      aCentimos(m.retiros) +
      aCentimos(p.efectivo);

    const datosCompletos = {
      ...sesion,
      ingresos: Number(m.ingresos),
      retiros: Number(m.retiros),
      ventas_efectivo: Number(p.efectivo),
      ventas_yape: Number(p.yape),
      ventas_plin: Number(p.plin),
      cantidad_ventas: Number(vt.cantidad_ventas),
      total_ventas: Number(vt.total_ventas),
      efectivo_esperado: (esperadoCentimos / 100).toFixed(2),
    };

    return res.status(200).json({
      success: true,
      message: "Sesión de caja activa encontrada",
      data: datosCompletos,
    });
  } catch (error) {
    console.error("Error al consultar caja:", error.message);

    return res.status(500).json({
      success: false,
      message: "Error interno al consultar la caja",
    });
  }
};

export const registrarMovimientoCaja = async (req, res) => {
  let client;
  let transaccionIniciada = false;

  try {
    const usuarioId = req.usuario.id;
    const { tipo_movimiento, monto, motivo } = req.body ?? {};
    const montoTexto = String(monto ?? "");

    if (!["INGRESO", "RETIRO"].includes(tipo_movimiento)) {
      return res.status(400).json({
        success: false,
        message: "El tipo de movimiento debe ser INGRESO o RETIRO",
      });
    }

    if (
      !/^\d+(\.\d{1,2})?$/.test(montoTexto) ||
      !Number.isFinite(Number(montoTexto)) ||
      Number(montoTexto) <= 0 ||
      Number(montoTexto) > 9999999999.99
    ) {
      return res.status(400).json({
        success: false,
        message: "El monto debe ser positivo y tener máximo dos decimales",
      });
    }

    if (typeof motivo !== "string" || !motivo.trim()) {
      return res.status(400).json({
        success: false,
        message: "Debes indicar el motivo del movimiento",
      });
    }

    client = await pool.connect();
    await client.query("BEGIN");
    transaccionIniciada = true;

    // 1. Bloquear la caja abierta.
    const cajaResultado = await client.query(
      `SELECT id, monto_inicial
       FROM sesiones_caja
       WHERE usuario_id = $1
         AND estado = 'ABIERTA'
       FOR UPDATE`,
      [usuarioId],
    );

    if (cajaResultado.rows.length === 0) {
      await client.query("ROLLBACK");
      transaccionIniciada = false;

      return res.status(409).json({
        success: false,
        message: "No tienes una sesión de caja abierta",
      });
    }

    const caja = cajaResultado.rows[0];

    // 2. Consultar ingresos y retiros anteriores.
    const movimientosResultado = await client.query(
      `SELECT
         COALESCE(
           SUM(monto) FILTER (
             WHERE tipo_movimiento = 'INGRESO'
           ), 0
         ) AS ingresos,
         COALESCE(
           SUM(monto) FILTER (
             WHERE tipo_movimiento = 'RETIRO'
           ), 0
         ) AS retiros
       FROM movimientos_caja
       WHERE sesion_caja_id = $1`,
      [caja.id],
    );

    // 3. Consultar únicamente ventas válidas en efectivo.
    const ventasResultado = await client.query(
      `SELECT
         COALESCE(SUM(p.monto), 0) AS ventas_efectivo
       FROM ventas v
       INNER JOIN pagos p
         ON p.venta_id = v.id
       WHERE v.sesion_caja_id = $1
         AND v.estado = 'REGISTRADA'
         AND p.metodo_pago = 'EFECTIVO'`,
      [caja.id],
    );

    // 4. Calcular el efectivo disponible en céntimos.
    const aCentimos = (valor) => Math.round(Number(valor) * 100);

    const movimientos = movimientosResultado.rows[0];

    const disponibleCentimos =
      aCentimos(caja.monto_inicial) +
      aCentimos(movimientos.ingresos) -
      aCentimos(movimientos.retiros) +
      aCentimos(ventasResultado.rows[0].ventas_efectivo);

    const montoCentimos = aCentimos(montoTexto);

    // 5. Impedir retiros que superen el efectivo disponible.
    if (tipo_movimiento === "RETIRO" && montoCentimos > disponibleCentimos) {
      await client.query("ROLLBACK");
      transaccionIniciada = false;

      return res.status(409).json({
        success: false,
        message: "El retiro supera el efectivo disponible en caja",
        data: {
          efectivo_disponible: (disponibleCentimos / 100).toFixed(2),
          monto_solicitado: (montoCentimos / 100).toFixed(2),
        },
      });
    }

    // 6. Registrar el movimiento.
    const resultado = await client.query(
      `INSERT INTO movimientos_caja (
         sesion_caja_id,
         usuario_id,
         tipo_movimiento,
         monto,
         motivo
       )
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [caja.id, usuarioId, tipo_movimiento, montoTexto, motivo.trim()],
    );

    await client.query("COMMIT");
    transaccionIniciada = false;

    return res.status(201).json({
      success: true,
      message: "Movimiento de caja registrado correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    if (client && transaccionIniciada) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Error al revertir movimiento de caja:", rollbackError);
      }
    }

    console.error("Error al registrar movimiento de caja:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al registrar movimiento de caja",
    });
  } finally {
    client?.release();
  }
};

export const cerrarCaja = async (req, res) => {
  let client;
  let transaccionIniciada = false;

  try {
    const usuarioId = req.usuario.id;
    const esAdmin = req.usuario.rol === "ADMINISTRADOR";
    const { efectivo_contado, monto_efectivo_cierre, observaciones } = req.body ?? {};
    const montoFinal = efectivo_contado !== undefined ? efectivo_contado : monto_efectivo_cierre;
    const montoTexto = String(montoFinal ?? "");

    if (
      !/^\d+(\.\d{1,2})?$/.test(montoTexto) ||
      !Number.isFinite(Number(montoTexto)) ||
      Number(montoTexto) < 0 ||
      Number(montoTexto) > 9999999999.99
    ) {
      return res.status(400).json({
        success: false,
        message: "El efectivo contado debe ser un monto válido no negativo",
      });
    }

    if (
      observaciones !== undefined &&
      observaciones !== null &&
      typeof observaciones !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Las observaciones deben ser texto",
      });
    }

    client = await pool.connect();
    await client.query("BEGIN");
    transaccionIniciada = true;

    const cajaResultado = await client.query(
      `SELECT id, usuario_id, monto_inicial
       FROM sesiones_caja
       WHERE (usuario_id = $1 OR $2 = 'ADMINISTRADOR') AND estado = 'ABIERTA'
       ORDER BY id DESC
       LIMIT 1
       FOR UPDATE`,
      [usuarioId, req.usuario.rol],
    );

    if (cajaResultado.rows.length === 0) {
      await client.query("ROLLBACK");
      transaccionIniciada = false;

      return res.status(409).json({
        success: false,
        message: "No tienes una sesión de caja abierta",
      });
    }

    const caja = cajaResultado.rows[0];

    // Totalizar los ingresos y retiros de la sesión
    const movimientosResultado = await client.query(
      `SELECT
         COALESCE(SUM(monto) FILTER (
           WHERE tipo_movimiento = 'INGRESO'
         ), 0) AS ingresos,
         COALESCE(SUM(monto) FILTER (
           WHERE tipo_movimiento = 'RETIRO'
         ), 0) AS retiros
       FROM movimientos_caja
       WHERE sesion_caja_id = $1`,
      [caja.id],
    );

    // Totalizar los pagos de ventas válidas de esta sesión
    const pagosResultado = await client.query(
      `SELECT
         COALESCE(SUM(p.monto) FILTER (
           WHERE p.metodo_pago = 'EFECTIVO'
         ), 0) AS efectivo,
         COALESCE(SUM(p.monto) FILTER (
           WHERE p.metodo_pago = 'YAPE'
         ), 0) AS yape,
         COALESCE(SUM(p.monto) FILTER (
           WHERE p.metodo_pago = 'PLIN'
         ), 0) AS plin
       FROM ventas v
       INNER JOIN pagos p ON p.venta_id = v.id
       WHERE v.sesion_caja_id = $1
         AND v.estado = 'REGISTRADA'`,
      [caja.id],
    );

    const movimientos = movimientosResultado.rows[0];
    const pagos = pagosResultado.rows[0];

    // Calcular importes en céntimos para evitar errores decimales
    const aCentimos = (valor) => Math.round(Number(valor) * 100);

    const esperadoCentimos =
      aCentimos(caja.monto_inicial) +
      aCentimos(movimientos.ingresos) -
      aCentimos(movimientos.retiros) +
      aCentimos(pagos.efectivo);

    const contadoCentimos = aCentimos(montoTexto);
    const diferenciaCentimos = contadoCentimos - esperadoCentimos;

    if (esperadoCentimos < 0) {
      await client.query("ROLLBACK");
      transaccionIniciada = false;

      return res.status(409).json({
        success: false,
        message:
          "El efectivo esperado es negativo. Revisa los retiros registrados",
      });
    }

    const aSoles = (centimos) => (centimos / 100).toFixed(2);

    const cierreResultado = await client.query(
      `UPDATE sesiones_caja
       SET estado = 'CERRADA',
           fecha_cierre = NOW(),
           efectivo_esperado = $2,
           efectivo_contado = $3,
           diferencia = $4,
           observaciones = $5
       WHERE id = $1 AND estado = 'ABIERTA'
       RETURNING *`,
      [
        caja.id,
        aSoles(esperadoCentimos),
        aSoles(contadoCentimos),
        aSoles(diferenciaCentimos),
        observaciones?.trim() || null,
      ],
    );

    await client.query("COMMIT");
    transaccionIniciada = false;

    return res.status(200).json({
      success: true,
      message: "Caja cerrada correctamente",
      data: {
        sesion: cierreResultado.rows[0],
        resumen: {
          monto_inicial: caja.monto_inicial,
          ingresos: movimientos.ingresos,
          retiros: movimientos.retiros,
          ventas_efectivo: pagos.efectivo,
          ventas_yape: pagos.yape,
          ventas_plin: pagos.plin,
          efectivo_esperado: aSoles(esperadoCentimos),
          efectivo_contado: aSoles(contadoCentimos),
          diferencia: aSoles(diferenciaCentimos),
        },
      },
    });
  } catch (error) {
    if (client && transaccionIniciada) {
      await client.query("ROLLBACK");
    }

    console.error("Error al cerrar caja:", error.message);

    return res.status(500).json({
      success: false,
      message: "Error interno al cerrar la caja",
    });
  } finally {
    if (client) client.release();
  }
};

export const listarMovimientosCaja = async (req, res) => {
  try {
    const sesionId = req.query.sesion_id;
    let sesionAFiltrar = sesionId;

    if (!sesionAFiltrar) {
      const cajaActual = await pool.query(
        `SELECT id FROM sesiones_caja WHERE (usuario_id = $1 OR $2 = 'ADMINISTRADOR') AND estado = 'ABIERTA' ORDER BY fecha_apertura DESC LIMIT 1`,
        [req.usuario.id, req.usuario.rol],
      );
      if (cajaActual.rows.length === 0) {
        return res.status(200).json({ success: true, data: [] });
      }
      sesionAFiltrar = cajaActual.rows[0].id;
    }

    const resultado = await pool.query(
      `SELECT
         m.*,
         u.nombre AS usuario
       FROM movimientos_caja m
       LEFT JOIN usuarios u ON u.id = m.usuario_id
       WHERE m.sesion_caja_id = $1
       ORDER BY m.id DESC`,
      [sesionAFiltrar],
    );

    return res.status(200).json({
      success: true,
      data: resultado.rows,
    });
  } catch (error) {
    console.error("Error al listar movimientos de caja:", error.message);
    return res.status(500).json({
      success: false,
      message: "Error interno al listar movimientos de caja",
    });
  }
};

export const listarSesionesCaja = async (req, res) => {
  try {
    const esAdmin = req.usuario.rol === "ADMINISTRADOR";
    const query = esAdmin
      ? `SELECT
           sc.*,
           u.nombre AS cajero,
           u.email AS cajero_email,
           (SELECT COUNT(v.id) FROM ventas v WHERE v.sesion_caja_id = sc.id AND v.estado = 'REGISTRADA') AS cantidad_ventas,
           (SELECT COALESCE(SUM(v.total), 0) FROM ventas v WHERE v.sesion_caja_id = sc.id AND v.estado = 'REGISTRADA') AS total_ventas
         FROM sesiones_caja sc
         INNER JOIN usuarios u ON u.id = sc.usuario_id
         ORDER BY sc.fecha_apertura DESC`
      : `SELECT
           sc.*,
           u.nombre AS cajero,
           u.email AS cajero_email,
           (SELECT COUNT(v.id) FROM ventas v WHERE v.sesion_caja_id = sc.id AND v.estado = 'REGISTRADA') AS cantidad_ventas,
           (SELECT COALESCE(SUM(v.total), 0) FROM ventas v WHERE v.sesion_caja_id = sc.id AND v.estado = 'REGISTRADA') AS total_ventas
         FROM sesiones_caja sc
         INNER JOIN usuarios u ON u.id = sc.usuario_id
         WHERE sc.usuario_id = $1
         ORDER BY sc.fecha_apertura DESC`;

    const params = esAdmin ? [] : [req.usuario.id];
    const resultado = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      data: resultado.rows,
    });
  } catch (error) {
    console.error("Error al listar sesiones de caja:", error.message);
    return res.status(500).json({
      success: false,
      message: "Error interno al listar sesiones de caja",
    });
  }
};

export const obtenerSesionPorId = async (req, res) => {
  try {
    const { id } = req.params;
    const resultado = await pool.query(
      `SELECT
         sc.*,
         u.nombre AS cajero,
         u.email AS cajero_email
       FROM sesiones_caja sc
       INNER JOIN usuarios u ON u.id = sc.usuario_id
       WHERE sc.id = $1`,
      [id],
    );

    if (resultado.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Sesión de caja no encontrada",
      });
    }

    const sesion = resultado.rows[0];

    const movimientos = await pool.query(
      `SELECT
         COALESCE(SUM(monto) FILTER (WHERE tipo_movimiento = 'INGRESO'), 0) AS ingresos,
         COALESCE(SUM(monto) FILTER (WHERE tipo_movimiento = 'RETIRO'), 0) AS retiros
       FROM movimientos_caja
       WHERE sesion_caja_id = $1`,
      [sesion.id],
    );

    const pagos = await pool.query(
      `SELECT
         COALESCE(SUM(p.monto) FILTER (WHERE p.metodo_pago = 'EFECTIVO'), 0) AS efectivo,
         COALESCE(SUM(p.monto) FILTER (WHERE p.metodo_pago = 'YAPE'), 0) AS yape,
         COALESCE(SUM(p.monto) FILTER (WHERE p.metodo_pago = 'PLIN'), 0) AS plin
       FROM ventas v
       INNER JOIN pagos p ON p.venta_id = v.id
       WHERE v.sesion_caja_id = $1
         AND v.estado = 'REGISTRADA'`,
      [sesion.id],
    );

    const ventasTotales = await pool.query(
      `SELECT
         COUNT(id) AS cantidad_ventas,
         COALESCE(SUM(total), 0) AS total_ventas
       FROM ventas
       WHERE sesion_caja_id = $1
         AND estado = 'REGISTRADA'`,
      [sesion.id],
    );

    const m = movimientos.rows[0];
    const p = pagos.rows[0];
    const vt = ventasTotales.rows[0];

    const aCentimos = (v) => Math.round(Number(v || 0) * 100);
    const esperadoCentimos =
      aCentimos(sesion.monto_inicial) +
      aCentimos(m.ingresos) -
      aCentimos(m.retiros) +
      aCentimos(p.efectivo);

    return res.status(200).json({
      success: true,
      data: {
        ...sesion,
        ingresos: Number(m.ingresos),
        retiros: Number(m.retiros),
        ventas_efectivo: Number(p.efectivo),
        ventas_yape: Number(p.yape),
        ventas_plin: Number(p.plin),
        cantidad_ventas: Number(vt.cantidad_ventas),
        total_ventas: Number(vt.total_ventas),
        efectivo_esperado: sesion.efectivo_esperado || (esperadoCentimos / 100).toFixed(2),
      },
    });
  } catch (error) {
    console.error("Error al obtener detalle de sesión:", error.message);
    return res.status(500).json({
      success: false,
      message: "Error interno al obtener sesión de caja",
    });
  }
};
