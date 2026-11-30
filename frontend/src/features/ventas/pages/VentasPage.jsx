import { useEffect, useMemo, useState, useCallback } from "react";
import {
  Search,
  Download,
  CalendarDays,
  ChevronDown,
  Filter,
  X,
  Printer,
  FileDown,
  CheckCircle2,
  AlertTriangle,
  ReceiptText,
  Check,
  Loader2,
  CircleAlert,
  Coins,
  TrendingUp,
  Smartphone,
  Eye,
  Clock,
  User,
  ShoppingBag,
  CreditCard,
  Ban,
  Share2,
} from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import { usePagination } from "../../../hooks/usePagination";
import TablePagination from "../../../components/shared/TablePagination";
import { ventasService } from "../../../services/ventasService";
import TicketVentaModal from "../components/TicketVentaModal";
import { exportarVentasExcel } from "../../../utils/excelExport";
import { descargarTicketPDF } from "../../../utils/pdfTicketExport";
import { configuracionService } from "../../../services/configuracionService";

// Formato de moneda en Soles peruanos
const soles = (valor) =>
  `S/ ${Number(valor || 0).toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

// Formato de fecha en hora local de Perú
function formatearFechaPeru(fechaStr) {
  if (!fechaStr) return "—";
  try {
    const d = new Date(fechaStr);
    return new Intl.DateTimeFormat("es-PE", {
      timeZone: "America/Lima",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(d);
  } catch {
    return String(fechaStr);
  }
}

// Formato de hora en hora local de Perú
function formatearHoraPeru(fechaStr) {
  if (!fechaStr) return "—";
  try {
    const d = new Date(fechaStr);
    return new Intl.DateTimeFormat("es-PE", {
      timeZone: "America/Lima",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(d);
  } catch {
    return "";
  }
}

// Comparador de fechas en zona horaria de Perú
function esMismaFechaPeru(d1, d2) {
  try {
    const formato = new Intl.DateTimeFormat("es-PE", {
      timeZone: "America/Lima",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return formato.format(d1) === formato.format(d2);
  } catch {
    return false;
  }
}

// Menú desplegable para filtros
function MenuFiltro({
  icono: Icono,
  etiqueta,
  valorSeleccionado,
  opciones,
  onSeleccionar,
  abierto,
  onToggle,
  ancho = "w-44",
}) {
  return (
    <div className={`relative ${ancho}`}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={abierto}
        className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl border bg-surface px-3 text-xs font-medium transition shadow-xs ${
          abierto
            ? "border-indigo-500 text-indigo-600 ring-2 ring-indigo-500/10 dark:border-indigo-400 dark:text-indigo-400"
            : "border-slate-200 text-slate-700 hover:border-slate-300 dark:border-border dark:text-text-secondary dark:hover:border-slate-600"
        }`}
      >
        <span className="flex items-center gap-2 truncate">
          <Icono size={14} className="shrink-0 text-slate-400 dark:text-text-secondary" />
          <span className="truncate">{etiqueta}: {valorSeleccionado}</span>
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 text-slate-400 transition-transform ${abierto ? "rotate-180" : ""}`}
        />
      </button>

      {abierto && (
        <div className="absolute left-0 top-[calc(100%+6px)] z-30 min-w-full overflow-hidden rounded-xl border border-slate-200 bg-surface p-1.5 shadow-xl dark:border-border dark:bg-slate-900">
          {opciones.map((op) => {
            const activo = valorSeleccionado === op.etiqueta;
            return (
              <button
                key={op.valor}
                type="button"
                onClick={() => onSeleccionar(op.valor)}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs transition ${
                  activo
                    ? "bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                    : "text-slate-600 hover:bg-slate-50 dark:text-text-secondary dark:hover:bg-slate-800/60"
                }`}
              >
                <span>{op.etiqueta}</span>
                {activo && <Check size={14} className="text-indigo-600 dark:text-indigo-400" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function VentasPage() {
  const { user } = useAuth();
  const esAdmin = user?.rol === "ADMINISTRADOR";
  const nombreUsuario = user?.nombre || "Laura Marcelo";

  // Estados de datos
  const [ventas, setVentas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [seleccionadaId, setSeleccionadaId] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [drawerAbierto, setDrawerAbierto] = useState(false);

  // Filtros
  const [busqueda, setBusqueda] = useState("");
  const [filtroPeriodo, setFiltroPeriodo] = useState("TODAS");
  const [filtroMetodo, setFiltroMetodo] = useState("TODOS");
  const [filtroEstado, setFiltroEstado] = useState("TODOS");
  const [menuActivo, setMenuActivo] = useState(null);

  // Estados de acciones
  const [exportando, setExportando] = useState(false);
  const [descargandoPDF, setDescargandoPDF] = useState(false);
  const [ticketModalAbierto, setTicketModalAbierto] = useState(false);
  const [confirmarAnulacion, setConfirmarAnulacion] = useState(false);
  const [motivoAnulacion, setMotivoAnulacion] = useState("");
  const [anulando, setAnulando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [tipoMensaje, setTipoMensaje] = useState("info");
  const [negocio, setNegocio] = useState(null);

  // Cargar configuración comercial oficial
  useEffect(() => {
    let activo = true;
    configuracionService.obtener().then((data) => {
      if (activo && data) setNegocio(data);
    }).catch(() => {});
    return () => { activo = false; };
  }, []);

  // Cargar lista de ventas desde el backend
  const cargarVentas = useCallback(async () => {
    try {
      setCargando(true);
      const data = await ventasService.listar();
      const lista = Array.isArray(data) ? data : [];
      setVentas(lista);
    } catch (err) {
      console.error("Error al cargar ventas:", err);
      setMensaje("No se pudo cargar el historial de ventas.");
      setTipoMensaje("error");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarVentas();
  }, [cargarVentas]);

  // Cargar detalle completo cuando se selecciona una venta
  useEffect(() => {
    let activo = true;
    if (!seleccionadaId) {
      setDetalle(null);
      return;
    }

    async function cargarDetalle() {
      setCargandoDetalle(true);
      try {
        const res = await ventasService.obtenerPorId(seleccionadaId);
        if (activo) {
          setDetalle(res);
        }
      } catch (err) {
        console.error("Error al consultar detalle de venta:", err);
        if (activo) {
          setMensaje(`No se pudo obtener el detalle de la venta #${seleccionadaId}`);
          setTipoMensaje("error");
        }
      } finally {
        if (activo) setCargandoDetalle(false);
      }
    }

    cargarDetalle();
    return () => {
      activo = false;
    };
  }, [seleccionadaId]);

  // Manejo de teclas globales (Escape para cerrar menús y drawer)
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === "Escape") {
        if (confirmarAnulacion) {
          setConfirmarAnulacion(false);
        } else if (drawerAbierto) {
          setDrawerAbierto(false);
        } else if (menuActivo) {
          setMenuActivo(null);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmarAnulacion, drawerAbierto, menuActivo]);

  // FILTRADO DE VENTAS
  const filtradas = useMemo(() => {
    const ahora = new Date();
    const hoyInicio = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    const ayerInicio = new Date(hoyInicio);
    ayerInicio.setDate(ayerInicio.getDate() - 1);
    const hace7Dias = new Date(hoyInicio);
    hace7Dias.setDate(hace7Dias.getDate() - 6);

    return ventas.filter((v) => {
      // 1. Filtro de búsqueda textual
      const q = busqueda.trim().toLowerCase();
      if (q) {
        const ticketStr = String(v.id);
        const ticketPad = String(v.id).padStart(6, "0");
        const cajeroStr = String(v.usuario || "").toLowerCase();
        const obsStr = String(v.observaciones || "").toLowerCase();

        // Buscar también en métodos y referencias de pago
        const pagosLista = Array.isArray(v.pagos) ? v.pagos : [];
        const coincidePago = pagosLista.some(
          (p) =>
            p.metodo_pago?.toLowerCase().includes(q) ||
            p.referencia?.toLowerCase().includes(q)
        );

        const coincide =
          ticketStr.includes(q) ||
          ticketPad.includes(q) ||
          cajeroStr.includes(q) ||
          obsStr.includes(q) ||
          coincidePago;

        if (!coincide) return false;
      }

      // 2. Filtro de período
      const fechaVenta = new Date(v.fecha_venta || v.creado_en);
      if (filtroPeriodo === "HOY") {
        if (!esMismaFechaPeru(fechaVenta, ahora)) return false;
      } else if (filtroPeriodo === "AYER") {
        if (!esMismaFechaPeru(fechaVenta, ayerInicio)) return false;
      } else if (filtroPeriodo === "7_DIAS") {
        if (fechaVenta < hace7Dias) return false;
      } else if (filtroPeriodo === "ESTE_MES") {
        if (
          fechaVenta.getMonth() !== ahora.getMonth() ||
          fechaVenta.getFullYear() !== ahora.getFullYear()
        ) {
          return false;
        }
      }

      // 3. Filtro de método de pago
      if (filtroMetodo !== "TODOS") {
        const pagos = Array.isArray(v.pagos) ? v.pagos : [];
        const tieneMetodo = pagos.some((p) => p.metodo_pago === filtroMetodo);
        if (!tieneMetodo && v.pago !== filtroMetodo) return false;
      }

      // 4. Filtro de estado
      if (filtroEstado !== "TODOS") {
        if (v.estado !== filtroEstado) return false;
      }

      return true;
    });
  }, [ventas, busqueda, filtroPeriodo, filtroMetodo, filtroEstado]);

  // CÁLCULO DE LAS 3 TARJETAS SUPERIORES (Excluyendo ventas anuladas)
  const metricas = useMemo(() => {
    const ahora = new Date();
    const ventasValidas = ventas.filter((v) => v.estado !== "ANULADA");

    // Tarjeta 1: Ventas de hoy
    const ventasHoy = ventasValidas.filter((v) =>
      esMismaFechaPeru(new Date(v.fecha_venta || v.creado_en), ahora)
    );
    const montoHoy = ventasHoy.reduce((acc, v) => acc + Number(v.total || 0), 0);
    const cantidadHoy = ventasHoy.length;

    // Tarjeta 2: Ticket promedio general
    const totalMontoGeneral = ventasValidas.reduce(
      (acc, v) => acc + Number(v.total || 0),
      0
    );
    const cantidadGeneral = ventasValidas.length;
    const ticketPromedio =
      cantidadGeneral > 0 ? totalMontoGeneral / cantidadGeneral : 0;

    // Tarjeta 3: Pagos digitales (Yape + Plin) respecto del total cobrado
    let totalDigital = 0;
    ventasValidas.forEach((v) => {
      const pagos = Array.isArray(v.pagos) ? v.pagos : [];
      pagos.forEach((p) => {
        if (p.metodo_pago === "YAPE" || p.metodo_pago === "PLIN") {
          totalDigital += Number(p.monto || 0);
        }
      });
      // Fallback si no tiene desglose de pagos pero tiene campo pago
      if (!pagos.length && (v.pago === "YAPE" || v.pago === "PLIN")) {
        totalDigital += Number(v.total || 0);
      }
    });

    const porcentajeDigital =
      totalMontoGeneral > 0
        ? Math.round((totalDigital / totalMontoGeneral) * 100)
        : 0;

    return {
      montoHoy,
      cantidadHoy,
      ticketPromedio,
      cantidadGeneral,
      porcentajeDigital,
      totalDigital,
    };
  }, [ventas]);

  // Paginación uniforme para Ventas
  const paginationVentas = usePagination({
    items: filtradas,
    storageKey: "historial_ventas",
    initialPageSize: 10,
  });

  const { page: paginaSegura, setPage: setPagina, totalPages: totalPaginas } = paginationVentas;
  const visibles = paginationVentas.paginatedItems;

  useEffect(() => {
    paginationVentas.resetPage();
  }, [busqueda, filtroPeriodo, filtroMetodo, filtroEstado]);

  // Selección y apertura de drawer
  const abrirDetalle = (venta) => {
    setSeleccionadaId(venta.id);
    setDrawerAbierto(true);
    setConfirmarAnulacion(false);
  };

  // Exportar ventas a Excel (.xlsx)
  const handleExportarExcel = async () => {
    if (!filtradas.length) {
      setMensaje("No hay ventas para exportar con los filtros seleccionados.");
      setTipoMensaje("info");
      return;
    }

    try {
      setExportando(true);
      const nombresPeriodo = {
        TODAS: "Todas las fechas",
        HOY: "Hoy",
        AYER: "Ayer",
        "7_DIAS": "Últimos 7 días",
        ESTE_MES: "Este mes",
      };

      await exportarVentasExcel({
        ventas: filtradas,
        filtros: {
          periodo: nombresPeriodo[filtroPeriodo] || filtroPeriodo,
          metodo: filtroMetodo === "TODOS" ? "Todos los métodos" : filtroMetodo,
          estado:
            filtroEstado === "TODOS"
              ? "Todos los estados"
              : filtroEstado === "REGISTRADA"
              ? "Registradas"
              : "Anuladas",
          busqueda: busqueda || null,
        },
        usuario: nombreUsuario,
      });

      setMensaje("Reporte de ventas en Excel generado y descargado con éxito.");
      setTipoMensaje("success");
    } catch (err) {
      console.error("Error al exportar Excel:", err);
      setMensaje("Ocurrió un error al generar el archivo Excel.");
      setTipoMensaje("error");
    } finally {
      setExportando(false);
    }
  };

  // Descargar ticket en PDF
  const handleDescargarPDF = () => {
    if (!detalle) return;
    try {
      setDescargandoPDF(true);
      descargarTicketPDF(detalle, negocio);
      setMensaje(`Ticket #${detalle.id} descargado en formato PDF.`);
      setTipoMensaje("success");
    } catch (err) {
      console.error("Error al descargar PDF:", err);
      setMensaje("Error al generar el ticket en PDF.");
      setTipoMensaje("error");
    } finally {
      setDescargandoPDF(false);
    }
  };

  // Anular venta (administrador)
  const handleAnular = async () => {
    if (!detalle || detalle.estado === "ANULADA") return;

    setAnulando(true);
    try {
      await ventasService.anular(detalle.id, motivoAnulacion);
      setMensaje(`La venta #${detalle.id} fue anulada correctamente. Stock devuelto a inventario.`);
      setTipoMensaje("success");
      setConfirmarAnulacion(false);
      setMotivoAnulacion("");

      // Actualizar listado y detalle activo
      await cargarVentas();
      const actualizado = await ventasService.obtenerPorId(detalle.id);
      setDetalle(actualizado);
    } catch (err) {
      console.error("Error al anular venta:", err);
      setMensaje(err.message || "No se pudo anular la venta en el servidor.");
      setTipoMensaje("error");
    } finally {
      setAnulando(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 text-slate-800 dark:text-text-primary">
      {/* 1. ENCABEZADO DEL MÓDULO */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Historial de ventas
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-text-secondary">
            Consulta comprobantes, pagos y operaciones realizadas.
          </p>
        </div>

        <button
          type="button"
          disabled={exportando || cargando}
          onClick={handleExportarExcel}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 active:scale-95 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
        >
          {exportando ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              <span>Generando Excel...</span>
            </>
          ) : (
            <>
              <Download size={15} />
              <span>Exportar ventas</span>
            </>
          )}
        </button>
      </div>

      {/* AVISOS DEL SISTEMA */}
      {mensaje && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs transition ${
            tipoMensaje === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
              : tipoMensaje === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
              : "border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200"
          }`}
        >
          <span className="flex items-center gap-2">
            {tipoMensaje === "error" ? (
              <CircleAlert size={16} className="text-rose-600 dark:text-rose-400 shrink-0" />
            ) : tipoMensaje === "success" ? (
              <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <CircleAlert size={16} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
            )}
            <span>{mensaje}</span>
          </span>
          <button
            type="button"
            onClick={() => setMensaje("")}
            className="rounded p-1 hover:bg-black/5 dark:hover:bg-white/10"
            aria-label="Cerrar aviso"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* 2. TARJETAS SUPERIORES (3 TARJETAS HORIZONTALES) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Tarjeta 1: Ventas de hoy */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-surface p-5 shadow-xs transition dark:border-border dark:bg-slate-900">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <Coins size={24} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-500 dark:text-text-secondary">
              Ventas de hoy
            </p>
            <h3 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {soles(metricas.montoHoy)}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-text-secondary">
              {metricas.cantidadHoy} {metricas.cantidadHoy === 1 ? "venta registrada" : "ventas registradas"}
            </p>
          </div>
        </div>

        {/* Tarjeta 2: Ticket promedio */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-surface p-5 shadow-xs transition dark:border-border dark:bg-slate-900">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <TrendingUp size={24} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-500 dark:text-text-secondary">
              Ticket promedio
            </p>
            <h3 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {soles(metricas.ticketPromedio)}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-text-secondary">
              Promedio de {metricas.cantidadGeneral} ventas completadas
            </p>
          </div>
        </div>

        {/* Tarjeta 3: Pagos digitales (Yape + Plin) */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-surface p-5 shadow-xs transition dark:border-border dark:bg-slate-900">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400">
            <Smartphone size={24} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-500 dark:text-text-secondary">
              Pagos digitales (Yape y Plin)
            </p>
            <h3 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {metricas.porcentajeDigital}%
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-text-secondary">
              {soles(metricas.totalDigital)} cobrados vía billetera móvil
            </p>
          </div>
        </div>
      </div>

      {/* 3. TABLA DE OPERACIONES RECIENTES */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-surface shadow-xs dark:border-border dark:bg-slate-900">
        {/* Cabecera y Barra de herramientas */}
        <div className="border-b border-slate-100 p-5 dark:border-border">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Operaciones recientes
              </h2>
              <p className="text-xs text-slate-500 dark:text-text-secondary">
                Ordenadas desde la más reciente.
              </p>
            </div>
            <div className="text-xs text-slate-500 dark:text-text-secondary">
              {filtradas.length} {filtradas.length === 1 ? "registro encontrado" : "registros encontrados"}
            </div>
          </div>

          {/* Filtros y Buscador */}
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            {/* Buscador */}
            <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-surface px-3 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/10 dark:border-border dark:bg-slate-900">
              <Search size={15} className="shrink-0 text-slate-400 dark:text-text-secondary" />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => {
                  setBusqueda(e.target.value);
                  setPagina(1);
                }}
                placeholder="Buscar por ticket N°, cajero, cliente o ref..."
                className="h-10 min-w-0 flex-1 bg-transparent text-xs text-slate-800 placeholder:text-slate-400 outline-none dark:text-white dark:placeholder:text-text-secondary"
              />
              {busqueda && (
                <button
                  type="button"
                  onClick={() => {
                    setBusqueda("");
                    setPagina(1);
                  }}
                  className="rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                  aria-label="Limpiar búsqueda"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Filtro por Fecha / Período */}
            <MenuFiltro
              icono={CalendarDays}
              etiqueta="Fecha"
              valorSeleccionado={
                filtroPeriodo === "HOY"
                  ? "Hoy"
                  : filtroPeriodo === "AYER"
                  ? "Ayer"
                  : filtroPeriodo === "7_DIAS"
                  ? "Últimos 7 días"
                  : filtroPeriodo === "ESTE_MES"
                  ? "Este mes"
                  : "Todas"
              }
              opciones={[
                { valor: "TODAS", etiqueta: "Todas" },
                { valor: "HOY", etiqueta: "Hoy" },
                { valor: "AYER", etiqueta: "Ayer" },
                { valor: "7_DIAS", etiqueta: "Últimos 7 días" },
                { valor: "ESTE_MES", etiqueta: "Este mes" },
              ]}
              abierto={menuActivo === "periodo"}
              onToggle={() => setMenuActivo(menuActivo === "periodo" ? null : "periodo")}
              onSeleccionar={(v) => {
                setFiltroPeriodo(v);
                setPagina(1);
                setMenuActivo(null);
              }}
              ancho="w-40"
            />

            {/* Filtro por Método de Pago */}
            <MenuFiltro
              icono={CreditCard}
              etiqueta="Pago"
              valorSeleccionado={
                filtroMetodo === "EFECTIVO"
                  ? "Efectivo"
                  : filtroMetodo === "YAPE"
                  ? "Yape"
                  : filtroMetodo === "PLIN"
                  ? "Plin"
                  : "Todos"
              }
              opciones={[
                { valor: "TODOS", etiqueta: "Todos" },
                { valor: "EFECTIVO", etiqueta: "Efectivo" },
                { valor: "YAPE", etiqueta: "Yape" },
                { valor: "PLIN", etiqueta: "Plin" },
              ]}
              abierto={menuActivo === "metodo"}
              onToggle={() => setMenuActivo(menuActivo === "metodo" ? null : "metodo")}
              onSeleccionar={(v) => {
                setFiltroMetodo(v);
                setPagina(1);
                setMenuActivo(null);
              }}
              ancho="w-36"
            />

            {/* Filtro por Estado */}
            <MenuFiltro
              icono={Filter}
              etiqueta="Estado"
              valorSeleccionado={
                filtroEstado === "REGISTRADA"
                  ? "Registradas"
                  : filtroEstado === "ANULADA"
                  ? "Anuladas"
                  : "Todos"
              }
              opciones={[
                { valor: "TODOS", etiqueta: "Todos" },
                { valor: "REGISTRADA", etiqueta: "Registradas" },
                { valor: "ANULADA", etiqueta: "Anuladas" },
              ]}
              abierto={menuActivo === "estado"}
              onToggle={() => setMenuActivo(menuActivo === "estado" ? null : "estado")}
              onSeleccionar={(v) => {
                setFiltroEstado(v);
                setPagina(1);
                setMenuActivo(null);
              }}
              ancho="w-38"
            />
          </div>
        </div>

        {/* VISTA MÓVIL EN TARJETAS (MD:HIDDEN) */}
        <div className="md:hidden divide-y divide-slate-100 dark:divide-border">
          {cargando ? (
            <div className="flex flex-col items-center justify-center p-8 text-slate-500">
              <Loader2 size={24} className="animate-spin text-indigo-600 mb-2" />
              <p className="text-xs">Cargando ventas...</p>
            </div>
          ) : visibles.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <ReceiptText size={28} className="mx-auto mb-2 opacity-30" />
              <p className="text-xs font-semibold">No se encontraron operaciones</p>
            </div>
          ) : (
            visibles.map((v) => {
              const esRegistrada = v.estado === "REGISTRADA";
              const articulos = Number(v.cantidad_articulos || v.articulos || 0);
              const pagosLista = Array.isArray(v.pagos) ? v.pagos : [];
              const metodosUnicos = pagosLista.length
                ? [...new Set(pagosLista.map((p) => p.metodo_pago))]
                : [v.pago || "EFECTIVO"];

              return (
                <div
                  key={`mob-v-${v.id}`}
                  onClick={() => abrirDetalle(v)}
                  className="p-4 space-y-2.5 transition active:bg-slate-50 dark:active:bg-slate-800/60 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-sm text-indigo-600 dark:text-indigo-400">
                      #{String(v.id).padStart(6, "0")}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                        esRegistrada
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
                          : "bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300"
                      }`}
                    >
                      {esRegistrada ? "REGISTRADA" : "ANULADA"}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-800 dark:text-text-primary">
                        {formatearFechaPeru(v.fecha_venta || v.creado_en)} · {formatearHoraPeru(v.fecha_venta || v.creado_en)}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-text-secondary mt-0.5">
                        {v.usuario || "Laura Marcelo"} · {articulos} {articulos === 1 ? "artículo" : "artículos"}
                      </p>
                    </div>
                    <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {soles(v.total)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1 text-xs">
                    <div className="flex flex-wrap gap-1">
                      {metodosUnicos.map((m) => (
                        <span
                          key={m}
                          className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          {m}
                        </span>
                      ))}
                    </div>
                    <span className="text-indigo-600 dark:text-indigo-400 text-xs font-semibold flex items-center gap-1">
                      Ver ticket →
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* TABLA PRINCIPAL (HIDDEN MD:BLOCK) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-slate-50/80 font-medium text-slate-500 dark:bg-slate-800/50 dark:text-text-secondary">
              <tr>
                <th className="px-4 py-3.5">Venta</th>
                <th className="px-4 py-3.5">Fecha y hora</th>
                <th className="px-4 py-3.5">Cajero</th>
                <th className="px-4 py-3.5 text-center">Productos</th>
                <th className="px-4 py-3.5">Método de pago</th>
                <th className="px-4 py-3.5 text-right">Total</th>
                <th className="px-4 py-3.5 text-center">Estado</th>
                <th className="px-4 py-3.5 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-border">
              {cargando ? (
                <tr>
                  <td colSpan={8} className="px-4 py-16 text-center text-slate-500 dark:text-text-secondary">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Loader2 size={24} className="animate-spin text-indigo-600 dark:text-indigo-400" />
                      <p className="font-medium">Cargando historial de ventas...</p>
                    </div>
                  </td>
                </tr>
              ) : visibles.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-16 text-center text-slate-400 dark:text-text-secondary">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <ReceiptText size={32} className="text-slate-300 dark:text-slate-600" />
                      <p className="font-medium text-slate-600 dark:text-text-secondary">
                        No se encontraron operaciones
                      </p>
                      <p className="text-xs">
                        Intenta ajustar los filtros de fecha, método de pago o término de búsqueda.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                visibles.map((v) => {
                  const seleccionada = seleccionadaId === v.id && drawerAbierto;
                  const esRegistrada = v.estado === "REGISTRADA";
                  const articulos = Number(v.cantidad_articulos || v.articulos || 0);

                  // Desglose de pagos
                  const pagosLista = Array.isArray(v.pagos) ? v.pagos : [];
                  const metodosUnicos = pagosLista.length
                    ? [...new Set(pagosLista.map((p) => p.metodo_pago))]
                    : [v.pago || "EFECTIVO"];

                  return (
                    <tr
                      key={v.id}
                      onClick={() => abrirDetalle(v)}
                      className={`group cursor-pointer transition hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                        seleccionada
                          ? "bg-indigo-50/70 border-l-4 border-l-indigo-600 dark:bg-indigo-950/40 dark:border-l-indigo-500"
                          : ""
                      }`}
                    >
                      {/* Venta (Número de ticket) */}
                      <td className="px-4 py-3.5 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        #{String(v.id).padStart(6, "0")}
                      </td>

                      {/* Fecha y hora */}
                      <td className="px-4 py-3.5 text-slate-600 dark:text-text-secondary">
                        <div className="font-medium text-slate-800 dark:text-text-primary">
                          {formatearFechaPeru(v.fecha_venta || v.creado_en)}
                        </div>
                        <div className="text-[11px] text-slate-400 dark:text-text-secondary">
                          {formatearHoraPeru(v.fecha_venta || v.creado_en)}
                        </div>
                      </td>

                      {/* Cajero */}
                      <td className="px-4 py-3.5 text-slate-700 dark:text-text-primary">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <User size={13} className="text-slate-400" />
                          {v.usuario || "Laura Marcelo"}
                        </span>
                      </td>

                      {/* Productos / Artículos */}
                      <td className="px-4 py-3.5 text-center text-slate-700 dark:text-text-primary">
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          <ShoppingBag size={12} className="text-slate-400" />
                          {articulos} {articulos === 1 ? "art." : "arts."}
                        </span>
                      </td>

                      {/* Método de pago */}
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          {metodosUnicos.map((m) => {
                            if (m === "YAPE") {
                              return (
                                <span
                                  key={m}
                                  className="rounded-md border border-purple-200 bg-purple-50 px-2 py-0.5 text-[10.5px] font-bold text-purple-700 dark:border-purple-800 dark:bg-purple-950/60 dark:text-purple-300"
                                >
                                  Yape
                                </span>
                              );
                            }
                            if (m === "PLIN") {
                              return (
                                <span
                                  key={m}
                                  className="rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10.5px] font-bold text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
                                >
                                  Plin
                                </span>
                              );
                            }
                            return (
                              <span
                                key={m}
                                className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10.5px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                              >
                                Efectivo
                              </span>
                            );
                          })}
                        </div>
                      </td>

                      {/* Total en soles */}
                      <td className="px-4 py-3.5 text-right font-bold text-slate-900 dark:text-white">
                        {soles(v.total)}
                      </td>

                      {/* Estado */}
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[10.5px] font-semibold border ${
                            esRegistrada
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                              : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300"
                          }`}
                        >
                          {esRegistrada ? (
                            <>
                              <CheckCircle2 size={12} />
                              <span>Registrada</span>
                            </>
                          ) : (
                            <>
                              <Ban size={12} />
                              <span>Anulada</span>
                            </>
                          )}
                        </span>
                      </td>

                      {/* Acción */}
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            abrirDetalle(v);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-surface px-2.5 py-1.5 text-xs font-semibold text-indigo-600 transition hover:border-indigo-300 hover:bg-indigo-50 dark:border-border dark:text-indigo-400 dark:hover:bg-indigo-950/60"
                        >
                          <Eye size={13} />
                          <span>Detalle</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación uniforme */}
        <TablePagination
          page={paginationVentas.page}
          totalPages={paginationVentas.totalPages}
          totalItems={paginationVentas.totalItems}
          pageSize={paginationVentas.pageSize}
          onPageChange={paginationVentas.setPage}
          onPageSizeChange={paginationVentas.setPageSize}
          startIndex={paginationVentas.startIndex}
          endIndex={paginationVentas.endIndex}
          itemName="operaciones"
          disabled={cargando}
        />
      </section>

      {/* 4. PANEL LATERAL DE DETALLE (DRAWER TIPO POS) */}
      {drawerAbierto && (
        <div
          className="fixed inset-0 z-50 overflow-hidden bg-slate-900/50 backdrop-blur-xs transition-opacity dark:bg-black/70"
          onClick={() => setDrawerAbierto(false)}
        >
          <div className="absolute inset-y-0 right-0 flex max-w-full pl-6">
            <aside
              className="flex w-screen max-w-[440px] flex-col bg-white shadow-2xl transition dark:bg-slate-900 border-l border-slate-200 dark:border-border"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Encabezado fijo del drawer */}
              <div className="flex items-center justify-between border-b border-slate-200/90 px-6 py-4 dark:border-border">
                <div>
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    COMPROBANTE DE VENTA
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    Ticket #{String(seleccionadaId).padStart(6, "0")}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-text-secondary">
                    {detalle
                      ? `${formatearFechaPeru(detalle.fecha_venta || detalle.creado_en)} · ${formatearHoraPeru(detalle.fecha_venta || detalle.creado_en)}`
                      : "Cargando fecha..."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerAbierto(false)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
                  aria-label="Cerrar panel de detalle"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Contenido scrolleable del drawer */}
              <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
                {cargandoDetalle ? (
                  <div className="flex h-64 flex-col items-center justify-center gap-3 text-slate-500">
                    <Loader2 size={24} className="animate-spin text-indigo-600 dark:text-indigo-400" />
                    <span>Cargando detalle completo...</span>
                  </div>
                ) : detalle ? (
                  <>
                    {/* Alerta si está anulada */}
                    {detalle.estado === "ANULADA" && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                        <div className="flex items-center gap-2 font-bold">
                          <Ban size={15} className="text-rose-600" />
                          <span>VENTA ANULADA</span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed">
                          Esta venta fue anulada en el sistema. Los artículos fueron reingresados al inventario y el monto no se contabiliza en las ventas efectivas.
                        </p>
                      </div>
                    )}

                    {/* Tarjeta de resumen */}
                    <div className="rounded-2xl border border-slate-200/90 bg-slate-50/80 p-4 dark:border-border dark:bg-slate-800/40">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-500 dark:text-text-secondary">
                          Total cobrado
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold border ${
                            detalle.estado === "REGISTRADA"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                          }`}
                        >
                          {detalle.estado === "REGISTRADA" ? "Registrada" : "Anulada"}
                        </span>
                      </div>
                      <div className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
                        {soles(detalle.total)}
                      </div>
                      <div className="mt-2 flex items-center justify-between border-t border-slate-200/60 pt-2 text-[11px] text-slate-500 dark:border-border dark:text-text-secondary">
                        <span>Atendido por:</span>
                        <span className="font-semibold text-slate-800 dark:text-text-primary">
                          {detalle.usuario || "Laura Marcelo"}
                        </span>
                      </div>
                      {detalle.sesion_caja_id && (
                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-text-secondary">
                          <span>Sesión de caja:</span>
                          <span className="font-semibold text-slate-800 dark:text-text-primary">
                            Sesión #{detalle.sesion_caja_id}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Productos vendidos */}
                    <div>
                      <h4 className="font-bold text-slate-900 dark:text-white">
                        Productos vendidos ({(detalle.detalles || []).length})
                      </h4>
                      <div className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-surface dark:divide-border dark:border-border dark:bg-slate-900">
                        {(detalle.detalles || []).map((item, idx) => {
                          const cant = Number(item.cantidad || 1);
                          const pUnit = Number(item.precio_unitario || item.precio || 0);
                          const sub = item.subtotal != null ? Number(item.subtotal) : cant * pUnit;

                          return (
                            <div key={item.id || idx} className="p-3">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <p className="font-semibold text-slate-800 dark:text-white">
                                    {item.producto || item.presentacion || `Artículo #${idx + 1}`}
                                  </p>
                                  {item.presentacion && (
                                    <p className="text-[11px] text-slate-500 dark:text-text-secondary">
                                      {item.presentacion}
                                    </p>
                                  )}
                                </div>
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {soles(sub)}
                                </span>
                              </div>
                              <div className="mt-1 text-[11px] text-slate-500 dark:text-text-secondary">
                                {cant} {cant === 1 ? "unidad" : "unidades"} × {soles(pUnit)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Información del pago */}
                    <div>
                      <h4 className="font-bold text-slate-900 dark:text-white">
                        Información del pago
                      </h4>
                      <div className="mt-2 space-y-2 rounded-xl border border-slate-200/80 bg-surface p-3.5 dark:border-border dark:bg-slate-900">
                        {(detalle.pagos || []).length === 0 ? (
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">Método:</span>
                            <span className="font-bold">EFECTIVO</span>
                          </div>
                        ) : (
                          (detalle.pagos || []).map((pago, pIdx) => (
                            <div key={pago.id || pIdx} className="space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-slate-700 dark:text-text-secondary">
                                  {pago.metodo_pago}
                                </span>
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {soles(pago.monto)}
                                </span>
                              </div>
                              {pago.referencia && (
                                <div className="flex items-center justify-between text-[11px] text-slate-500">
                                  <span>N° de Referencia:</span>
                                  <span className="font-mono">{pago.referencia}</span>
                                </div>
                              )}
                            </div>
                          ))
                        )}

                        {detalle.observaciones && (
                          <div className="border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-border">
                            <span>Observaciones / Cliente: </span>
                            <span className="font-medium text-slate-700 dark:text-text-primary">
                              {detalle.observaciones}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Totales */}
                    <div className="space-y-1.5 border-t border-slate-200 pt-3 dark:border-border">
                      <div className="flex justify-between text-slate-500 dark:text-text-secondary">
                        <span>Subtotal</span>
                        <span>{soles(detalle.subtotal)}</span>
                      </div>
                      {Number(detalle.descuento || 0) > 0 && (
                        <div className="flex justify-between text-rose-600 dark:text-rose-400">
                          <span>Descuento aplicado</span>
                          <span>- {soles(detalle.descuento)}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-1 text-sm font-bold text-slate-900 dark:text-white">
                        <span>Total de venta</span>
                        <span className="text-base text-indigo-600 dark:text-indigo-400">
                          {soles(detalle.total)}
                        </span>
                      </div>
                    </div>

                    {/* Opción de anular (Solo Administrador y si está REGISTRADA) */}
                    {esAdmin && detalle.estado === "REGISTRADA" && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => setConfirmarAnulacion(true)}
                          className="w-full text-center text-xs font-semibold text-rose-600 transition hover:text-rose-700 hover:underline dark:text-rose-400"
                        >
                          Anular esta venta
                        </button>
                      </div>
                    )}

                    {/* Leyenda legal obligatoria */}
                    <p className="text-center text-[10px] leading-relaxed text-slate-400 dark:text-text-secondary">
                      TICKET INTERNO DE VENTA — NO VÁLIDO COMO COMPROBANTE TRIBUTARIO
                    </p>
                  </>
                ) : null}
              </div>

              {/* Botones de acción fijados en el pie del drawer */}
              <div className="border-t border-slate-200/90 bg-slate-50/70 p-4 dark:border-border dark:bg-slate-900">
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  {/* Botón principal: Descargar ticket (PDF) */}
                  <button
                    type="button"
                    disabled={!detalle || descargandoPDF}
                    onClick={handleDescargarPDF}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 active:scale-95 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                  >
                    {descargandoPDF ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <FileDown size={15} />
                    )}
                    <span>Descargar ticket</span>
                  </button>

                  {/* Botón secundario: Imprimir térmico */}
                  <button
                    type="button"
                    disabled={!detalle}
                    onClick={() => setTicketModalAbierto(true)}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-100 active:scale-95 disabled:opacity-50 dark:border-border dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
                  >
                    <Printer size={15} />
                    <span>Imprimir</span>
                  </button>
                </div>
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* 5. MODAL DE IMPRESIÓN / REIMPRESIÓN TÉRMICA */}
      {ticketModalAbierto && detalle && (
        <TicketVentaModal
          isOpen={ticketModalAbierto}
          onClose={() => setTicketModalAbierto(false)}
          venta={detalle}
          esReimpresion={true}
        />
      )}

      {/* 6. MODAL DE CONFIRMACIÓN DE ANULACIÓN */}
      {confirmarAnulacion && detalle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs dark:bg-black/70"
          onClick={() => setConfirmarAnulacion(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirmar anulación"
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl dark:border dark:border-border dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <AlertTriangle size={20} />
              <h3 className="text-base font-bold">
                ¿Anular la venta #{String(detalle.id).padStart(6, "0")}?
              </h3>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-text-secondary">
              Esta acción marcará la venta como <strong>ANULADA</strong>, devolverá los productos vendidos al stock de inventario y actualizará el saldo de la caja.
            </p>

            <div className="mt-3.5">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-text-secondary">
                Motivo de anulación (opcional):
              </label>
              <input
                type="text"
                maxLength={100}
                value={motivoAnulacion}
                onChange={(e) => setMotivoAnulacion(e.target.value)}
                placeholder="Ej. Error en digitación, devolución de cliente..."
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 dark:border-border dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={anulando}
                onClick={() => setConfirmarAnulacion(false)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-border dark:text-text-secondary dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={anulando}
                onClick={handleAnular}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50"
              >
                {anulando ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    <span>Anulando...</span>
                  </>
                ) : (
                  <span>Confirmar anulación</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
