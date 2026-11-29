import { useState, useEffect, useMemo } from 'react';
import {
  BarChart3,
  CalendarDays,
  Download,
  Printer,
  DollarSign,
  TrendingUp,
  Receipt,
  Banknote,
  Smartphone,
  AlertCircle,
  RefreshCw,
  ShoppingBag,
  Package,
  Boxes,
  Wallet,
  ReceiptText,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowDownRight,
  ShieldAlert,
} from 'lucide-react';
import { ventasService } from '../../../services/ventasService';
import { productosService } from '../../../services/productosService';
import { presentacionesService } from '../../../services/presentacionesService';
import { inventarioService } from '../../../services/inventarioService';
import { comprasService } from '../../../services/comprasService';
import { cajaService } from '../../../services/cajaService';
import { useAuth } from '../../../hooks/useAuth';
import { usePagination } from '../../../hooks/usePagination';
import TablePagination from '../../../components/shared/TablePagination';
import {
  exportarVentasExcel,
  exportarProductosExcel,
  exportarInventarioExcel,
  exportarComprasExcel,
  exportarHistorialCajasExcel,
} from '../../../utils/excelExport';

const moneda = (valor) =>
  `S/ ${Number(valor || 0).toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function formatearFechaHora(fechaStr) {
  if (!fechaStr) return '—';
  try {
    const d = new Date(fechaStr);
    return new Intl.DateTimeFormat('es-PE', {
      timeZone: 'America/Lima',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  } catch {
    return '—';
  }
}

function obtenerLimitesPeriodo(periodo, customInicio, customFin) {
  const ahora = new Date();
  const formatLimaDate = (d) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);

  const hoyLimaStr = formatLimaDate(ahora);

  if (periodo === 'HOY') {
    return { inicio: hoyLimaStr, fin: hoyLimaStr };
  }
  if (periodo === 'AYER') {
    const ayer = new Date(ahora.getTime() - 24 * 60 * 60 * 1000);
    const ayerLimaStr = formatLimaDate(ayer);
    return { inicio: ayerLimaStr, fin: ayerLimaStr };
  }
  if (periodo === '7DIAS') {
    const hace7 = new Date(ahora.getTime() - 7 * 24 * 60 * 60 * 1000);
    return { inicio: formatLimaDate(hace7), fin: hoyLimaStr };
  }
  if (periodo === 'MES') {
    const primerDiaMes = hoyLimaStr.slice(0, 7) + '-01';
    return { inicio: primerDiaMes, fin: hoyLimaStr };
  }
  if (periodo === 'CUSTOM') {
    return { inicio: customInicio || null, fin: customFin || null };
  }
  return { inicio: null, fin: null };
}

function filtrarPorFecha(itemFecha, limites) {
  if (!limites.inicio && !limites.fin) return true;
  if (!itemFecha) return false;
  try {
    const d = new Date(itemFecha);
    if (isNaN(d.getTime())) return false;
    const fechaLimaStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);

    if (limites.inicio && fechaLimaStr < limites.inicio) return false;
    if (limites.fin && fechaLimaStr > limites.fin) return false;
    return true;
  } catch {
    return false;
  }
}

export default function ReportesPage() {
  const { user } = useAuth();
  const usuarioNombre = user?.nombre || 'Laura Marcelo';

  // Pestaña activa: 'ventas' | 'productos' | 'inventario' | 'compras' | 'caja'
  const [tabActiva, setTabActiva] = useState('ventas');

  // Filtros de fecha / periodo
  const [filtroPeriodo, setFiltroPeriodo] = useState('MES'); // 'HOY', 'AYER', '7DIAS', 'MES', 'CUSTOM', 'TODO'
  const [customInicio, setCustomInicio] = useState('');
  const [customFin, setCustomFin] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtroNivelStock, setFiltroNivelStock] = useState('TODOS'); // 'TODOS', 'AGOTADOS', 'BAJO', 'NORMAL'

  // Estados de datos
  const [cargando, setCargando] = useState(true);
  const [exportando, setExportando] = useState(false);
  const [error, setError] = useState(null);

  const [ventas, setVentas] = useState([]);
  const [productos, setProductos] = useState([]);
  const [presentaciones, setPresentaciones] = useState([]);
  const [inventario, setInventario] = useState([]);
  const [compras, setCompras] = useState([]);
  const [sesionesCaja, setSesionesCaja] = useState([]);

  // Carga integral de datos
  const cargarDatos = async () => {
    setCargando(true);
    setError(null);
    try {
      const [vRes, pRes, prRes, invRes, cRes, scRes] = await Promise.allSettled([
        ventasService.listar(),
        productosService.listar(),
        presentacionesService.listar(),
        inventarioService.consultarStock(),
        comprasService.listar(),
        cajaService.listarSesiones(),
      ]);

      if (vRes.status === 'fulfilled') setVentas(vRes.value || []);
      if (pRes.status === 'fulfilled') setProductos(pRes.value || []);
      if (prRes.status === 'fulfilled') setPresentaciones(prRes.value || []);
      if (invRes.status === 'fulfilled') setInventario(invRes.value || []);
      if (cRes.status === 'fulfilled') setCompras(cRes.value || []);
      if (scRes.status === 'fulfilled') setSesionesCaja(scRes.value || []);

      if (vRes.status === 'rejected' && pRes.status === 'rejected') {
        throw new Error('No se pudo conectar con el servidor para cargar reportes');
      }
    } catch (err) {
      setError(err.message || 'Error al cargar datos del reporte');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const limitesFecha = useMemo(
    () => obtenerLimitesPeriodo(filtroPeriodo, customInicio, customFin),
    [filtroPeriodo, customInicio, customFin]
  );

  // 1. FILTRADO DE VENTAS
  const ventasFiltradas = useMemo(() => {
    return ventas.filter((v) => {
      if (!filtrarPorFecha(v.fecha_venta || v.creado_en, limitesFecha)) return false;
      if (busqueda.trim()) {
        const q = busqueda.toLowerCase().trim();
        const coincideId = String(v.id).includes(q);
        const coincideUsuario = (v.usuario || '').toLowerCase().includes(q);
        const coincideCliente = (v.cliente || '').toLowerCase().includes(q);
        const coincideObs = (v.observaciones || '').toLowerCase().includes(q);
        if (!coincideId && !coincideUsuario && !coincideCliente && !coincideObs) return false;
      }
      return true;
    });
  }, [ventas, limitesFecha, busqueda]);

  // Cálculos de Ventas (excluyendo estrictamente ANULADAS)
  const metricasVentas = useMemo(() => {
    const validas = ventasFiltradas.filter((v) => v.estado === 'REGISTRADA');
    const anuladas = ventasFiltradas.filter((v) => v.estado === 'ANULADA');

    const totalVendido = validas.reduce((acc, v) => acc + Number(v.total || 0), 0);
    const totalDescuentos = validas.reduce((acc, v) => acc + Number(v.descuento || 0), 0);
    const cantValidas = validas.length;
    const ticketPromedio = cantValidas > 0 ? totalVendido / cantValidas : 0;
    const montoAnulado = anuladas.reduce((acc, v) => acc + Number(v.total || 0), 0);

    return {
      validas,
      anuladas,
      totalVendido,
      totalDescuentos,
      cantValidas,
      ticketPromedio,
      montoAnulado,
      cantAnuladas: anuladas.length,
    };
  }, [ventasFiltradas]);

  // 2. FILTRADO DE PRODUCTOS / PRESENTACIONES
  const presentacionesFiltradas = useMemo(() => {
    const prodMap = new Map();
    productos.forEach((p) => prodMap.set(String(p.id), p));

    return presentaciones.filter((pr) => {
      const prod = prodMap.get(String(pr.producto_id)) || {};
      if (busqueda.trim()) {
        const q = busqueda.toLowerCase().trim();
        const coincideNombre = (pr.nombre || '').toLowerCase().includes(q);
        const coincideProd = (pr.producto || prod.nombre || '').toLowerCase().includes(q);
        const coincideCod = (pr.codigo_barras || '').toLowerCase().includes(q);
        const coincideCat = (prod.categoria || '').toLowerCase().includes(q);
        if (!coincideNombre && !coincideProd && !coincideCod && !coincideCat) return false;
      }
      return true;
    });
  }, [presentaciones, productos, busqueda]);

  const metricasProductos = useMemo(() => {
    const totalPresentaciones = presentacionesFiltradas.length;
    const totalProdUnicos = new Set(presentacionesFiltradas.map((p) => p.producto_id)).size;
    const categoriasUnicas = new Set(
      productos.map((p) => p.categoria).filter(Boolean)
    ).size;
    const sumaPrecios = presentacionesFiltradas.reduce(
      (acc, p) => acc + Number(p.precio_venta || 0),
      0
    );
    const precioPromedio = totalPresentaciones > 0 ? sumaPrecios / totalPresentaciones : 0;

    return {
      totalPresentaciones,
      totalProdUnicos,
      categoriasUnicas,
      precioPromedio,
    };
  }, [presentacionesFiltradas, productos]);

  // 3. FILTRADO DE INVENTARIO
  const inventarioFiltrado = useMemo(() => {
    return inventario.filter((item) => {
      const stock = Number(item.stock_actual || 0);
      const min = Number(item.stock_minimo || 0);

      if (filtroNivelStock === 'AGOTADOS' && stock > 0) return false;
      if (filtroNivelStock === 'BAJO' && (stock <= 0 || stock > min)) return false;
      if (filtroNivelStock === 'NORMAL' && stock <= min) return false;

      if (busqueda.trim()) {
        const q = busqueda.toLowerCase().trim();
        const coincideNombre = (item.nombre || '').toLowerCase().includes(q);
        const coincideCat = (item.categoria || '').toLowerCase().includes(q);
        const coincideId = String(item.id).includes(q);
        if (!coincideNombre && !coincideCat && !coincideId) return false;
      }
      return true;
    });
  }, [inventario, filtroNivelStock, busqueda]);

  const metricasInventario = useMemo(() => {
    const totalUnidades = inventarioFiltrado.reduce(
      (acc, i) => acc + Number(i.stock_actual || 0),
      0
    );
    const valorizacionEstimada = inventarioFiltrado.reduce((acc, i) => {
      const costo = Number(i.costo_unitario || 0);
      const stock = Number(i.stock_actual || 0);
      return acc + (costo > 0 ? stock * costo : 0);
    }, 0);
    const agotados = inventarioFiltrado.filter((i) => Number(i.stock_actual || 0) <= 0).length;
    const stockBajo = inventarioFiltrado.filter(
      (i) => Number(i.stock_actual || 0) > 0 && Number(i.stock_actual || 0) <= Number(i.stock_minimo || 0)
    ).length;

    return { totalUnidades, valorizacionEstimada, agotados, stockBajo };
  }, [inventarioFiltrado]);

  // 4. FILTRADO DE COMPRAS
  const comprasFiltradas = useMemo(() => {
    return compras.filter((c) => {
      if (!filtrarPorFecha(c.fecha_compra || c.creado_en, limitesFecha)) return false;
      if (busqueda.trim()) {
        const q = busqueda.toLowerCase().trim();
        const coincideId = String(c.id).includes(q);
        const coincideProv = (c.proveedor || '').toLowerCase().includes(q);
        const coincideDoc = (c.numero_comprobante || '').toLowerCase().includes(q);
        if (!coincideId && !coincideProv && !coincideDoc) return false;
      }
      return true;
    });
  }, [compras, limitesFecha, busqueda]);

  const metricasCompras = useMemo(() => {
    const validas = comprasFiltradas.filter((c) => c.estado === 'REGISTRADA');
    const anuladas = comprasFiltradas.filter((c) => c.estado === 'ANULADA');

    const totalComprado = validas.reduce((acc, c) => acc + Number(c.total || 0), 0);
    const totalItems = validas.reduce(
      (acc, c) => acc + Number(c.total_items || c.cantidad_productos || 0),
      0
    );
    const montoAnulado = anuladas.reduce((acc, c) => acc + Number(c.total || 0), 0);

    return {
      validas,
      anuladas,
      totalComprado,
      totalItems,
      cantValidas: validas.length,
      cantAnuladas: anuladas.length,
      montoAnulado,
    };
  }, [comprasFiltradas]);

  // 5. FILTRADO DE SESIONES DE CAJA
  const sesionesCajaFiltradas = useMemo(() => {
    return sesionesCaja.filter((s) => {
      if (!filtrarPorFecha(s.fecha_apertura, limitesFecha)) return false;
      if (busqueda.trim()) {
        const q = busqueda.toLowerCase().trim();
        const coincideId = String(s.id).includes(q);
        const coincideCajero = (s.cajero || '').toLowerCase().includes(q);
        const coincideObs = (s.observaciones || '').toLowerCase().includes(q);
        if (!coincideId && !coincideCajero && !coincideObs) return false;
      }
      return true;
    });
  }, [sesionesCaja, limitesFecha, busqueda]);

  const metricasCaja = useMemo(() => {
    const totalSesiones = sesionesCajaFiltradas.length;
    const ventasEnCaja = sesionesCajaFiltradas.reduce(
      (acc, s) => acc + Number(s.total_ventas || 0),
      0
    );
    const fondoInicialTotal = sesionesCajaFiltradas.reduce(
      (acc, s) => acc + Number(s.monto_inicial || 0),
      0
    );
    const cerradas = sesionesCajaFiltradas.filter((s) => s.estado === 'CERRADA');
    const conDiferencia = cerradas.filter(
      (s) => s.diferencia !== null && s.diferencia !== undefined && Number(s.diferencia) !== 0
    ).length;

    return {
      totalSesiones,
      ventasEnCaja,
      fondoInicialTotal,
      conDiferencia,
    };
  }, [sesionesCajaFiltradas]);

  // PAGINACIÓN PARA CADA SECCIÓN
  const pagVentas = usePagination({
    items: ventasFiltradas,
    storageKey: 'rep_ventas',
    initialPageSize: 10,
  });

  const pagProductos = usePagination({
    items: presentacionesFiltradas,
    storageKey: 'rep_productos',
    initialPageSize: 10,
  });

  const pagInventario = usePagination({
    items: inventarioFiltrado,
    storageKey: 'rep_inventario',
    initialPageSize: 10,
  });

  const pagCompras = usePagination({
    items: comprasFiltradas,
    storageKey: 'rep_compras',
    initialPageSize: 10,
  });

  const pagCaja = usePagination({
    items: sesionesCajaFiltradas,
    storageKey: 'rep_caja',
    initialPageSize: 10,
  });

  // Reiniciar página al cambiar filtros
  useEffect(() => {
    pagVentas.resetPage();
    pagProductos.resetPage();
    pagInventario.resetPage();
    pagCompras.resetPage();
    pagCaja.resetPage();
  }, [tabActiva, filtroPeriodo, busqueda, filtroNivelStock]);

  // Manejador de exportación a Excel profesional
  const handleExportarExcel = async () => {
    setExportando(true);
    try {
      const periodoLabel =
        filtroPeriodo === 'HOY'
          ? 'Hoy'
          : filtroPeriodo === 'AYER'
          ? 'Ayer'
          : filtroPeriodo === '7DIAS'
          ? 'Últimos 7 días'
          : filtroPeriodo === 'MES'
          ? 'Este mes'
          : filtroPeriodo === 'CUSTOM'
          ? `Desde ${customInicio || '—'} hasta ${customFin || '—'}`
          : 'Histórico completo';

      if (tabActiva === 'ventas') {
        await exportarVentasExcel({
          ventas: ventasFiltradas,
          filtros: { periodo: periodoLabel, busqueda },
          usuario: usuarioNombre,
        });
      } else if (tabActiva === 'productos') {
        await exportarProductosExcel({
          productos,
          presentaciones: presentacionesFiltradas,
          filtros: { busqueda },
          usuario: usuarioNombre,
        });
      } else if (tabActiva === 'inventario') {
        await exportarInventarioExcel({
          inventario: inventarioFiltrado,
          filtros: { busqueda, nivelStock: filtroNivelStock },
          usuario: usuarioNombre,
        });
      } else if (tabActiva === 'compras') {
        await exportarComprasExcel({
          compras: comprasFiltradas,
          filtros: { periodo: periodoLabel, busqueda },
          usuario: usuarioNombre,
        });
      } else if (tabActiva === 'caja') {
        await exportarHistorialCajasExcel({
          sesiones: sesionesCajaFiltradas,
          filtros: { periodo: periodoLabel, busqueda },
          usuario: usuarioNombre,
        });
      }
    } catch (err) {
      alert(err.message || 'Error al exportar archivo Excel');
    } finally {
      setExportando(false);
    }
  };

  const handleImprimir = () => {
    window.print();
  };

  return (
    <div className="space-y-5 pb-6 text-slate-700 dark:text-text-primary print:p-0">
      {/* ENCABEZADO PRINCIPAL */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center print:hidden">
        <div>
          <span className="text-[11px] font-bold tracking-wider uppercase text-violet-700 dark:text-violet-400">
            AUDITORÍA Y RENDIMIENTO
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-text-primary">
            Reportes Gerenciales
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-text-secondary">
            Métricas consolidadas de ventas, inventario, abastecimiento y arqueo de caja con datos de PostgreSQL.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={cargarDatos}
            disabled={cargando}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs font-medium text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background disabled:opacity-50 transition"
          >
            <RefreshCw size={14} className={cargando ? 'animate-spin' : ''} />
            <span>Actualizar</span>
          </button>

          <button
            type="button"
            onClick={handleExportarExcel}
            disabled={exportando || cargando}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs font-medium text-slate-700 dark:text-text-primary hover:bg-slate-50 dark:hover:bg-background transition shadow-sm disabled:opacity-50"
          >
            <Download size={14} className="text-emerald-600" />
            <span>{exportando ? 'Generando...' : 'Descargar Excel'}</span>
          </button>

          <button
            type="button"
            onClick={handleImprimir}
            className="flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-violet-800 transition"
          >
            <Printer size={15} />
            <span>Imprimir reporte</span>
          </button>
        </div>
      </div>

      {/* PESTAÑAS DE SECCIÓN */}
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-border overflow-x-auto pb-1 print:hidden">
        {[
          { id: 'ventas', label: 'Reporte de ventas', icon: ReceiptText, count: ventasFiltradas.length },
          { id: 'productos', label: 'Reporte de productos', icon: Package, count: presentacionesFiltradas.length },
          { id: 'inventario', label: 'Reporte de inventario', icon: Boxes, count: inventarioFiltrado.length },
          { id: 'compras', label: 'Reporte de compras', icon: ShoppingBag, count: comprasFiltradas.length },
          { id: 'caja', label: 'Reporte de caja', icon: Wallet, count: sesionesCajaFiltradas.length },
        ].map((tab) => {
          const Icon = tab.icon;
          const activa = tabActiva === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTabActiva(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-medium border-b-2 whitespace-nowrap transition ${
                activa
                  ? 'border-violet-700 text-violet-700 dark:border-violet-400 dark:text-violet-400 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-text-primary'
              }`}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
              <span
                className={`ml-1 rounded-full px-2 py-0.5 text-[10px] ${
                  activa
                    ? 'bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300 font-bold'
                    : 'bg-slate-100 text-slate-500 dark:bg-background'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* BARRA DE FILTROS Y PERÍODOS */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 dark:border-border bg-surface p-3 sm:flex-row sm:items-center sm:justify-between shadow-sm print:hidden">
        {/* Selector de periodo para pestañas con fecha */}
        {tabActiva !== 'productos' && tabActiva !== 'inventario' ? (
          <div className="flex flex-wrap items-center gap-1 text-xs">
            <span className="flex items-center gap-1.5 text-slate-500 font-medium mr-1">
              <CalendarDays size={14} className="text-violet-600" />
              Período:
            </span>
            {[
              { id: 'HOY', label: 'Hoy' },
              { id: 'AYER', label: 'Ayer' },
              { id: '7DIAS', label: 'Últimos 7 días' },
              { id: 'MES', label: 'Este mes' },
              { id: 'CUSTOM', label: 'Personalizado' },
              { id: 'TODO', label: 'Histórico completo' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setFiltroPeriodo(p.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  filtroPeriodo === p.id
                    ? 'bg-violet-700 text-white font-bold shadow-xs'
                    : 'text-slate-600 dark:text-text-secondary hover:bg-slate-100 dark:hover:bg-background'
                }`}
              >
                {p.label}
              </button>
            ))}

            {filtroPeriodo === 'CUSTOM' && (
              <div className="flex items-center gap-1.5 pl-2 mt-1 sm:mt-0">
                <input
                  type="date"
                  value={customInicio}
                  onChange={(e) => setCustomInicio(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-border bg-surface px-2 py-1 text-xs text-slate-700 dark:text-text-primary"
                />
                <span className="text-slate-400 text-xs">a</span>
                <input
                  type="date"
                  value={customFin}
                  onChange={(e) => setCustomFin(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-border bg-surface px-2 py-1 text-xs text-slate-700 dark:text-text-primary"
                />
              </div>
            )}
          </div>
        ) : tabActiva === 'inventario' ? (
          <div className="flex flex-wrap items-center gap-1 text-xs">
            <span className="flex items-center gap-1.5 text-slate-500 font-medium mr-1">
              <Filter size={14} className="text-violet-600" />
              Nivel de stock:
            </span>
            {[
              { id: 'TODOS', label: 'Todos los niveles' },
              { id: 'AGOTADOS', label: 'Agotados (0)' },
              { id: 'BAJO', label: 'Stock bajo' },
              { id: 'NORMAL', label: 'Normal' },
            ].map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => setFiltroNivelStock(n.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  filtroNivelStock === n.id
                    ? 'bg-violet-700 text-white font-bold shadow-xs'
                    : 'text-slate-600 dark:text-text-secondary hover:bg-slate-100 dark:hover:bg-background'
                }`}
              >
                {n.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <Package size={14} className="text-violet-600" />
            <span>Catálogo activo sincronizado con el inventario</span>
          </div>
        )}

        {/* Buscador de texto */}
        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por código, nombre, ID..."
            className="w-full rounded-lg border border-slate-200 dark:border-border bg-surface pl-8 pr-3 py-1.5 text-xs text-slate-800 dark:text-text-primary placeholder:text-slate-400 focus:outline-hidden focus:ring-1 focus:ring-violet-500"
          />
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ============================================================ */}
      {/* SECCIÓN 1: REPORTE DE VENTAS */}
      {/* ============================================================ */}
      {tabActiva === 'ventas' && (
        <div className="space-y-4">
          {/* TARJETAS RESUMEN REALES */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Ventas netas efectivas</span>
                <DollarSign size={16} className="text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
                {moneda(metricasVentas.totalVendido)}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Solo comprobantes REGISTRADOS
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Comprobantes válidos</span>
                <Receipt size={16} className="text-violet-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
                {metricasVentas.cantValidas}
              </p>
              <p className="mt-1 text-[11px] text-emerald-600">
                Operaciones comerciales cerradas
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Ticket promedio</span>
                <TrendingUp size={16} className="text-blue-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
                {moneda(metricasVentas.ticketPromedio)}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Ingreso promedio por transacción
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Ventas anuladas (excluidas)</span>
                <ShieldAlert size={16} className="text-rose-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-rose-600 dark:text-rose-400">
                {moneda(metricasVentas.montoAnulado)}
              </p>
              <p className="mt-1 text-[11px] text-rose-500">
                {metricasVentas.cantAnuladas} venta(s) anulada(s)
              </p>
            </div>
          </div>

          {/* TABLA DE VENTAS */}
          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-border bg-surface shadow-sm">
            <div className="border-b border-slate-100 dark:border-border p-4 bg-slate-50/50 dark:bg-background/40 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-text-primary">
                Detalle de Ventas del Período ({ventasFiltradas.length})
              </h3>
              <span className="text-[11px] text-slate-400">
                Excluye anuladas de los totales
              </span>
            </div>

            {cargando ? (
              <div className="p-12 text-center text-slate-400">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-violet-600 border-t-transparent mx-auto" />
                <p className="mt-2 text-xs">Cargando ventas...</p>
              </div>
            ) : ventasFiltradas.length === 0 ? (
              <div className="p-12 text-center text-slate-400">
                <ReceiptText size={36} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm font-medium">No se registraron ventas en este período</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 dark:border-border text-[11px] font-semibold uppercase text-slate-500 bg-slate-50/30 dark:bg-background/30">
                      <tr>
                        <th className="px-4 py-3">Ticket N°</th>
                        <th className="px-4 py-3">Fecha y hora</th>
                        <th className="px-4 py-3">Cajero / Usuario</th>
                        <th className="px-4 py-3">Método de pago</th>
                        <th className="px-4 py-3 text-right">Subtotal</th>
                        <th className="px-4 py-3 text-right">Descuento</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th className="px-4 py-3 text-center">Estado</th>
                        <th className="px-4 py-3">Observaciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-border">
                      {pagVentas.paginatedItems.map((v) => {
                        const esAnulada = v.estado === 'ANULADA';
                        const pagosTexto = Array.isArray(v.pagos) && v.pagos.length > 0
                          ? v.pagos.map((p) => p.metodo_pago).join(', ')
                          : v.pago || v.metodo_pago || 'EFECTIVO';

                        return (
                          <tr
                            key={v.id}
                            className={`transition hover:bg-slate-50/70 dark:hover:bg-background/40 ${
                              esAnulada ? 'bg-rose-50/30 dark:bg-rose-950/10' : ''
                            }`}
                          >
                            <td className="px-4 py-3 font-mono font-bold text-violet-700 dark:text-violet-400">
                              #{String(v.id).padStart(5, '0')}
                            </td>
                            <td className="px-4 py-3 text-slate-500 font-mono text-[11px]">
                              {formatearFechaHora(v.fecha_venta || v.creado_en)}
                            </td>
                            <td className="px-4 py-3 text-slate-700 dark:text-text-primary font-medium">
                              {v.usuario || usuarioNombre}
                            </td>
                            <td className="px-4 py-3 text-slate-600 dark:text-text-secondary">
                              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-background px-2 py-0.5 text-[10px] font-semibold">
                                {pagosTexto}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-slate-500">
                              {moneda(v.subtotal)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-amber-600">
                              {Number(v.descuento) > 0 ? `-${moneda(v.descuento)}` : 'S/ 0.00'}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-text-primary">
                              {moneda(v.total)}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  esAnulada
                                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                                    : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                                }`}
                              >
                                {esAnulada ? 'ANULADA' : 'REGISTRADA'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-slate-400 italic text-[11px] truncate max-w-xs">
                              {v.observaciones || '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <TablePagination
                  page={pagVentas.page}
                  totalPages={pagVentas.totalPages}
                  totalItems={pagVentas.totalItems}
                  pageSize={pagVentas.pageSize}
                  onPageChange={pagVentas.setPage}
                  onPageSizeChange={pagVentas.setPageSize}
                  startIndex={pagVentas.startIndex}
                  endIndex={pagVentas.endIndex}
                  itemName="ventas"
                  disabled={cargando}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* SECCIÓN 2: REPORTE DE PRODUCTOS */}
      {/* ============================================================ */}
      {tabActiva === 'productos' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Presentaciones comerciales</span>
                <Package size={16} className="text-violet-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
                {metricasProductos.totalPresentaciones}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Habilitadas para venta</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Productos base únicos</span>
                <Boxes size={16} className="text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
                {metricasProductos.totalProdUnicos}
              </p>
              <p className="mt-1 text-[11px] text-emerald-600">Con control de stock</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Categorías con productos</span>
                <BarChart3 size={16} className="text-blue-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
                {metricasProductos.categoriasUnicas}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Familias comerciales</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Precio comercial promedio</span>
                <TrendingUp size={16} className="text-amber-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
                {moneda(metricasProductos.precioPromedio)}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Por presentación comercial</p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-border bg-surface shadow-sm">
            <div className="border-b border-slate-100 dark:border-border p-4 bg-slate-50/50 dark:bg-background/40">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-text-primary">
                Catálogo Comercial de Presentaciones y Precios ({presentacionesFiltradas.length})
              </h3>
            </div>

            {cargando ? (
              <div className="p-12 text-center text-slate-400">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-violet-600 border-t-transparent mx-auto" />
                <p className="mt-2 text-xs">Cargando catálogo...</p>
              </div>
            ) : presentacionesFiltradas.length === 0 ? (
              <div className="p-12 text-center text-slate-400">
                <Package size={36} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm font-medium">No se encontraron productos o presentaciones</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 dark:border-border text-[11px] font-semibold uppercase text-slate-500 bg-slate-50/30 dark:bg-background/30">
                      <tr>
                        <th className="px-4 py-3">Código de barras</th>
                        <th className="px-4 py-3">Producto base</th>
                        <th className="px-4 py-3">Presentación</th>
                        <th className="px-4 py-3 text-center">Factor</th>
                        <th className="px-4 py-3 text-right">Precio venta</th>
                        <th className="px-4 py-3 text-right">Costo registrado</th>
                        <th className="px-4 py-3 text-center">Margen est.</th>
                        <th className="px-4 py-3 text-center">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-border">
                      {pagProductos.paginatedItems.map((pr) => {
                        const precioVenta = Number(pr.precio_venta || 0);
                        const costoUnit = pr.costo != null && Number(pr.costo) > 0 ? Number(pr.costo) : null;
                        let margenTexto = '—';
                        if (costoUnit != null && precioVenta > 0) {
                          const m = ((precioVenta - costoUnit) / precioVenta) * 100;
                          margenTexto = `${m.toFixed(1)}%`;
                        }

                        return (
                          <tr key={pr.id} className="transition hover:bg-slate-50/70 dark:hover:bg-background/40">
                            <td className="px-4 py-3 font-mono font-bold text-slate-600 dark:text-text-secondary">
                              {pr.codigo_barras || '—'}
                            </td>
                            <td className="px-4 py-3 font-medium text-slate-900 dark:text-text-primary">
                              {pr.producto || '—'}
                            </td>
                            <td className="px-4 py-3 text-slate-600 dark:text-text-secondary">
                              {pr.nombre || 'Unidad'}
                            </td>
                            <td className="px-4 py-3 text-center font-mono text-slate-500">
                              {pr.factor_conversion || 1}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold text-violet-700 dark:text-violet-400">
                              {moneda(precioVenta)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-slate-500">
                              {costoUnit != null ? moneda(costoUnit) : '—'}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  margenTexto !== '—' && parseFloat(margenTexto) > 0
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {margenTexto}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  pr.activo !== false
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {pr.activo !== false ? 'Activo' : 'Inactivo'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <TablePagination
                  page={pagProductos.page}
                  totalPages={pagProductos.totalPages}
                  totalItems={pagProductos.totalItems}
                  pageSize={pagProductos.pageSize}
                  onPageChange={pagProductos.setPage}
                  onPageSizeChange={pagProductos.setPageSize}
                  startIndex={pagProductos.startIndex}
                  endIndex={pagProductos.endIndex}
                  itemName="presentaciones"
                  disabled={cargando}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* SECCIÓN 3: REPORTE DE INVENTARIO */}
      {/* ============================================================ */}
      {tabActiva === 'inventario' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Total existencias físicas</span>
                <Boxes size={16} className="text-violet-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
                {metricasInventario.totalUnidades} und
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Unidades base en almacén</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Valorización estimada</span>
                <DollarSign size={16} className="text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
                {moneda(metricasInventario.valorizacionEstimada)}
              </p>
              <p className="mt-1 text-[11px] text-emerald-600">Stock actual x costo registrado</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Stock bajo / Reponer</span>
                <AlertCircle size={16} className="text-amber-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400">
                {metricasInventario.stockBajo}
              </p>
              <p className="mt-1 text-[11px] text-amber-600">Próximos a agotarse</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Productos agotados</span>
                <XCircle size={16} className="text-rose-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-rose-600 dark:text-rose-400">
                {metricasInventario.agotados}
              </p>
              <p className="mt-1 text-[11px] text-rose-500">Sin stock disponible</p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-border bg-surface shadow-sm">
            <div className="border-b border-slate-100 dark:border-border p-4 bg-slate-50/50 dark:bg-background/40">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-text-primary">
                Control de Existencias Físicas ({inventarioFiltrado.length})
              </h3>
            </div>

            {cargando ? (
              <div className="p-12 text-center text-slate-400">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-violet-600 border-t-transparent mx-auto" />
                <p className="mt-2 text-xs">Cargando inventario...</p>
              </div>
            ) : inventarioFiltrado.length === 0 ? (
              <div className="p-12 text-center text-slate-400">
                <Boxes size={36} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm font-medium">No se encontraron productos en inventario</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 dark:border-border text-[11px] font-semibold uppercase text-slate-500 bg-slate-50/30 dark:bg-background/30">
                      <tr>
                        <th className="px-4 py-3">ID</th>
                        <th className="px-4 py-3">Nombre del producto</th>
                        <th className="px-4 py-3">Categoría</th>
                        <th className="px-4 py-3 text-center">Unidad</th>
                        <th className="px-4 py-3 text-right">Stock actual</th>
                        <th className="px-4 py-3 text-right">Stock mín.</th>
                        <th className="px-4 py-3 text-center">Nivel</th>
                        <th className="px-4 py-3 text-right">Costo unit.</th>
                        <th className="px-4 py-3 text-right">Valor estimado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-border">
                      {pagInventario.paginatedItems.map((item) => {
                        const stock = Number(item.stock_actual || 0);
                        const min = Number(item.stock_minimo || 0);
                        const costo = Number(item.costo_unitario || 0);
                        const valorTotal = costo > 0 ? stock * costo : null;

                        let badgeColor = 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400';
                        let nivelTexto = 'Normal';
                        if (stock <= 0) {
                          badgeColor = 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 font-bold';
                          nivelTexto = 'Agotado';
                        } else if (stock <= min) {
                          badgeColor = 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 font-bold';
                          nivelTexto = 'Stock bajo';
                        }

                        return (
                          <tr key={item.id} className="transition hover:bg-slate-50/70 dark:hover:bg-background/40">
                            <td className="px-4 py-3 font-mono font-bold text-slate-600 dark:text-text-secondary">
                              #{item.id}
                            </td>
                            <td className="px-4 py-3 font-medium text-slate-900 dark:text-text-primary">
                              {item.nombre}
                            </td>
                            <td className="px-4 py-3 text-slate-500">{item.categoria || '—'}</td>
                            <td className="px-4 py-3 text-center font-mono text-slate-500">
                              {item.unidad_base || 'UND'}
                            </td>
                            <td
                              className={`px-4 py-3 text-right font-mono font-bold ${
                                stock <= 0 ? 'text-rose-600' : 'text-slate-900 dark:text-text-primary'
                              }`}
                            >
                              {stock}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-slate-500">{min}</td>
                            <td className="px-4 py-3 text-center">
                              <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] ${badgeColor}`}>
                                {nivelTexto}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-slate-500">
                              {costo > 0 ? moneda(costo) : '—'}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold text-slate-800 dark:text-text-primary">
                              {valorTotal != null ? moneda(valorTotal) : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <TablePagination
                  page={pagInventario.page}
                  totalPages={pagInventario.totalPages}
                  totalItems={pagInventario.totalItems}
                  pageSize={pagInventario.pageSize}
                  onPageChange={pagInventario.setPage}
                  onPageSizeChange={pagInventario.setPageSize}
                  startIndex={pagInventario.startIndex}
                  endIndex={pagInventario.endIndex}
                  itemName="artículos"
                  disabled={cargando}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* SECCIÓN 4: REPORTE DE COMPRAS */}
      {/* ============================================================ */}
      {tabActiva === 'compras' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Total abastecido efectivo</span>
                <DollarSign size={16} className="text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
                {moneda(metricasCompras.totalComprado)}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Solo compras válidas</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Compras registradas</span>
                <ShoppingBag size={16} className="text-violet-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
                {metricasCompras.cantValidas}
              </p>
              <p className="mt-1 text-[11px] text-emerald-600">Comprobantes válidos</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Ítems ingresados</span>
                <Boxes size={16} className="text-blue-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
                {metricasCompras.totalItems} und
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Total productos recibidos</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Compras anuladas (excluidas)</span>
                <ShieldAlert size={16} className="text-rose-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-rose-600 dark:text-rose-400">
                {moneda(metricasCompras.montoAnulado)}
              </p>
              <p className="mt-1 text-[11px] text-rose-500">
                {metricasCompras.cantAnuladas} compra(s) anulada(s)
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-border bg-surface shadow-sm">
            <div className="border-b border-slate-100 dark:border-border p-4 bg-slate-50/50 dark:bg-background/40">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-text-primary">
                Historial de Compras y Abastecimiento ({comprasFiltradas.length})
              </h3>
            </div>

            {cargando ? (
              <div className="p-12 text-center text-slate-400">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-violet-600 border-t-transparent mx-auto" />
                <p className="mt-2 text-xs">Cargando compras...</p>
              </div>
            ) : comprasFiltradas.length === 0 ? (
              <div className="p-12 text-center text-slate-400">
                <ShoppingBag size={36} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm font-medium">No se registraron compras en este período</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 dark:border-border text-[11px] font-semibold uppercase text-slate-500 bg-slate-50/30 dark:bg-background/30">
                      <tr>
                        <th className="px-4 py-3">Compra N°</th>
                        <th className="px-4 py-3">Fecha y hora</th>
                        <th className="px-4 py-3">Proveedor</th>
                        <th className="px-4 py-3">Comprobante</th>
                        <th className="px-4 py-3 text-right">Ítems</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th className="px-4 py-3 text-center">Estado</th>
                        <th className="px-4 py-3">Observaciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-border">
                      {pagCompras.paginatedItems.map((c) => {
                        const esAnulada = c.estado === 'ANULADA';
                        return (
                          <tr
                            key={c.id}
                            className={`transition hover:bg-slate-50/70 dark:hover:bg-background/40 ${
                              esAnulada ? 'bg-rose-50/30 dark:bg-rose-950/10' : ''
                            }`}
                          >
                            <td className="px-4 py-3 font-mono font-bold text-violet-700 dark:text-violet-400">
                              #{String(c.id).padStart(5, '0')}
                            </td>
                            <td className="px-4 py-3 text-slate-500 font-mono text-[11px]">
                              {formatearFechaHora(c.fecha_compra || c.creado_en)}
                            </td>
                            <td className="px-4 py-3 font-medium text-slate-900 dark:text-text-primary">
                              {c.proveedor || 'Sin proveedor'}
                            </td>
                            <td className="px-4 py-3 text-slate-600 dark:text-text-secondary">
                              {c.tipo_comprobante || 'NINGUNO'}{' '}
                              {c.numero_comprobante ? `(${c.numero_comprobante})` : ''}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-slate-500">
                              {c.total_items || c.cantidad_productos || 0}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-text-primary">
                              {moneda(c.total)}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  esAnulada
                                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                                    : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                                }`}
                              >
                                {esAnulada ? 'ANULADA' : 'REGISTRADA'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-slate-400 italic text-[11px] truncate max-w-xs">
                              {c.observaciones || '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <TablePagination
                  page={pagCompras.page}
                  totalPages={pagCompras.totalPages}
                  totalItems={pagCompras.totalItems}
                  pageSize={pagCompras.pageSize}
                  onPageChange={pagCompras.setPage}
                  onPageSizeChange={pagCompras.setPageSize}
                  startIndex={pagCompras.startIndex}
                  endIndex={pagCompras.endIndex}
                  itemName="compras"
                  disabled={cargando}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* SECCIÓN 5: REPORTE DE CAJA */}
      {/* ============================================================ */}
      {tabActiva === 'caja' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Sesiones registradas</span>
                <Wallet size={16} className="text-violet-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
                {metricasCaja.totalSesiones}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Turnos de caja auditados</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Ventas totales en turno</span>
                <DollarSign size={16} className="text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
                {moneda(metricasCaja.ventasEnCaja)}
              </p>
              <p className="mt-1 text-[11px] text-emerald-600">Recaudado durante las sesiones</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Fondos de apertura acumulados</span>
                <Banknote size={16} className="text-blue-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
                {moneda(metricasCaja.fondoInicialTotal)}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Sencillo inicial en gaveta</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
                <span>Sesiones con descuadre</span>
                <AlertCircle size={16} className="text-amber-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400">
                {metricasCaja.conDiferencia}
              </p>
              <p className="mt-1 text-[11px] text-amber-600">Diferencias de arqueo</p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-border bg-surface shadow-sm">
            <div className="border-b border-slate-100 dark:border-border p-4 bg-slate-50/50 dark:bg-background/40">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-text-primary">
                Historial de Sesiones de Caja y Arqueo ({sesionesCajaFiltradas.length})
              </h3>
            </div>

            {cargando ? (
              <div className="p-12 text-center text-slate-400">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-violet-600 border-t-transparent mx-auto" />
                <p className="mt-2 text-xs">Cargando sesiones de caja...</p>
              </div>
            ) : sesionesCajaFiltradas.length === 0 ? (
              <div className="p-12 text-center text-slate-400">
                <Wallet size={36} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm font-medium">No se encontraron sesiones de caja en este período</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 dark:border-border text-[11px] font-semibold uppercase text-slate-500 bg-slate-50/30 dark:bg-background/30">
                      <tr>
                        <th className="px-4 py-3">Sesión N°</th>
                        <th className="px-4 py-3">Cajero responsable</th>
                        <th className="px-4 py-3">Apertura</th>
                        <th className="px-4 py-3">Cierre</th>
                        <th className="px-4 py-3 text-right">Fondo inicial</th>
                        <th className="px-4 py-3 text-right">Ventas turno</th>
                        <th className="px-4 py-3 text-right">Efectivo esperado</th>
                        <th className="px-4 py-3 text-right">Efectivo contado</th>
                        <th className="px-4 py-3 text-right">Diferencia</th>
                        <th className="px-4 py-3 text-center">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-border">
                      {pagCaja.paginatedItems.map((s) => {
                        const esAbierta = s.estado === 'ABIERTA';
                        const dif = s.diferencia !== null && s.diferencia !== undefined ? Number(s.diferencia) : null;

                        return (
                          <tr key={s.id} className="transition hover:bg-slate-50/70 dark:hover:bg-background/40">
                            <td className="px-4 py-3 font-mono font-bold text-violet-700 dark:text-violet-400">
                              #{String(s.id).padStart(5, '0')}
                            </td>
                            <td className="px-4 py-3 font-medium text-slate-900 dark:text-text-primary">
                              {s.cajero || usuarioNombre}
                            </td>
                            <td className="px-4 py-3 text-slate-500 font-mono text-[11px]">
                              {formatearFechaHora(s.fecha_apertura)}
                            </td>
                            <td className="px-4 py-3 text-slate-500 font-mono text-[11px]">
                              {s.fecha_cierre ? formatearFechaHora(s.fecha_cierre) : esAbierta ? 'En curso' : '—'}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-slate-600">
                              {moneda(s.monto_inicial)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-text-primary">
                              {moneda(s.total_ventas)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-slate-600">
                              {s.efectivo_esperado != null ? moneda(s.efectivo_esperado) : '—'}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-slate-600">
                              {s.efectivo_contado != null ? moneda(s.efectivo_contado) : esAbierta ? 'Pendiente' : '—'}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold">
                              {dif !== null ? (
                                <span
                                  className={
                                    dif === 0
                                      ? 'text-emerald-600'
                                      : dif > 0
                                      ? 'text-amber-600'
                                      : 'text-rose-600'
                                  }
                                >
                                  {dif > 0 ? `+${moneda(dif)}` : moneda(dif)}
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  esAbierta
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                                    : 'bg-slate-100 text-slate-600 dark:bg-background dark:text-slate-400'
                                }`}
                              >
                                {esAbierta ? 'ABIERTA' : 'CERRADA'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <TablePagination
                  page={pagCaja.page}
                  totalPages={pagCaja.totalPages}
                  totalItems={pagCaja.totalItems}
                  pageSize={pagCaja.pageSize}
                  onPageChange={pagCaja.setPage}
                  onPageSizeChange={pagCaja.setPageSize}
                  startIndex={pagCaja.startIndex}
                  endIndex={pagCaja.endIndex}
                  itemName="sesiones"
                  disabled={cargando}
                />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
