import { useEffect, useState, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  Plus,
  Wallet,
  ReceiptText,
  ChartNoAxesCombined,
  Package,
  ArrowUpRight,
  ArrowRight,
  Cloud,
  Loader2,
  ChevronDown,
  Calendar,
  AlertTriangle,
  Flame,
  TrendingUp,
  BarChart2,
  Clock,
} from "lucide-react";
import { dashboardService } from "../../services/dashboardService";

// Formato de moneda en Soles peruanos (S/)
function formatoSoles(valor) {
  return `S/ ${Number(valor || 0).toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

// Obtener fecha en formato YYYY-MM-DD en zona horaria America/Lima (Perú)
function fechaEnPeru(fechaStr) {
  if (!fechaStr) return "";
  const d = new Date(fechaStr);
  if (isNaN(d.getTime())) return "";
  const partes = new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const year = partes.find((p) => p.type === "year")?.value;
  const month = partes.find((p) => p.type === "month")?.value;
  const day = partes.find((p) => p.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

// Formatear hora corta en Perú (ej. "14:20")
function formatearHoraCortaPeru(fechaStr) {
  if (!fechaStr) return "--:--";
  const d = new Date(fechaStr);
  if (isNaN(d.getTime())) return "--:--";
  return new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

// Componente para las 4 tarjetas superiores
function TarjetaIndicador({ titulo, valor, detalle, icono: Icono, positivo, to }) {
  const contenido = (
    <div className="rounded-2xl border border-slate-200 bg-surface p-4 shadow-sm transition hover:shadow-md dark:border-[#272948] dark:bg-[#181a33]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{titulo}</p>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 text-slate-500 dark:bg-white/[0.04] dark:text-slate-400">
          <Icono size={16} />
        </div>
      </div>
      <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
        {valor}
      </h2>
      <p
        className={`mt-1.5 text-xs font-medium ${
          positivo
            ? "text-emerald-600 dark:text-emerald-400"
            : "text-slate-400 dark:text-slate-500"
        }`}
      >
        {detalle}
      </p>
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="block group">
        {contenido}
      </Link>
    );
  }

  return contenido;
}

export default function DashboardPage() {
  const [animarGraficos, setAnimarGraficos] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(null);

  // Datos consolidados desde el backend (/api/dashboard/resumen)
  const [resumen, setResumen] = useState(null);

  // Vista activa del gráfico: 'HORAS' o 'DIAS'
  const [vistaGrafico, setVistaGrafico] = useState("HORAS");

  // Selector de período o fecha
  const [periodo, setPeriodo] = useState("HOY"); // 'HOY', 'AYER', '7DIAS', 'MES', 'CUSTOM', 'TODO'
  const [fechaPersonalizada, setFechaPersonalizada] = useState(fechaEnPeru(new Date()));
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const selectorRef = useRef(null);

  // Cerrar selector al hacer clic afuera
  useEffect(() => {
    function cerrarAfuera(e) {
      if (selectorRef.current && !selectorRef.current.contains(e.target)) {
        setSelectorAbierto(false);
      }
    }
    document.addEventListener("pointerdown", cerrarAfuera);
    return () => document.removeEventListener("pointerdown", cerrarAfuera);
  }, []);

  // Carga de datos optimizada en PostgreSQL
  useEffect(() => {
    let activo = true;

    async function cargarDashboard() {
      setCargando(true);
      setErrorCarga(null);
      setAnimarGraficos(false);

      try {
        const datos = await dashboardService.obtenerResumen({
          periodo,
          fecha_inicio: periodo === "CUSTOM" ? fechaPersonalizada : undefined,
          fecha_fin: periodo === "CUSTOM" ? fechaPersonalizada : undefined,
        });

        if (!activo) return;
        setResumen(datos);

        // Si el periodo es de varios días, cambiar vista sugerida a DIAS
        if (["7DIAS", "MES", "TODO"].includes(periodo)) {
          setVistaGrafico("DIAS");
        } else {
          setVistaGrafico("HORAS");
        }
      } catch (err) {
        console.error("Error al cargar resumen de dashboard:", err);
        if (activo) setErrorCarga("No se pudo sincronizar la información del servidor PostgreSQL.");
      } finally {
        if (activo) {
          setCargando(false);
          setTimeout(() => setAnimarGraficos(true), 150);
        }
      }
    }

    cargarDashboard();
    return () => {
      activo = false;
    };
  }, [periodo, fechaPersonalizada]);

  // Indicadores de las tarjetas superiores
  const metricas = useMemo(() => {
    const m = resumen?.metricas || {};
    const inv = resumen?.inventario || {};
    const alertas = resumen?.productos_por_reponer || [];

    const totalVendido = Number(m.total_vendido || 0);
    const cantVentas = Number(m.cantidad_ventas || 0);
    const ticketPromedio = Number(m.ticket_promedio || 0);
    const totalDescuentos = Number(m.total_descuentos || 0);
    const ventasAnuladas = Number(m.ventas_anuladas || 0);
    const montoAnulado = Number(m.monto_anulado || 0);

    const cantAgotados = Number(inv.agotados || 0);
    const cantBajo = Number(inv.stock_bajo || 0);
    const productosPorReponerCount = Number(inv.por_reponer || 0);

    return {
      totalVendido,
      cantVentas,
      ticketPromedio,
      totalDescuentos,
      ventasAnuladas,
      montoAnulado,
      productosPorReponerCount,
      cantAgotados,
      cantBajo,
      alertasInventario: alertas.slice(0, 5),
    };
  }, [resumen]);

  // Gráfico de barras: Ventas agrupadas por hora (horario comercial 08:00 a 21:00)
  const ventasPorHora = useMemo(() => {
    const horasMap = new Map();
    if (resumen?.ventas_por_hora) {
      for (const item of resumen.ventas_por_hora) {
        horasMap.set(Number(item.hora), Number(item.total || 0));
      }
    }

    const horasComerciales = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];

    return horasComerciales.map((h) => {
      const valor = horasMap.get(h) || 0;
      return {
        hora: `${String(h).padStart(2, "0")}:00`,
        horaCorta: String(h).padStart(2, "0"),
        valor,
      };
    });
  }, [resumen]);

  // Gráfico de barras: Ventas agrupadas por día
  const ventasPorDia = useMemo(() => {
    if (!resumen?.ventas_por_dia || resumen.ventas_por_dia.length === 0) {
      return [];
    }
    return resumen.ventas_por_dia.map((d) => {
      const [y, m, dia] = String(d.fecha).split("-");
      return {
        fecha: d.fecha,
        etiqueta: `${dia}/${m}`,
        total: Number(d.total || 0),
        cantidad: Number(d.cantidad || 0),
      };
    });
  }, [resumen]);

  // Escala máxima de gráficos
  const maxMontoHora = useMemo(() => {
    const max = Math.max(...ventasPorHora.map((v) => v.valor), 0);
    if (max <= 0) return 100;
    return Math.max(50, Math.ceil(max / 50) * 50);
  }, [ventasPorHora]);

  const maxMontoDia = useMemo(() => {
    const max = Math.max(...ventasPorDia.map((v) => v.total), 0);
    if (max <= 0) return 100;
    return Math.max(50, Math.ceil(max / 50) * 50);
  }, [ventasPorDia]);

  // Gráfico de medios de pago: EFECTIVO, YAPE y PLIN
  const mediosPago = useMemo(() => {
    const metodosBackend = resumen?.metodos_pago || [];
    const sumaTotal = metodosBackend.reduce((acc, m) => acc + Number(m.total || 0), 0);

    const mapaColores = {
      EFECTIVO: "bg-indigo-500",
      YAPE: "bg-purple-500",
      PLIN: "bg-teal-400",
      TARJETA: "bg-amber-400",
    };

    if (metodosBackend.length === 0) {
      return [
        { nombre: "Efectivo", monto: 0, porcentaje: 0, color: "bg-indigo-500" },
        { nombre: "Yape", monto: 0, porcentaje: 0, color: "bg-purple-500" },
        { nombre: "Plin", monto: 0, porcentaje: 0, color: "bg-teal-400" },
      ];
    }

    return metodosBackend.map((m) => {
      const monto = Number(m.total || 0);
      const porcentaje = sumaTotal > 0 ? Math.round((monto / sumaTotal) * 100) : 0;
      const metodoUpper = String(m.metodo).toUpperCase();
      const nombreBonito =
        metodoUpper === "EFECTIVO"
          ? "Efectivo"
          : metodoUpper === "YAPE"
            ? "Yape"
            : metodoUpper === "PLIN"
              ? "Plin"
              : m.metodo;

      return {
        nombre: nombreBonito,
        monto,
        porcentaje,
        color: mapaColores[metodoUpper] || "bg-indigo-400",
      };
    });
  }, [resumen]);

  // Ranking de productos más vendidos
  const rankingProductos = useMemo(() => {
    return resumen?.ranking_productos || [];
  }, [resumen]);

  // Últimas ventas para la tabla
  const ultimasVentasTabla = useMemo(() => {
    const lista = resumen?.ultimas_ventas || [];
    return lista.slice(0, 5).map((v) => ({
      id: v.id,
      codigo: `#${String(v.id).padStart(6, "0")}`,
      hora: formatearHoraCortaPeru(v.fecha_venta),
      pago: v.metodos_pago || "Efectivo",
      total: Number(v.total || 0),
      estado: v.estado === "REGISTRADA" ? "Completada" : "Anulada",
      esRegistrada: v.estado === "REGISTRADA",
      cajero: v.cajero,
    }));
  }, [resumen]);

  // Texto legible del período seleccionado
  const etiquetaPeriodo = useMemo(() => {
    switch (periodo) {
      case "HOY":
        return `Hoy, ${new Intl.DateTimeFormat("es-PE", {
          day: "2-digit",
          month: "short",
        }).format(new Date())}`;
      case "AYER":
        return "Ayer";
      case "7DIAS":
        return "Últimos 7 días";
      case "MES":
        return "Este mes";
      case "TODO":
        return "Todo el historial";
      case "CUSTOM":
        return `Fecha: ${fechaPersonalizada}`;
      default:
        return "Hoy";
    }
  }, [periodo, fechaPersonalizada]);

  return (
    <div className="space-y-5 pb-6">
      {/* ENCABEZADO PRINCIPAL */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Tu negocio, de un vistazo
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {periodo === "HOY"
              ? "Esto es lo que pasa hoy en tu negocio."
              : `Información y métricas reales para: ${etiquetaPeriodo}.`}
          </p>
        </div>

        {/* CONTROLES: SELECTOR DE FECHA / PERÍODO Y BOTÓN + NUEVA VENTA */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Selector de período o fecha */}
          <div className="relative" ref={selectorRef}>
            <button
              type="button"
              onClick={() => setSelectorAbierto((prev) => !prev)}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-surface px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-indigo-400 hover:text-indigo-600 dark:border-[#272948] dark:bg-[#181a33] dark:text-slate-300 dark:hover:border-indigo-500"
            >
              <CalendarDays size={15} className="text-indigo-600 dark:text-indigo-400" />
              <span>{etiquetaPeriodo}</span>
              <ChevronDown size={14} className="text-slate-400" />
            </button>

            {selectorAbierto && (
              <div className="absolute right-0 top-full z-30 mt-1.5 w-56 rounded-2xl border border-slate-200 bg-surface p-2 shadow-xl dark:border-[#272948] dark:bg-[#181a33]">
                <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Período a consultar
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPeriodo("HOY");
                    setSelectorAbierto(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition ${
                    periodo === "HOY"
                      ? "bg-indigo-50 font-bold text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
                      : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  <span>Hoy</span>
                  {periodo === "HOY" && <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPeriodo("AYER");
                    setSelectorAbierto(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition ${
                    periodo === "AYER"
                      ? "bg-indigo-50 font-bold text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
                      : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  <span>Ayer</span>
                  {periodo === "AYER" && <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPeriodo("7DIAS");
                    setSelectorAbierto(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition ${
                    periodo === "7DIAS"
                      ? "bg-indigo-50 font-bold text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
                      : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  <span>Últimos 7 días</span>
                  {periodo === "7DIAS" && <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPeriodo("MES");
                    setSelectorAbierto(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition ${
                    periodo === "MES"
                      ? "bg-indigo-50 font-bold text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
                      : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  <span>Este mes</span>
                  {periodo === "MES" && <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPeriodo("TODO");
                    setSelectorAbierto(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition ${
                    periodo === "TODO"
                      ? "bg-indigo-50 font-bold text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
                      : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  <span>Todo el historial</span>
                  {periodo === "TODO" && <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />}
                </button>

                <div className="my-1.5 border-t border-slate-100 dark:border-[#272948]" />

                <div className="p-1">
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">
                    Fecha personalizada:
                  </label>
                  <input
                    type="date"
                    value={fechaPersonalizada}
                    onChange={(e) => {
                      setFechaPersonalizada(e.target.value);
                      setPeriodo("CUSTOM");
                      setSelectorAbierto(false);
                    }}
                    className="w-full rounded-lg border border-slate-200 dark:border-[#272948] bg-white dark:bg-[#141529] px-2 py-1 text-xs text-slate-700 dark:text-slate-300 focus:outline-hidden"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Botón morado «+ Nueva venta» */}
          <Link
            to="/punto-de-venta"
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 active:scale-95"
          >
            <Plus size={16} strokeWidth={2.5} />
            <span>Nueva venta</span>
          </Link>
        </div>
      </div>

      {/* MENSAJE DE ERROR SI OCURRIERA */}
      {errorCarga && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertTriangle size={15} className="shrink-0" />
          <span>{errorCarga}</span>
        </div>
      )}

      {/* 1. CUATRO TARJETAS SUPERIORES */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <TarjetaIndicador
          titulo={periodo === "HOY" ? "Ventas de hoy" : "Ventas del período"}
          valor={cargando ? "S/ ..." : formatoSoles(metricas.totalVendido)}
          detalle={
            metricas.cantVentas > 0
              ? `${metricas.cantVentas} operaciones registradas`
              : "Sin ventas en este período"
          }
          icono={Wallet}
          positivo={metricas.totalVendido > 0}
        />
        <TarjetaIndicador
          titulo="Ventas completadas"
          valor={cargando ? "..." : String(metricas.cantVentas)}
          detalle={
            metricas.ventasAnuladas > 0
              ? `${metricas.ventasAnuladas} anuladas excluidas (${formatoSoles(metricas.montoAnulado)})`
              : "Comprobantes internos válidos"
          }
          icono={ReceiptText}
          positivo={metricas.cantVentas > 0}
        />
        <TarjetaIndicador
          titulo="Ticket promedio"
          valor={cargando ? "S/ ..." : formatoSoles(metricas.ticketPromedio)}
          detalle="Por venta completada"
          icono={ChartNoAxesCombined}
        />
        <TarjetaIndicador
          titulo="Productos por reponer"
          valor={cargando ? "..." : String(metricas.productosPorReponerCount)}
          detalle={`${metricas.cantBajo} con stock bajo · ${metricas.cantAgotados} agotados`}
          icono={Package}
          to="/inventario?filtro=reponer"
        />
      </div>

      {/* 2. GRÁFICO DE BARRAS (VENTAS POR HORA / DÍA) Y MEDIOS DE PAGO */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* GRÁFICO DE BARRAS */}
        <section className="rounded-2xl border border-slate-200 bg-surface p-5 shadow-sm xl:col-span-2 dark:border-[#272948] dark:bg-[#181a33]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {vistaGrafico === "HORAS" ? "Ventas por hora" : "Ventas por día"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {vistaGrafico === "HORAS"
                  ? "Importe vendido por hora en horario comercial"
                  : "Evolución diaria de ventas en el período"}
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/[0.04]">
              <button
                type="button"
                onClick={() => setVistaGrafico("HORAS")}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  vistaGrafico === "HORAS"
                    ? "bg-white text-indigo-600 shadow-xs dark:bg-[#181a33] dark:text-indigo-400"
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
                }`}
              >
                <Clock size={13} />
                <span>Horas</span>
              </button>
              <button
                type="button"
                onClick={() => setVistaGrafico("DIAS")}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  vistaGrafico === "DIAS"
                    ? "bg-white text-indigo-600 shadow-xs dark:bg-[#181a33] dark:text-indigo-400"
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
                }`}
              >
                <BarChart2 size={13} />
                <span>Días</span>
              </button>
            </div>
          </div>

          {/* VISTA 1: VENTAS POR HORA */}
          {vistaGrafico === "HORAS" && (
            <div className="mt-6 flex h-56 gap-3">
              <div className="flex w-14 flex-col justify-between pb-6 text-right text-[10px] font-medium text-slate-400 dark:text-slate-500 select-none">
                <span>S/ {maxMontoHora}</span>
                <span>S/ {Math.round(maxMontoHora * 0.75)}</span>
                <span>S/ {Math.round(maxMontoHora * 0.5)}</span>
                <span>S/ {Math.round(maxMontoHora * 0.25)}</span>
                <span>S/ 0</span>
              </div>

              <div className="flex min-w-0 flex-1 items-end justify-between gap-1 sm:gap-2 border-b border-slate-200 pb-6 dark:border-[#272948]">
                {ventasPorHora.map((v, indice) => {
                  const porcentaje =
                    maxMontoHora > 0 ? Math.min(100, (v.valor / maxMontoHora) * 100) : 0;
                  const tieneVentas = v.valor > 0;

                  return (
                    <div
                      key={v.hora}
                      className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                      title={`${v.hora} — ${formatoSoles(v.valor)}`}
                    >
                      <div className="pointer-events-none absolute -top-8 z-20 hidden whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-[10.5px] font-semibold text-white shadow-md group-hover:block dark:bg-slate-800">
                        {v.hora} · {formatoSoles(v.valor)}
                      </div>

                      <div
                        className={`w-full max-w-[28px] rounded-t-md transition-[height] duration-700 ease-out motion-reduce:transition-none ${
                          tieneVentas
                            ? "bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 shadow-sm"
                            : "bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
                        }`}
                        style={{
                          height: animarGraficos
                            ? tieneVentas
                              ? `${Math.max(6, porcentaje)}%`
                              : "4px"
                            : "0%",
                          transitionDelay: `${indice * 40}ms`,
                        }}
                      />

                      <span className="absolute -bottom-5 text-[10px] font-medium text-slate-400 dark:text-slate-500">
                        {v.horaCorta}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VISTA 2: VENTAS POR DÍA */}
          {vistaGrafico === "DIAS" && (
            <div className="mt-6 flex h-56 gap-3">
              <div className="flex w-14 flex-col justify-between pb-6 text-right text-[10px] font-medium text-slate-400 dark:text-slate-500 select-none">
                <span>S/ {maxMontoDia}</span>
                <span>S/ {Math.round(maxMontoDia * 0.75)}</span>
                <span>S/ {Math.round(maxMontoDia * 0.5)}</span>
                <span>S/ {Math.round(maxMontoDia * 0.25)}</span>
                <span>S/ 0</span>
              </div>

              <div className="flex min-w-0 flex-1 items-end justify-between gap-1 sm:gap-2 border-b border-slate-200 pb-6 dark:border-[#272948]">
                {ventasPorDia.length > 0 ? (
                  ventasPorDia.map((d, indice) => {
                    const porcentaje =
                      maxMontoDia > 0 ? Math.min(100, (d.total / maxMontoDia) * 100) : 0;
                    return (
                      <div
                        key={d.fecha}
                        className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                        title={`${d.fecha} — ${formatoSoles(d.total)} (${d.cantidad} ventas)`}
                      >
                        <div className="pointer-events-none absolute -top-8 z-20 hidden whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-[10.5px] font-semibold text-white shadow-md group-hover:block dark:bg-slate-800">
                          {d.etiqueta} · {formatoSoles(d.total)}
                        </div>

                        <div
                          className="w-full max-w-[32px] rounded-t-md bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 shadow-sm transition-[height] duration-700 ease-out"
                          style={{
                            height: animarGraficos ? `${Math.max(6, porcentaje)}%` : "0%",
                            transitionDelay: `${indice * 40}ms`,
                          }}
                        />

                        <span className="absolute -bottom-5 text-[10px] font-medium text-slate-400 dark:text-slate-500 truncate max-w-[36px]">
                          {d.etiqueta}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">
                    No se registran ventas por días en el período seleccionado.
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* MEDIOS DE PAGO (EFECTIVO, YAPE Y PLIN) */}
        <section className="rounded-2xl border border-slate-200 bg-surface p-5 shadow-sm dark:border-[#272948] dark:bg-[#181a33]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Medios de pago
            </h2>
            <span className="text-[10.5px] font-medium text-slate-400 dark:text-slate-500">
              Registros reales
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Distribución según comprobantes emitidos
          </p>

          <div className="mt-6 space-y-5">
            {mediosPago.map((medio, indice) => (
              <div key={medio.nombre}>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {medio.nombre}
                    </span>
                    <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                      ({medio.porcentaje}%)
                    </span>
                  </div>
                  <span className="font-bold font-mono text-slate-900 dark:text-white">
                    {formatoSoles(medio.monto)}
                  </span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/[0.06]">
                  <div
                    className={`h-full rounded-full ${medio.color} transition-[width] duration-1000 ease-out motion-reduce:transition-none`}
                    style={{
                      width: animarGraficos ? `${medio.porcentaje}%` : "0%",
                      transitionDelay: `${indice * 120}ms`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 text-[11px] text-slate-500 dark:border-white/[0.05] dark:bg-white/[0.02] dark:text-slate-400">
            <p className="font-medium text-slate-700 dark:text-slate-300">
              Total cobrado: {formatoSoles(mediosPago.reduce((s, m) => s + m.monto, 0))}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500">
              Calculado en base a los registros de pagos activos en PostgreSQL.
            </p>
          </div>
        </section>
      </div>

      {/* 3. PRODUCTOS MÁS VENDIDOS Y ATENCIÓN AL INVENTARIO */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* TABLA: PRODUCTOS MÁS VENDIDOS */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-sm xl:col-span-2 dark:border-[#272948] dark:bg-[#181a33]">
          <div className="flex items-center justify-between gap-2 p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                <Flame size={17} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Productos más vendidos
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Ranking por rotación y recaudación del período
                </p>
              </div>
            </div>
            <Link
              to="/reportes"
              className="flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline dark:text-indigo-400"
            >
              Ver reporte detallado <ArrowRight size={13} />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[500px] text-left text-xs">
              <thead className="border-y border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500 dark:border-[#272948] dark:bg-white/[0.02] dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Producto</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3 text-right">Unidades vendidas</th>
                  <th className="px-4 py-3 text-right">Recaudación</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.04]">
                {cargando ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin inline-block mr-2 text-indigo-600" />
                      Calculando ranking en PostgreSQL...
                    </td>
                  </tr>
                ) : rankingProductos.length > 0 ? (
                  rankingProductos.slice(0, 5).map((item, idx) => (
                    <tr key={item.producto_id} className="hover:bg-slate-50/50 transition dark:hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-bold text-slate-400">{idx + 1}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        {item.producto}
                      </td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                        {item.categoria}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {Number(item.unidades_vendidas)} UND
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatoSoles(item.total_recaudado)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-400">
                      No hay datos de ventas en este período para calcular el ranking.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* PANEL: ATENCIÓN AL INVENTARIO */}
        <section className="self-start rounded-2xl border border-slate-200 bg-surface p-5 shadow-sm dark:border-[#272948] dark:bg-[#181a33]">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Atención al inventario
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Productos con stock bajo o agotados
              </p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
              <Package size={17} />
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {cargando ? (
              <p className="text-center text-xs text-slate-400 py-6 dark:text-slate-500">
                Verificando existencias en PostgreSQL...
              </p>
            ) : metricas.alertasInventario.length > 0 ? (
              metricas.alertasInventario.map((item) => {
                const stock = Number(item.stock_actual || 0);
                const min = Number(item.stock_minimo || 0);
                const agotado = stock <= 0;
                const faltante = Math.max(0, min - stock);

                return (
                  <Link
                    key={item.id}
                    to={`/inventario?filtro=${agotado ? "agotado" : "bajo"}&busqueda=${encodeURIComponent(item.nombre)}`}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200/60 bg-slate-50/50 p-2.5 text-xs transition-colors hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-white/[0.04] dark:bg-white/[0.02] dark:hover:border-indigo-500/40 dark:hover:bg-indigo-950/20"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-800 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                        {item.nombre}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-slate-400 dark:text-slate-500">
                        <span>
                          {agotado ? "Sin existencias" : `${stock} ${item.unidad_base?.toLowerCase() || "und"} disp. (mín: ${min})`}
                        </span>
                        {faltante > 0 && (
                          <span className="ml-1.5 font-medium text-amber-600 dark:text-amber-400">
                            · Faltan {faltante} {item.unidad_base?.toLowerCase() || "und"}
                          </span>
                        )}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        agotado
                          ? "border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/70 dark:text-rose-400"
                          : "border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/70 dark:text-amber-400"
                      }`}
                    >
                      {agotado ? "Agotado" : "Stock bajo"}
                    </span>
                  </Link>
                );
              })
            ) : (
              <div className="py-6 text-center text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                ✓ Todo el stock se encuentra en niveles óptimos.
              </div>
            )}
          </div>

          <Link
            to="/inventario?filtro=reponer"
            className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline dark:border-white/[0.06] dark:text-indigo-400 dark:hover:text-indigo-300"
          >
            <span>Revisar los {metricas.productosPorReponerCount} productos por reponer</span>
            <ArrowUpRight size={14} />
          </Link>
        </section>
      </div>

      {/* 4. ÚLTIMAS VENTAS REGISTRADAS */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-sm dark:border-[#272948] dark:bg-[#181a33]">
        <div className="flex items-center justify-between gap-2 p-4 sm:p-5">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Últimas ventas registradas
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Operaciones recientes en el punto de venta
            </p>
          </div>
          <Link
            to="/ventas"
            className="flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline dark:text-indigo-400 dark:hover:text-indigo-300"
          >
            Ver historial completo <ArrowRight size={13} />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead className="border-y border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500 dark:border-[#272948] dark:bg-white/[0.02] dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Comprobante</th>
                <th className="px-4 py-3">Hora</th>
                <th className="px-4 py-3">Cajero</th>
                <th className="px-4 py-3">Medio de pago</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-center">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.04]">
              {cargando ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-400 dark:text-slate-500">
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                      Cargando actividad reciente desde PostgreSQL...
                    </div>
                  </td>
                </tr>
              ) : ultimasVentasTabla.length > 0 ? (
                ultimasVentasTabla.map((venta) => (
                  <tr
                    key={venta.id}
                    className="hover:bg-slate-50/50 transition dark:hover:bg-white/[0.02]"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white">
                      {venta.codigo}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500 dark:text-slate-400">
                      {venta.hora}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                      {venta.cajero || "Cajero general"}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-300">
                      {venta.pago}
                    </td>
                    <td className="px-4 py-3 font-bold font-mono text-right text-slate-900 dark:text-white">
                      {formatoSoles(venta.total)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10.5px] font-semibold ${
                          venta.esRegistrada
                            ? "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/80 dark:bg-emerald-950/70 dark:text-emerald-400"
                            : "border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/80 dark:bg-rose-950/70 dark:text-rose-400"
                        }`}
                      >
                        {venta.estado}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-xs text-slate-400 dark:text-slate-500"
                  >
                    No hay ventas registradas para este período.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* PIE DE PÁGINA */}
      <div className="flex flex-col justify-between gap-2 border-t border-slate-200/80 pt-4 text-[11px] text-slate-400 dark:border-[#272948] dark:text-slate-500 sm:flex-row">
        <span className="flex items-center gap-2">
          <Cloud size={14} className="text-emerald-500" />
          BodegaCloud · Sistema en vivo conectado a PostgreSQL
        </span>
        <span>Control interno · Todos los importes en soles (S/)</span>
      </div>
    </div>
  );
}
