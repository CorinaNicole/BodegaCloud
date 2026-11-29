import { useState, useEffect, useMemo, useRef } from 'react';
import {
  Wallet,
  LockKeyhole,
  Unlock,
  ArrowDownLeft,
  ArrowUpRight,
  Receipt,
  Coins,
  TrendingUp,
  FileText,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  X,
  History,
  Clock,
  Search,
  FileSpreadsheet,
  MoreVertical,
  Printer,
  Eye,
  BarChart2,
  Banknote,
  Smartphone,
  Scale,
  Calendar,
  Layers,
  ChevronDown,
} from 'lucide-react';
import { cajaService } from '../../../services/cajaService';
import { ventasService } from '../../../services/ventasService';
import { useAuth } from '../../../hooks/useAuth';
import { usePagination } from '../../../hooks/usePagination';
import TablePagination from '../../../components/shared/TablePagination';
import { exportarCajaExcel } from '../../../utils/excelExport';
import TicketVentaModal from '../../ventas/components/TicketVentaModal';

const moneda = (valor) =>
  `S/ ${Number(valor || 0).toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function CajasPage() {
  const { user } = useAuth();
  const [caja, setCaja] = useState(null);
  const [ventasSesion, setVentasSesion] = useState([]);
  const [todasVentas, setTodasVentas] = useState([]);
  const [movimientos, setMovimientos] = useState([]);
  const [sesionesHistoricas, setSesionesHistoricas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [mensajeExito, setMensajeExito] = useState('');
  const [exportandoExcel, setExportandoExcel] = useState(false);

  // Filtro de búsqueda en ventas del turno
  const [busquedaVentas, setBusquedaVentas] = useState('');

  // Menú contextual en tabla de ventas (3 puntos)
  const [menuAbiertoVentaId, setMenuAbiertoVentaId] = useState(null);
  const menuRef = useRef(null);

  // Modal de Ticket / Comprobante
  const [ticketVentaSeleccionada, setTicketVentaSeleccionada] = useState(null);
  const [modalTicketAbierto, setModalTicketAbierto] = useState(false);

  // Drawer / Modal "Ver movimientos"
  const [modalMovimientosAbierto, setModalMovimientosAbierto] = useState(false);

  // Modal Apertura
  const [modalAbrirAbierto, setModalAbrirAbierto] = useState(false);
  const [montoApertura, setMontoApertura] = useState('100.00');
  const [abriendo, setAbriendo] = useState(false);
  const [errorAbrir, setErrorAbrir] = useState('');

  // Modal Movimiento (Ingreso / Retiro)
  const [modalMovimiento, setModalMovimiento] = useState(null); // 'INGRESO' o 'RETIRO'
  const [montoMov, setMontoMov] = useState('');
  const [motivoMov, setMotivoMov] = useState('');
  const [guardandoMov, setGuardandoMov] = useState(false);
  const [errorMov, setErrorMov] = useState('');

  // Arqueo y Cierre en panel derecho
  const [efectivoContadoInput, setEfectivoContadoInput] = useState('');
  const [modalConfirmarCierre, setModalConfirmarCierre] = useState(false);
  const [obsCierre, setObsCierre] = useState('');
  const [cerrando, setCerrando] = useState(false);
  const [errorCierre, setErrorCierre] = useState('');

  // Cerrar menú de 3 puntos al hacer clic fuera
  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuAbiertoVentaId(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const cargarDatosCaja = async () => {
    setCargando(true);
    setError(null);
    try {
      const [cajaActual, todasLasVentas, historialSesiones] = await Promise.all([
        cajaService.obtenerCajaActual(),
        ventasService.listar(),
        cajaService.listarSesiones(),
      ]);

      setCaja(cajaActual);
      setTodasVentas(todasLasVentas || []);
      setSesionesHistoricas(historialSesiones || []);

      if (cajaActual) {
        // Filtrar ventas de esta sesión específica
        const ventasDeEstaCaja = (todasLasVentas || []).filter(
          (v) => String(v.sesion_caja_id) === String(cajaActual.id)
        );
        setVentasSesion(ventasDeEstaCaja);

        // Cargar movimientos de efectivo de la sesión
        const movs = await cajaService.listarMovimientos(cajaActual.id);
        setMovimientos(movs || []);
      } else {
        setVentasSesion([]);
        setMovimientos([]);
      }
    } catch (err) {
      setError(err.message || 'Error al consultar la caja');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatosCaja();
  }, []);

  // ==========================================
  // CÁLCULOS CONTABLES PRECISOS
  // ==========================================
  const ventasValidas = useMemo(
    () => ventasSesion.filter((v) => v.estado === 'REGISTRADA'),
    [ventasSesion]
  );

  const totalVentas = useMemo(
    () => ventasValidas.reduce((acc, v) => acc + Number(v.total || 0), 0),
    [ventasValidas]
  );

  const cantidadVentas = ventasValidas.length;
  const fondoInicial = Number(caja?.monto_inicial || 0);

  // Desglose por método de pago admitido (EFECTIVO, YAPE, PLIN - Sin Tarjeta)
  const desgloseMetodos = useMemo(() => {
    let efectivo = 0;
    let yape = 0;
    let plin = 0;

    ventasValidas.forEach((v) => {
      if (Array.isArray(v.pagos) && v.pagos.length > 0) {
        v.pagos.forEach((p) => {
          const m = Number(p.monto || 0);
          if (p.metodo_pago === 'EFECTIVO') efectivo += m;
          else if (p.metodo_pago === 'YAPE') yape += m;
          else if (p.metodo_pago === 'PLIN') plin += m;
        });
      } else {
        const m = Number(v.total || 0);
        if (v.metodo_pago === 'EFECTIVO') efectivo += m;
        else if (v.metodo_pago === 'YAPE') yape += m;
        else if (v.metodo_pago === 'PLIN') plin += m;
      }
    });

    const totalCobrado = efectivo + yape + plin;
    const calcPct = (monto) => (totalCobrado > 0 ? ((monto / totalCobrado) * 100).toFixed(1) : '0.0');

    return {
      efectivo: { monto: efectivo, pct: calcPct(efectivo) },
      yape: { monto: yape, pct: calcPct(yape) },
      plin: { monto: plin, pct: calcPct(plin) },
      totalCobrado,
    };
  }, [ventasValidas]);

  // Movimientos de efectivo (Ingresos y Retiros)
  const totalIngresos = useMemo(
    () =>
      movimientos
        .filter((m) => m.tipo_movimiento === 'INGRESO')
        .reduce((s, m) => s + Number(m.monto || 0), 0),
    [movimientos]
  );

  const totalRetiros = useMemo(
    () =>
      movimientos
        .filter((m) => m.tipo_movimiento === 'RETIRO')
        .reduce((s, m) => s + Number(m.monto || 0), 0),
    [movimientos]
  );

  // Efectivo físico esperado en gaveta:
  // Fondo de apertura + Ventas en efectivo + Ingresos − Retiros
  const efectivoEsperado = useMemo(() => {
    if (caja?.efectivo_esperado !== undefined && caja?.efectivo_esperado !== null && caja.estado === 'CERRADA') {
      return Number(caja.efectivo_esperado);
    }
    return fondoInicial + desgloseMetodos.efectivo.monto + totalIngresos - totalRetiros;
  }, [fondoInicial, desgloseMetodos.efectivo.monto, totalIngresos, totalRetiros, caja]);

  // Diferencia de arqueo calculada en vivo
  const diferenciaCalculada = useMemo(() => {
    if (!efectivoContadoInput || isNaN(Number(efectivoContadoInput))) return 0;
    return Number(efectivoContadoInput) - efectivoEsperado;
  }, [efectivoContadoInput, efectivoEsperado]);

  // Filtrado de ventas en la tabla
  const ventasFiltradas = useMemo(() => {
    if (!busquedaVentas.trim()) return ventasSesion;
    const q = busquedaVentas.toLowerCase().trim();
    return ventasSesion.filter((v) => {
      const ticket = `#${String(v.id).padStart(5, '0')}`.toLowerCase();
      const idRaw = String(v.id);
      const cliente = (v.cliente || 'Cliente general').toLowerCase();
      const metodo = (v.metodo_pago || '').toLowerCase();
      return ticket.includes(q) || idRaw.includes(q) || cliente.includes(q) || metodo.includes(q);
    });
  }, [ventasSesion, busquedaVentas]);

  // Paginación uniforme para Ventas de la sesión de caja
  const paginationVentas = usePagination({
    items: ventasFiltradas,
    storageKey: 'caja_ventas_sesion_pag',
    initialPageSize: 10,
  });

  // Manejador de apertura de caja
  const handleAbrirCaja = async (e) => {
    e.preventDefault();
    setErrorAbrir('');
    if (Number(montoApertura) < 0 || montoApertura === '') {
      setErrorAbrir('El monto inicial debe ser un número válido mayor o igual a 0.');
      return;
    }

    setAbriendo(true);
    try {
      await cajaService.abrirCaja(montoApertura);
      setMensajeExito('Caja abierta exitosamente.');
      setModalAbrirAbierto(false);
      await cargarDatosCaja();
      setTimeout(() => setMensajeExito(''), 4000);
    } catch (err) {
      setErrorAbrir(err.message || 'No se pudo abrir la caja');
    } finally {
      setAbriendo(false);
    }
  };

  // Manejador de movimiento (ingreso / retiro)
  const handleRegistrarMovimiento = async (e) => {
    e.preventDefault();
    setErrorMov('');
    if (!montoMov || Number(montoMov) <= 0) {
      setErrorMov('El monto debe ser mayor a cero.');
      return;
    }
    if (!motivoMov.trim()) {
      setErrorMov('Debes indicar el motivo del movimiento.');
      return;
    }

    setGuardandoMov(true);
    try {
      await cajaService.registrarMovimiento(modalMovimiento, montoMov, motivoMov);
      setMensajeExito(`Movimiento de ${modalMovimiento.toLowerCase()} registrado correctamente.`);
      setModalMovimiento(null);
      setMontoMov('');
      setMotivoMov('');
      await cargarDatosCaja();
      setTimeout(() => setMensajeExito(''), 4000);
    } catch (err) {
      setErrorMov(err.message || 'Error al registrar el movimiento');
    } finally {
      setGuardandoMov(false);
    }
  };

  // Manejador de cierre y cuadre de caja
  const handleCerrarCajaConfirmado = async (e) => {
    e.preventDefault();
    setErrorCierre('');
    if (efectivoContadoInput === '' || Number(efectivoContadoInput) < 0) {
      setErrorCierre('Debes ingresar el efectivo físico contado en caja.');
      return;
    }

    setCerrando(true);
    try {
      await cajaService.cerrarCaja(efectivoContadoInput, obsCierre);
      setMensajeExito('Caja cerrada y arqueada exitosamente.');
      setModalConfirmarCierre(false);
      setEfectivoContadoInput('');
      setObsCierre('');
      await cargarDatosCaja();
      setTimeout(() => setMensajeExito(''), 4000);
    } catch (err) {
      setErrorCierre(err.message || 'Error al cerrar la caja');
    } finally {
      setCerrando(false);
    }
  };

  // Manejador de exportación a Excel
  const handleExportarExcel = async () => {
    if (!caja) {
      setError('No hay sesión de caja activa para exportar.');
      return;
    }
    setExportandoExcel(true);
    try {
      await exportarCajaExcel({
        sesion: caja,
        ventas: todasVentas.filter((v) => String(v.sesion_caja_id) === String(caja.id)),
        movimientos,
        usuario: user?.nombre || 'Laura Marcelo',
      });
      setMensajeExito('Reporte Excel de caja generado exitosamente.');
      setTimeout(() => setMensajeExito(''), 4000);
    } catch (err) {
      setError(err.message || 'Error al generar el archivo Excel');
    } finally {
      setExportandoExcel(false);
    }
  };

  // Exportar sesión histórica a Excel
  const handleExportarSesionHistorica = async (sesionHist) => {
    try {
      setExportandoExcel(true);
      const [movsHist, ventasHist] = await Promise.all([
        cajaService.listarMovimientos(sesionHist.id),
        todasVentas.filter((v) => String(v.sesion_caja_id) === String(sesionHist.id)),
      ]);

      await exportarCajaExcel({
        sesion: sesionHist,
        ventas: ventasHist,
        movimientos: movsHist,
        usuario: user?.nombre || 'Laura Marcelo',
      });
      setMensajeExito(`Reporte Excel de la sesión #${sesionHist.id} generado exitosamente.`);
      setTimeout(() => setMensajeExito(''), 4000);
    } catch (err) {
      setError(err.message || 'Error al exportar sesión histórica');
    } finally {
      setExportandoExcel(false);
    }
  };

  // Gráfico Donut SVG proporcional
  const donutData = useMemo(() => {
    const total = desgloseMetodos.totalCobrado;
    const efVal = desgloseMetodos.efectivo.monto;
    const yaVal = desgloseMetodos.yape.monto;
    const plVal = desgloseMetodos.plin.monto;

    const r = 38;
    const circumference = 2 * Math.PI * r; // ~238.76

    if (total <= 0) {
      return {
        hasData: false,
        circumference,
        segments: [],
      };
    }

    const sEf = (efVal / total) * circumference;
    const sYa = (yaVal / total) * circumference;
    const sPl = (plVal / total) * circumference;

    return {
      hasData: true,
      circumference,
      segments: [
        {
          color: '#8B5CF6', // Efectivo: morado
          dasharray: `${sEf} ${circumference}`,
          dashoffset: 0,
        },
        {
          color: '#3B82F6', // Yape: azul / índigo
          dasharray: `${sYa} ${circumference}`,
          dashoffset: -sEf,
        },
        {
          color: '#10B981', // Plin: verde / esmeralda
          dasharray: `${sPl} ${circumference}`,
          dashoffset: -(sEf + sYa),
        },
      ],
    };
  }, [desgloseMetodos]);

  return (
    <div className="space-y-6 pb-12 text-slate-700 dark:text-text-primary">
      {/* 1. ENCABEZADO */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-400">
            GESTIÓN DE CAJA
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-text-primary mt-0.5">
            Mi caja
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-text-secondary">
            Control de ventas, efectivo y cierre de turno.
          </p>
        </div>

        {/* BOTONES SUPERIORES */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Actualizar */}
          <button
            type="button"
            onClick={cargarDatosCaja}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-border bg-surface px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background shadow-xs transition"
          >
            <RefreshCw size={14} className={cargando ? 'animate-spin' : ''} />
            <span>Actualizar</span>
          </button>

          {/* Descargar Excel */}
          <button
            type="button"
            onClick={handleExportarExcel}
            disabled={!caja || exportandoExcel}
            className="flex items-center gap-1.5 rounded-xl border border-violet-200 dark:border-violet-900/60 bg-violet-50/50 dark:bg-violet-950/30 px-3.5 py-2 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-100/70 dark:hover:bg-violet-900/40 shadow-xs transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <FileSpreadsheet size={15} className="text-violet-600 dark:text-violet-400" />
            <span>{exportandoExcel ? 'Generando...' : 'Descargar Excel'}</span>
          </button>

          {/* Ver movimientos */}
          <button
            type="button"
            onClick={() => setModalMovimientosAbierto(true)}
            disabled={!caja}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-border bg-surface px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-text-primary hover:bg-slate-50 dark:hover:bg-background shadow-xs transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <History size={15} className="text-slate-500" />
            <span>Ver movimientos</span>
          </button>

          {/* Botón de Apertura de caja cuando NO hay caja abierta */}
          {!caja && !cargando && (
            <button
              type="button"
              onClick={() => {
                setErrorAbrir('');
                setModalAbrirAbierto(true);
              }}
              className="flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-violet-800 transition"
            >
              <Unlock size={15} />
              <span>+ Apertura de caja</span>
            </button>
          )}
        </div>
      </div>

      {/* MENSAJES DE ESTADO */}
      {mensajeExito && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3.5 text-xs text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300 shadow-xs animate-in fade-in duration-200">
          <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
          <span className="font-medium">{mensajeExito}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 shadow-xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={cargarDatosCaja}
            className="font-semibold underline hover:no-underline text-xs"
          >
            Reintentar
          </button>
        </div>
      )}

      {cargando ? (
        <div className="flex flex-col items-center justify-center p-16 text-slate-400">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-violet-600 border-t-transparent" />
          <p className="mt-3 text-xs">Consultando estado de caja y operaciones...</p>
        </div>
      ) : !caja ? (
        /* PANTALLA CUANDO NO HAY CAJA ABIERTA */
        <div className="rounded-3xl border border-slate-200 dark:border-border bg-surface p-10 text-center shadow-xs max-w-xl mx-auto my-6">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-400">
            <LockKeyhole size={28} />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-text-primary">
            No tienes una sesión de caja abierta
          </h2>
          <p className="mt-2 text-xs text-slate-500 dark:text-text-secondary leading-relaxed">
            Para registrar cobros en el Punto de Venta o controlar ingresos y retiros de efectivo,
            debes iniciar una sesión de caja indicando el fondo inicial de sencillo.
          </p>
          <button
            type="button"
            onClick={() => {
              setErrorAbrir('');
              setModalAbrirAbierto(true);
            }}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-violet-700 px-6 py-2.5 text-xs font-semibold text-white shadow-md hover:bg-violet-800 transition"
          >
            <Unlock size={16} />
            <span>+ Apertura de caja</span>
          </button>

          {/* HISTORIAL DE SESIONES ANTERIORES SI EXISTEN */}
          {sesionesHistoricas.length > 0 && (
            <div className="mt-10 border-t border-slate-100 dark:border-border pt-6 text-left">
              <h3 className="text-xs font-bold text-slate-700 dark:text-text-primary uppercase tracking-wider mb-3">
                Historial de sesiones anteriores
              </h3>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {sesionesHistoricas.slice(0, 5).map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-border bg-slate-50/70 dark:bg-background/40 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-800 dark:text-text-primary">
                        Sesión #{s.id} · {s.cajero || 'Cajero'}
                      </span>
                      <p className="text-[11px] text-slate-400">
                        {s.fecha_apertura ? new Date(s.fecha_apertura).toLocaleString('es-PE') : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleExportarSesionHistorica(s)}
                      className="flex items-center gap-1 text-[11px] font-semibold text-violet-700 dark:text-violet-400 hover:underline"
                    >
                      <FileSpreadsheet size={13} />
                      <span>Descargar Excel</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ========================================================= */
        /* PANTALLA PRINCIPAL CON SESIÓN DE CAJA ABIERTA */
        /* ========================================================= */
        <div className="space-y-5">
          {/* 2. TARJETA DESTACADA: INFORMACIÓN DE LA SESIÓN ACTUAL */}
          <div className="rounded-2xl border border-slate-200 dark:border-border bg-surface p-5 shadow-xs">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-purple-100 text-purple-700 dark:bg-purple-950/70 dark:text-purple-300">
                  <Wallet size={24} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-purple-700 dark:text-purple-300">
                      Caja #{caja.id}
                    </span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs font-medium text-slate-500 dark:text-text-secondary">
                      Sesión actual
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-text-primary">
                    Turno de {caja.cajero || user?.nombre || 'Laura Marcelo'}
                  </h2>
                  <p className="text-[11px] text-slate-400 dark:text-text-secondary flex items-center gap-1 mt-0.5">
                    <Clock size={12} />
                    <span>
                      Apertura:{' '}
                      {caja.fecha_apertura
                        ? new Date(caja.fecha_apertura).toLocaleTimeString('es-PE', {
                            hour: '2-digit',
                            minute: '2-digit',
                          }) +
                          ' (' +
                          new Date(caja.fecha_apertura).toLocaleDateString('es-PE') +
                          ')'
                        : 'No registrada'}
                    </span>
                  </p>
                </div>
              </div>

              {/* ESTADO OPERATIVO Y ACCIONES RÁPIDAS DE INGRESO / RETIRO */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Badge Operativo */}
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Operativo
                </span>

                {/* Botón Ingreso de efectivo */}
                <button
                  type="button"
                  onClick={() => {
                    setErrorMov('');
                    setMontoMov('');
                    setMotivoMov('');
                    setModalMovimiento('INGRESO');
                  }}
                  className="flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/40 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 transition shadow-xs"
                >
                  <ArrowDownLeft size={14} className="text-emerald-600 dark:text-emerald-400" />
                  <span>+ Ingreso</span>
                </button>

                {/* Botón Retiro de efectivo */}
                <button
                  type="button"
                  onClick={() => {
                    setErrorMov('');
                    setMontoMov('');
                    setMotivoMov('');
                    setModalMovimiento('RETIRO');
                  }}
                  className="flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/60 dark:bg-rose-950/40 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 transition shadow-xs"
                >
                  <ArrowUpRight size={14} className="text-rose-600 dark:text-rose-400" />
                  <span>- Retiro</span>
                </button>
              </div>
            </div>
          </div>

          {/* 3. CUATRO TARJETAS DE INDICADORES PRINCIPALES */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Fondo de apertura */}
            <div className="rounded-2xl border border-slate-200 dark:border-border bg-surface p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-text-secondary">
                  Fondo de apertura
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-300">
                  <Wallet size={18} />
                </div>
              </div>
              <p className="mt-2 text-xl font-bold font-mono text-slate-900 dark:text-text-primary">
                {moneda(fondoInicial)}
              </p>
              <span className="text-[11px] text-slate-400 dark:text-text-secondary">
                Monto base de sencillo
              </span>
            </div>

            {/* Ventas del turno */}
            <div className="rounded-2xl border border-slate-200 dark:border-border bg-surface p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-text-secondary">
                  Ventas del turno
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-300">
                  <TrendingUp size={18} />
                </div>
              </div>
              <p className="mt-2 text-xl font-bold font-mono text-slate-900 dark:text-text-primary">
                {moneda(totalVentas)}
              </p>
              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                {cantidadVentas} {cantidadVentas === 1 ? 'venta registrada' : 'ventas registradas'}
              </span>
            </div>

            {/* Total de operaciones */}
            <div className="rounded-2xl border border-slate-200 dark:border-border bg-surface p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-text-secondary">
                  Total de operaciones
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
                  <FileText size={18} />
                </div>
              </div>
              <p className="mt-2 text-xl font-bold font-mono text-slate-900 dark:text-text-primary">
                {cantidadVentas}
              </p>
              <span className="text-[11px] text-slate-400 dark:text-text-secondary">
                Comprobantes emitidos
              </span>
            </div>

            {/* Efectivo en caja (esperado) */}
            <div className="rounded-2xl border border-slate-200 dark:border-border bg-surface p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-text-secondary">
                  Efectivo en caja (esperado)
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                  <Coins size={18} />
                </div>
              </div>
              <p className="mt-2 text-xl font-bold font-mono text-slate-900 dark:text-text-primary">
                {moneda(efectivoEsperado)}
              </p>
              <span className="text-[11px] text-slate-400 dark:text-text-secondary">
                Fondo + Ventas EFECTIVO ± Movs
              </span>
            </div>
          </div>

          {/* 4. SECCIÓN MEDIA: VENTAS POR MÉTODO DE PAGO Y CIERRE DE CAJA */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* PANEL IZQUIERDO: VENTAS POR MÉTODO DE PAGO (DONA) */}
            <div className="rounded-2xl border border-slate-200 dark:border-border bg-surface p-5 shadow-xs lg:col-span-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 mb-1">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400">
                    <BarChart2 size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 dark:text-text-primary">
                      Ventas por método de pago
                    </h3>
                    <p className="text-[11px] text-slate-400 dark:text-text-secondary">
                      Resumen de cobros del turno actual.
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 sm:grid-cols-12 items-center gap-6">
                  {/* Lista de métodos admitidos: Efectivo, Yape, Plin */}
                  <div className="sm:col-span-7 space-y-3.5">
                    {/* Efectivo */}
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-purple-600 shrink-0" />
                        <span className="font-semibold text-slate-700 dark:text-text-primary">
                          Efectivo
                        </span>
                      </div>
                      <span className="text-slate-400 font-mono text-[11px]">
                        {desgloseMetodos.efectivo.pct}%
                      </span>
                      <span className="font-mono font-bold text-slate-800 dark:text-text-primary">
                        {moneda(desgloseMetodos.efectivo.monto)}
                      </span>
                    </div>

                    {/* Yape */}
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-blue-500 shrink-0" />
                        <span className="font-semibold text-slate-700 dark:text-text-primary">
                          Yape
                        </span>
                      </div>
                      <span className="text-slate-400 font-mono text-[11px]">
                        {desgloseMetodos.yape.pct}%
                      </span>
                      <span className="font-mono font-bold text-slate-800 dark:text-text-primary">
                        {moneda(desgloseMetodos.yape.monto)}
                      </span>
                    </div>

                    {/* Plin */}
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0" />
                        <span className="font-semibold text-slate-700 dark:text-text-primary">
                          Plin
                        </span>
                      </div>
                      <span className="text-slate-400 font-mono text-[11px]">
                        {desgloseMetodos.plin.pct}%
                      </span>
                      <span className="font-mono font-bold text-slate-800 dark:text-text-primary">
                        {moneda(desgloseMetodos.plin.monto)}
                      </span>
                    </div>
                  </div>

                  {/* Gráfico circular / dona SVG con centro total vendido */}
                  <div className="sm:col-span-5 flex justify-center items-center">
                    <div className="relative flex items-center justify-center">
                      <svg width="150" height="150" viewBox="0 0 100 100" className="transform -rotate-90">
                        {/* Círculo base de fondo */}
                        <circle
                          cx="50"
                          cy="50"
                          r="38"
                          fill="transparent"
                          stroke="currentColor"
                          strokeWidth="13"
                          className="text-slate-100 dark:text-slate-800/80"
                        />

                        {/* Segmentos proporcionales */}
                        {donutData.hasData &&
                          donutData.segments.map((seg, idx) => (
                            <circle
                              key={idx}
                              cx="50"
                              cy="50"
                              r="38"
                              fill="transparent"
                              stroke={seg.color}
                              strokeWidth="13"
                              strokeDasharray={seg.dasharray}
                              strokeDashoffset={seg.dashoffset}
                              className="transition-all duration-500"
                            />
                          ))}
                      </svg>

                      {/* Texto en el centro de la dona */}
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                        <span className="text-xs font-mono font-extrabold text-slate-900 dark:text-text-primary leading-tight">
                          {moneda(totalVentas)}
                        </span>
                        <span className="text-[9px] text-slate-400 dark:text-text-secondary mt-0.5">
                          Total vendido
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-border text-[11px] text-slate-400 dark:text-text-secondary flex items-center justify-between">
                <span>* Solo el efectivo físico suma al arqueo de gaveta.</span>
                <span className="font-semibold text-slate-600 dark:text-text-secondary">
                  Cobros digitales: {moneda(desgloseMetodos.yape.monto + desgloseMetodos.plin.monto)}
                </span>
              </div>
            </div>

            {/* PANEL DERECHO: CIERRE Y ARQUEO DE CAJA */}
            <div className="rounded-2xl border border-slate-200 dark:border-border bg-surface p-5 shadow-xs lg:col-span-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 mb-1">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400">
                    <LockKeyhole size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 dark:text-text-primary">
                      Cierre de caja
                    </h3>
                    <p className="text-[11px] text-slate-400 dark:text-text-secondary">
                      Finaliza el turno, realiza el arqueo y cuadra el efectivo.
                    </p>
                  </div>
                </div>

                <div className="mt-5 space-y-3.5">
                  {/* Fila: Efectivo esperado */}
                  <div className="flex items-center justify-between py-1 text-xs">
                    <span className="text-slate-500 dark:text-text-secondary font-medium">
                      Efectivo esperado
                    </span>
                    <span className="font-mono font-bold text-slate-900 dark:text-text-primary text-sm">
                      {moneda(efectivoEsperado)}
                    </span>
                  </div>

                  {/* Fila: Efectivo contado (Input interactivo) */}
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <label
                      htmlFor="efectivoContadoRapido"
                      className="text-slate-700 dark:text-text-primary font-semibold shrink-0 flex items-center gap-1.5"
                    >
                      <Banknote size={15} className="text-purple-600" />
                      <span>Efectivo contado</span>
                    </label>
                    <div className="relative w-36">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-slate-400">
                        S/
                      </span>
                      <input
                        id="efectivoContadoRapido"
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={efectivoContadoInput}
                        onChange={(e) => setEfectivoContadoInput(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-border bg-slate-50 dark:bg-background/60 pl-8 pr-2.5 py-1.5 text-right font-mono text-sm font-bold text-slate-900 dark:text-text-primary outline-none focus:border-violet-600 focus:bg-white dark:focus:bg-background transition"
                      />
                    </div>
                  </div>

                  {/* Fila: Diferencia calculada */}
                  <div className="flex items-center justify-between py-1 text-xs border-t border-slate-100 dark:border-border pt-3">
                    <div className="flex items-center gap-1.5 text-slate-700 dark:text-text-primary font-medium">
                      <Scale size={15} className="text-slate-400" />
                      <span>Diferencia</span>
                    </div>
                    <div className="text-right">
                      <span
                        className={`font-mono text-sm font-bold ${
                          efectivoContadoInput === '' || Number(efectivoContadoInput) === 0
                            ? 'text-slate-400'
                            : Math.abs(diferenciaCalculada) < 0.01
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : diferenciaCalculada > 0
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {diferenciaCalculada > 0 ? '+' : ''}
                        {moneda(diferenciaCalculada)}
                      </span>
                      {efectivoContadoInput !== '' && (
                        <p className="text-[10px] mt-0.5">
                          {Math.abs(diferenciaCalculada) < 0.01 ? (
                            <span className="text-emerald-600 font-semibold">Caja cuadrada</span>
                          ) : diferenciaCalculada > 0 ? (
                            <span className="text-blue-600 font-semibold">Sobrante</span>
                          ) : (
                            <span className="text-rose-600 font-semibold">Faltante</span>
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Botón principal Cerrar y cuadrar caja */}
              <div className="mt-5 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setErrorCierre('');
                    setModalConfirmarCierre(true);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white py-2.5 px-4 text-xs font-semibold shadow-sm transition active:scale-[0.99]"
                >
                  <LockKeyhole size={15} />
                  <span>Cerrar y cuadrar caja</span>
                </button>
              </div>
            </div>
          </div>

          {/* 5. TABLA DE VENTAS DE LA SESIÓN ACTUAL */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-border bg-surface shadow-xs">
            {/* Header de la tabla con barra de búsqueda */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 dark:border-border px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400">
                  <Receipt size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800 dark:text-text-primary">
                    Ventas de la sesión actual
                  </h3>
                  <p className="text-[11px] text-slate-400 dark:text-text-secondary">
                    Historial de cobros realizados durante este turno.
                  </p>
                </div>
              </div>

              {/* Barra de búsqueda */}
              <div className="relative w-full sm:w-72">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  placeholder="Buscar comprobante o cliente..."
                  value={busquedaVentas}
                  onChange={(e) => setBusquedaVentas(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-border bg-slate-50/70 dark:bg-background/60 pl-9 pr-3 py-1.5 text-xs text-slate-800 dark:text-text-primary placeholder:text-slate-400 outline-none focus:border-violet-600 focus:bg-white dark:focus:bg-background transition"
                />
                {busquedaVentas && (
                  <button
                    type="button"
                    onClick={() => setBusquedaVentas('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>

            {/* Contenido de la tabla */}
            {paginationVentas.paginatedItems.length === 0 ? (
              <div className="py-14 text-center text-slate-400 dark:text-text-secondary">
                <Receipt size={36} className="mx-auto mb-2 opacity-30 text-slate-400" />
                <p className="text-sm font-medium">
                  {busquedaVentas
                    ? 'No se encontraron ventas con el criterio de búsqueda'
                    : 'Aún no se han registrado ventas en este turno'}
                </p>
                <p className="text-xs mt-1 text-slate-400">
                  {busquedaVentas
                    ? 'Intenta con otro número de ticket o nombre de cliente.'
                    : 'Los cobros realizados en Punto de Venta se mostrarán aquí en tiempo real.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 dark:border-border bg-slate-50/80 dark:bg-background/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-text-secondary">
                    <tr>
                      <th className="px-5 py-3">Comprobante</th>
                      <th className="px-5 py-3">Hora</th>
                      <th className="px-5 py-3">Cliente</th>
                      <th className="px-5 py-3">Método de pago</th>
                      <th className="px-5 py-3 text-right">Total</th>
                      <th className="px-5 py-3 text-center">Estado</th>
                      <th className="px-5 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-border">
                    {paginationVentas.paginatedItems.map((v) => {
                      const fechaObj = v.fecha_venta ? new Date(v.fecha_venta) : new Date();
                      const horaTexto = fechaObj.toLocaleTimeString('es-PE', {
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      const metodoPrincipal =
                        Array.isArray(v.pagos) && v.pagos.length > 0
                          ? v.pagos[0].metodo_pago
                          : v.metodo_pago || 'EFECTIVO';

                      return (
                        <tr
                          key={v.id}
                          className="transition hover:bg-slate-50/70 dark:hover:bg-background/40"
                        >
                          {/* Comprobante */}
                          <td className="px-5 py-3.5 font-mono font-bold text-slate-900 dark:text-text-primary">
                            #{String(v.id).padStart(5, '0')}
                          </td>

                          {/* Hora */}
                          <td className="px-5 py-3.5 font-mono text-[11px] text-slate-500 dark:text-text-secondary">
                            {horaTexto}
                          </td>

                          {/* Cliente */}
                          <td className="px-5 py-3.5 text-slate-700 dark:text-text-primary">
                            {v.cliente || 'Cliente general'}
                          </td>

                          {/* Método de pago */}
                          <td className="px-5 py-3.5">
                            {metodoPrincipal === 'EFECTIVO' ? (
                              <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                <Banknote size={12} className="text-slate-500" />
                                <span>Efectivo</span>
                              </span>
                            ) : metodoPrincipal === 'YAPE' ? (
                              <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold bg-purple-100 text-purple-700 dark:bg-purple-950/80 dark:text-purple-300">
                                <span className="flex h-3.5 w-3.5 items-center justify-center rounded bg-purple-600 text-[9px] text-white font-bold">
                                  Y
                                </span>
                                <span>Yape</span>
                              </span>
                            ) : metodoPrincipal === 'PLIN' ? (
                              <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold bg-cyan-100 text-cyan-800 dark:bg-cyan-950/80 dark:text-cyan-300">
                                <span className="flex h-3.5 w-3.5 items-center justify-center rounded bg-cyan-600 text-[9px] text-white font-bold">
                                  P
                                </span>
                                <span>Plin</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                {metodoPrincipal}
                              </span>
                            )}
                          </td>

                          {/* Total */}
                          <td className="px-5 py-3.5 text-right font-mono font-bold text-slate-900 dark:text-text-primary">
                            {moneda(v.total)}
                          </td>

                          {/* Estado */}
                          <td className="px-5 py-3.5 text-center">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                v.estado === 'REGISTRADA'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300'
                                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300'
                              }`}
                            >
                              {v.estado === 'REGISTRADA' ? 'Registrada' : 'Anulada'}
                            </span>
                          </td>

                          {/* Acciones (3 puntos) */}
                          <td className="px-5 py-3.5 text-right relative">
                            <button
                              type="button"
                              onClick={() =>
                                setMenuAbiertoVentaId(menuAbiertoVentaId === v.id ? null : v.id)
                              }
                              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-background transition"
                              title="Más opciones"
                            >
                              <MoreVertical size={16} />
                            </button>

                            {/* Menú desplegable */}
                            {menuAbiertoVentaId === v.id && (
                              <div
                                ref={menuRef}
                                className="absolute right-5 top-10 z-30 w-44 rounded-xl border border-slate-200 dark:border-border bg-surface p-1 shadow-lg text-left text-xs animate-in fade-in-50 zoom-in-95"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTicketVentaSeleccionada(v);
                                    setModalTicketAbierto(true);
                                    setMenuAbiertoVentaId(null);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-slate-700 dark:text-text-primary hover:bg-slate-50 dark:hover:bg-background"
                                >
                                  <Eye size={14} className="text-violet-600" />
                                  <span>Ver comprobante</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTicketVentaSeleccionada(v);
                                    setModalTicketAbierto(true);
                                    setMenuAbiertoVentaId(null);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-slate-700 dark:text-text-primary hover:bg-slate-50 dark:hover:bg-background"
                                >
                                  <Printer size={14} className="text-slate-500" />
                                  <span>Reimprimir ticket</span>
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Paginación reutilizable */}
            <TablePagination
              page={paginationVentas.page}
              totalPages={paginationVentas.totalPages}
              totalItems={paginationVentas.totalItems}
              pageSize={paginationVentas.pageSize}
              onPageChange={paginationVentas.setPage}
              onPageSizeChange={paginationVentas.setPageSize}
              startIndex={paginationVentas.startIndex}
              endIndex={paginationVentas.endIndex}
              itemName="ventas"
            />
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 1: APERTURA DE CAJA */}
      {/* ========================================================= */}
      {modalAbrirAbierto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/60 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !abriendo) setModalAbrirAbierto(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-border bg-surface p-6 shadow-2xl animate-in zoom-in-95"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-border pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-400">
                  <Unlock size={17} />
                </div>
                <h3 className="text-base font-bold text-slate-800 dark:text-text-primary">
                  Apertura de caja
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalAbrirAbierto(false)}
                disabled={abriendo}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-background"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAbrirCaja} className="mt-4 space-y-4">
              {errorAbrir && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                  {errorAbrir}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-text-primary">
                  Fondo inicial de efectivo (S/) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={montoApertura}
                  onChange={(e) => setMontoApertura(e.target.value)}
                  placeholder="100.00"
                  className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-sm text-slate-800 dark:text-text-primary font-bold outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-100 dark:focus:ring-violet-950 font-mono"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Monto base con el que inicia el turno para dar vuelto en gaveta.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={abriendo}
                  onClick={() => setModalAbrirAbierto(false)}
                  className="rounded-xl border border-slate-200 dark:border-border px-4 py-2 text-xs font-medium text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={abriendo}
                  className="flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-violet-800 disabled:opacity-50"
                >
                  {abriendo ? 'Abriendo caja...' : 'Confirmar apertura'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 2: INGRESO O RETIRO DE EFECTIVO */}
      {/* ========================================================= */}
      {modalMovimiento && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/60 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !guardandoMov) setModalMovimiento(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-border bg-surface p-6 shadow-2xl animate-in zoom-in-95"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-border pb-3">
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                    modalMovimiento === 'INGRESO'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {modalMovimiento === 'INGRESO' ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
                </div>
                <h3 className="text-base font-bold text-slate-800 dark:text-text-primary">
                  Registrar {modalMovimiento.toLowerCase()} de efectivo
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalMovimiento(null)}
                disabled={guardandoMov}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-background"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleRegistrarMovimiento} className="mt-4 space-y-4">
              {errorMov && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                  {errorMov}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-text-primary">
                  Monto en efectivo (S/) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={montoMov}
                  onChange={(e) => setMontoMov(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-sm text-slate-800 dark:text-text-primary font-bold outline-none focus:border-violet-600 font-mono"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-text-primary">
                  Motivo o justificación *
                </label>
                <input
                  type="text"
                  required
                  maxLength={255}
                  value={motivoMov}
                  onChange={(e) => setMotivoMov(e.target.value)}
                  placeholder={
                    modalMovimiento === 'INGRESO'
                      ? 'Ej. Sencillo adicional para vuelto'
                      : 'Ej. Pago a proveedor de verduras, retiro de seguridad'
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs text-slate-800 dark:text-text-primary outline-none focus:border-violet-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={guardandoMov}
                  onClick={() => setModalMovimiento(null)}
                  className="rounded-xl border border-slate-200 dark:border-border px-4 py-2 text-xs font-medium text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoMov}
                  className="flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-violet-800 disabled:opacity-50"
                >
                  {guardandoMov ? 'Registrando...' : 'Confirmar movimiento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 3: CONFIRMAR CIERRE Y CUADRE DE CAJA */}
      {/* ========================================================= */}
      {modalConfirmarCierre && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/60 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !cerrando) setModalConfirmarCierre(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-border bg-surface p-6 shadow-2xl animate-in zoom-in-95"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-border pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-400">
                  <LockKeyhole size={17} />
                </div>
                <h3 className="text-base font-bold text-slate-800 dark:text-text-primary">
                  Cerrar y cuadrar caja #{caja?.id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalConfirmarCierre(false)}
                disabled={cerrando}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-background"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCerrarCajaConfirmado} className="mt-4 space-y-4">
              {errorCierre && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                  {errorCierre}
                </div>
              )}

              {/* Resumen de arqueo */}
              <div className="rounded-xl border border-slate-100 dark:border-border bg-slate-50/70 dark:bg-background/40 p-3.5 space-y-2 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Fondo inicial:</span>
                  <span className="font-mono">{moneda(fondoInicial)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Ventas en efectivo:</span>
                  <span className="font-mono">{moneda(desgloseMetodos.efectivo.monto)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Ingresos adicionales:</span>
                  <span className="font-mono text-emerald-600">+{moneda(totalIngresos)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Retiros de efectivo:</span>
                  <span className="font-mono text-rose-600">-{moneda(totalRetiros)}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-800 dark:text-text-primary border-t border-slate-200 dark:border-border pt-1.5">
                  <span>Efectivo esperado:</span>
                  <span className="font-mono text-sm">{moneda(efectivoEsperado)}</span>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-text-primary">
                  Efectivo físico contado en gaveta (S/) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={efectivoContadoInput}
                  onChange={(e) => setEfectivoContadoInput(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-base text-slate-900 dark:text-text-primary font-bold outline-none focus:border-violet-600 font-mono"
                />
                {efectivoContadoInput !== '' && (
                  <p className="mt-1 text-xs">
                    Diferencia:{' '}
                    <span
                      className={`font-mono font-bold ${
                        Math.abs(diferenciaCalculada) < 0.01
                          ? 'text-emerald-600'
                          : diferenciaCalculada > 0
                          ? 'text-blue-600'
                          : 'text-rose-600'
                      }`}
                    >
                      {diferenciaCalculada > 0 ? '+' : ''}
                      {moneda(diferenciaCalculada)} (
                      {Math.abs(diferenciaCalculada) < 0.01
                        ? 'Cuadrado'
                        : diferenciaCalculada > 0
                        ? 'Sobrante'
                        : 'Faltante'}
                      )
                    </span>
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-text-primary">
                  Observaciones de cierre (opcional)
                </label>
                <textarea
                  rows={2}
                  value={obsCierre}
                  onChange={(e) => setObsCierre(e.target.value)}
                  placeholder="Detalles sobre el arqueo o justificación de descuadre..."
                  className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs text-slate-800 dark:text-text-primary outline-none focus:border-violet-600 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={cerrando}
                  onClick={() => setModalConfirmarCierre(false)}
                  className="rounded-xl border border-slate-200 dark:border-border px-4 py-2 text-xs font-medium text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={cerrando}
                  className="flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-violet-800 disabled:opacity-50"
                >
                  {cerrando ? 'Cerrando caja...' : 'Confirmar cierre y arqueo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 4: VER MOVIMIENTOS DE CAJA */}
      {/* ========================================================= */}
      {modalMovimientosAbierto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/60 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalMovimientosAbierto(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-border bg-surface p-6 shadow-2xl animate-in zoom-in-95"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-border pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                  <History size={17} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800 dark:text-text-primary">
                    Movimientos de efectivo en caja
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Sesión #{caja?.id} · {caja?.cajero || user?.nombre || 'Laura Marcelo'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalMovimientosAbierto(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-background"
              >
                <X size={18} />
              </button>
            </div>

            {/* Resumen de ingresos y retiros */}
            <div className="mt-4 grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl border border-slate-100 dark:border-border bg-slate-50/70 dark:bg-background/40">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Fondo inicial</span>
                <p className="text-sm font-mono font-bold text-slate-800 dark:text-text-primary">
                  {moneda(fondoInicial)}
                </p>
              </div>
              <div className="p-3 rounded-xl border border-emerald-100 dark:border-emerald-950 bg-emerald-50/50 dark:bg-emerald-950/20">
                <span className="text-[10px] text-emerald-600 uppercase font-semibold">Total ingresos</span>
                <p className="text-sm font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  +{moneda(totalIngresos)}
                </p>
              </div>
              <div className="p-3 rounded-xl border border-rose-100 dark:border-rose-950 bg-rose-50/50 dark:bg-rose-950/20">
                <span className="text-[10px] text-rose-600 uppercase font-semibold">Total retiros</span>
                <p className="text-sm font-mono font-bold text-rose-700 dark:text-rose-400">
                  -{moneda(totalRetiros)}
                </p>
              </div>
            </div>

            {/* Tabla de movimientos */}
            <div className="mt-4 max-h-72 overflow-y-auto rounded-xl border border-slate-100 dark:border-border">
              {movimientos.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No hay movimientos adicionales de efectivo registrados en este turno.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-background/80 text-[10px] uppercase font-semibold text-slate-500 border-b border-slate-100 dark:border-border sticky top-0">
                    <tr>
                      <th className="px-3.5 py-2.5">Fecha / Hora</th>
                      <th className="px-3.5 py-2.5">Tipo</th>
                      <th className="px-3.5 py-2.5">Motivo</th>
                      <th className="px-3.5 py-2.5 text-right">Monto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-border font-mono text-[11px]">
                    {movimientos.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/50 dark:hover:bg-background/40">
                        <td className="px-3.5 py-2.5 text-slate-500">
                          {m.creado_en || m.fecha ? new Date(m.creado_en || m.fecha).toLocaleTimeString('es-PE') : ''}
                        </td>
                        <td className="px-3.5 py-2.5 font-sans">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              m.tipo_movimiento === 'INGRESO'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                            }`}
                          >
                            {m.tipo_movimiento}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 font-sans text-slate-700 dark:text-text-primary">
                          {m.motivo}
                        </td>
                        <td
                          className={`px-3.5 py-2.5 text-right font-bold ${
                            m.tipo_movimiento === 'INGRESO' ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {m.tipo_movimiento === 'INGRESO' ? '+' : '-'}
                          {moneda(m.monto)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-border mt-4">
              <button
                type="button"
                onClick={() => setModalMovimientosAbierto(false)}
                className="rounded-xl border border-slate-200 dark:border-border px-4 py-2 text-xs font-medium text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 5: TICKET / COMPROBANTE DE VENTA */}
      {/* ========================================================= */}
      {modalTicketAbierto && ticketVentaSeleccionada && (
        <TicketVentaModal
          isOpen={modalTicketAbierto}
          onClose={() => {
            setModalTicketAbierto(false);
            setTicketVentaSeleccionada(null);
          }}
          venta={ticketVentaSeleccionada}
          esReimpresion={true}
        />
      )}
    </div>
  );
}
