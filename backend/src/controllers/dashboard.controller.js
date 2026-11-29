import pool from "../config/database.js";

/**
 * GET /api/dashboard/resumen
 * Retorna las métricas y estadísticas consolidadas del Dashboard y Reportes.
 * Realiza agregaciones eficientes en PostgreSQL con exclusión estricta de ventas anuladas.
 * Parámetros query:
 *  - periodo: 'HOY', 'AYER', '7DIAS', 'MES', 'CUSTOM', 'TODO'
 *  - fecha_inicio: string 'YYYY-MM-DD'
 *  - fecha_fin: string 'YYYY-MM-DD'
 */
export async function obtenerResumenDashboard(req, res) {
  try {
    const { periodo = "HOY", fecha_inicio, fecha_fin } = req.query ?? {};

    let dateCondition = "";
    const params = [];

    const pUpper = String(periodo).trim().toUpperCase();

    if (pUpper === "HOY") {
      dateCondition = `
        AND v.fecha_venta >= (CURRENT_DATE AT TIME ZONE 'America/Lima')
        AND v.fecha_venta < ((CURRENT_DATE + INTERVAL '1 day') AT TIME ZONE 'America/Lima')
      `;
    } else if (pUpper === "AYER") {
      dateCondition = `
        AND v.fecha_venta >= ((CURRENT_DATE - INTERVAL '1 day') AT TIME ZONE 'America/Lima')
        AND v.fecha_venta < (CURRENT_DATE AT TIME ZONE 'America/Lima')
      `;
    } else if (pUpper === "7DIAS") {
      dateCondition = `
        AND v.fecha_venta >= ((CURRENT_DATE - INTERVAL '6 days') AT TIME ZONE 'America/Lima')
        AND v.fecha_venta < ((CURRENT_DATE + INTERVAL '1 day') AT TIME ZONE 'America/Lima')
      `;
    } else if (pUpper === "MES") {
      dateCondition = `
        AND v.fecha_venta >= (DATE_TRUNC('month', CURRENT_DATE) AT TIME ZONE 'America/Lima')
        AND v.fecha_venta < ((DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month') AT TIME ZONE 'America/Lima')
      `;
    } else if (pUpper === "CUSTOM" && fecha_inicio) {
      params.push(fecha_inicio);
      const fFin = fecha_fin || fecha_inicio;
      params.push(fFin);
      dateCondition = `
        AND v.fecha_venta >= ($${params.length - 1}::date AT TIME ZONE 'America/Lima')
        AND v.fecha_venta < (($${params.length}::date + INTERVAL '1 day') AT TIME ZONE 'America/Lima')
      `;
    } else if (pUpper === "TODO") {
      dateCondition = "";
    } else {
      // Por defecto: HOY
      dateCondition = `
        AND v.fecha_venta >= (CURRENT_DATE AT TIME ZONE 'America/Lima')
        AND v.fecha_venta < ((CURRENT_DATE + INTERVAL '1 day') AT TIME ZONE 'America/Lima')
      `;
    }

    // Ejecutar consultas en paralelo
    const [
      resMetricas,
      resPagos,
      resDias,
      resHoras,
      resRanking,
      resInventario,
      resPorReponer,
      resUltimasVentas,
    ] = await Promise.all([
      // 1. Métricas de ventas
      pool.query(
        `SELECT
           COALESCE(SUM(CASE WHEN v.estado = 'REGISTRADA' THEN v.total ELSE 0 END), 0)::numeric(12,2) AS total_vendido,
           COUNT(CASE WHEN v.estado = 'REGISTRADA' THEN 1 END)::int AS cantidad_ventas,
           COALESCE(AVG(CASE WHEN v.estado = 'REGISTRADA' THEN v.total END), 0)::numeric(12,2) AS ticket_promedio,
           COALESCE(SUM(CASE WHEN v.estado = 'REGISTRADA' THEN v.descuento ELSE 0 END), 0)::numeric(12,2) AS total_descuentos,
           COUNT(CASE WHEN v.estado = 'ANULADA' THEN 1 END)::int AS ventas_anuladas,
           COALESCE(SUM(CASE WHEN v.estado = 'ANULADA' THEN v.total ELSE 0 END), 0)::numeric(12,2) AS monto_anulado
         FROM ventas v
         WHERE 1=1 ${dateCondition}`,
        params
      ),

      // 2. Totales por método de pago
      pool.query(
        `SELECT
           p.metodo_pago,
           COALESCE(SUM(p.monto), 0)::numeric(12,2) AS total,
           COUNT(p.id)::int AS cantidad
         FROM pagos p
         JOIN ventas v ON v.id = p.venta_id
         WHERE v.estado = 'REGISTRADA' ${dateCondition}
         GROUP BY p.metodo_pago
         ORDER BY total DESC`,
        params
      ),

      // 3. Ventas por día (formato YYYY-MM-DD en America/Lima)
      pool.query(
        `SELECT
           TO_CHAR(TIMEZONE('America/Lima', v.fecha_venta), 'YYYY-MM-DD') AS fecha,
           COALESCE(SUM(v.total), 0)::numeric(12,2) AS total,
           COUNT(v.id)::int AS cantidad
         FROM ventas v
         WHERE v.estado = 'REGISTRADA' ${dateCondition}
         GROUP BY fecha
         ORDER BY fecha ASC`,
        params
      ),

      // 4. Ventas por hora (0 a 23 en America/Lima)
      pool.query(
        `SELECT
           EXTRACT(HOUR FROM TIMEZONE('America/Lima', v.fecha_venta))::int AS hora,
           COALESCE(SUM(v.total), 0)::numeric(12,2) AS total,
           COUNT(v.id)::int AS cantidad
         FROM ventas v
         WHERE v.estado = 'REGISTRADA' ${dateCondition}
         GROUP BY hora
         ORDER BY hora ASC`,
        params
      ),

      // 5. Ranking de productos más vendidos
      pool.query(
        `SELECT
           p.id AS producto_id,
           p.nombre AS producto,
           c.nombre AS categoria,
           p.imagen_url,
           COALESCE(SUM(dv.cantidad * pr.factor_conversion), 0)::numeric(14,2) AS unidades_vendidas,
           COALESCE(SUM(dv.subtotal), 0)::numeric(12,2) AS total_recaudado
         FROM detalle_ventas dv
         JOIN presentaciones pr ON pr.id = dv.presentacion_id
         JOIN productos p ON p.id = pr.producto_id
         JOIN categorias c ON c.id = p.categoria_id
         JOIN ventas v ON v.id = dv.venta_id
         WHERE v.estado = 'REGISTRADA' ${dateCondition}
         GROUP BY p.id, p.nombre, c.nombre, p.imagen_url
         ORDER BY unidades_vendidas DESC, total_recaudado DESC
         LIMIT 10`,
        params
      ),

      // 6. Indicadores de inventario
      pool.query(
        `SELECT
           COUNT(CASE WHEN activo = true AND stock_actual <= 0 THEN 1 END)::int AS agotados,
           COUNT(CASE WHEN activo = true AND stock_actual > 0 AND stock_actual <= stock_minimo THEN 1 END)::int AS stock_bajo,
           COUNT(CASE WHEN activo = true AND stock_actual > stock_minimo THEN 1 END)::int AS stock_normal,
           COUNT(CASE WHEN activo = true AND (stock_actual <= stock_minimo OR stock_actual <= 0) THEN 1 END)::int AS por_reponer
         FROM productos`
      ),

      // 7. Lista de productos por reponer
      pool.query(
        `SELECT
           p.id,
           p.nombre,
           p.stock_actual,
           p.stock_minimo,
           p.unidad_base,
           p.imagen_url,
           c.nombre AS categoria
         FROM productos p
         JOIN categorias c ON c.id = p.categoria_id
         WHERE p.activo = true AND (p.stock_actual <= p.stock_minimo OR p.stock_actual <= 0)
         ORDER BY (p.stock_actual - p.stock_minimo) ASC, p.stock_actual ASC
         LIMIT 10`
      ),

      // 8. Últimas ventas
      pool.query(
        `SELECT
           v.id,
           v.fecha_venta,
           v.total,
           v.estado,
           v.observaciones,
           u.nombre AS cajero,
           COALESCE(
             (SELECT STRING_AGG(DISTINCT p.metodo_pago, ', ') FROM pagos p WHERE p.venta_id = v.id),
             'EFECTIVO'
           ) AS metodos_pago
         FROM ventas v
         JOIN usuarios u ON u.id = v.usuario_id
         WHERE 1=1 ${dateCondition}
         ORDER BY v.fecha_venta DESC, v.id DESC
         LIMIT 10`,
        params
      ),
    ]);

    const metricas = resMetricas.rows[0] || {
      total_vendido: 0,
      cantidad_ventas: 0,
      ticket_promedio: 0,
      total_descuentos: 0,
      ventas_anuladas: 0,
      monto_anulado: 0,
    };

    const inventario = resInventario.rows[0] || {
      agotados: 0,
      stock_bajo: 0,
      stock_normal: 0,
      por_reponer: 0,
    };

    const horasMap = new Map();
    resHoras.rows.forEach((r) => {
      horasMap.set(Number(r.hora), {
        total: Number(r.total),
        cantidad: Number(r.cantidad),
      });
    });

    const ventasPorHora24 = Array.from({ length: 24 }, (_, h) => ({
      hora: h,
      total: horasMap.get(h)?.total || 0,
      cantidad: horasMap.get(h)?.cantidad || 0,
    }));

    return res.status(200).json({
      success: true,
      periodo: pUpper,
      data: {
        metricas: {
          total_vendido: Number(metricas.total_vendido),
          cantidad_ventas: Number(metricas.cantidad_ventas),
          ticket_promedio: Number(metricas.ticket_promedio),
          total_descuentos: Number(metricas.total_descuentos),
          ventas_anuladas: Number(metricas.ventas_anuladas),
          monto_anulado: Number(metricas.monto_anulado),
        },
        metodos_pago: resPagos.rows.map((r) => ({
          metodo: r.metodo_pago,
          total: Number(r.total),
          cantidad: Number(r.cantidad),
        })),
        ventas_por_dia: resDias.rows.map((r) => ({
          fecha: r.fecha,
          total: Number(r.total),
          cantidad: Number(r.cantidad),
        })),
        ventas_por_hora: ventasPorHora24,
        ranking_productos: resRanking.rows.map((r) => ({
          producto_id: r.producto_id,
          producto: r.producto,
          categoria: r.categoria,
          imagen_url: r.imagen_url,
          unidades_vendidas: Number(r.unidades_vendidas),
          total_recaudado: Number(r.total_recaudado),
        })),
        inventario: {
          agotados: Number(inventario.agotados),
          stock_bajo: Number(inventario.stock_bajo),
          stock_normal: Number(inventario.stock_normal),
          por_reponer: Number(inventario.por_reponer),
        },
        productos_por_reponer: resPorReponer.rows,
        ultimas_ventas: resUltimasVentas.rows.map((v) => ({
          id: v.id,
          fecha_venta: v.fecha_venta,
          total: Number(v.total),
          estado: v.estado,
          observaciones: v.observaciones,
          cajero: v.cajero,
          metodos_pago: v.metodos_pago,
        })),
      },
    });
  } catch (error) {
    console.error("Error al obtener resumen de dashboard:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno al calcular el resumen de dashboard",
    });
  }
}
