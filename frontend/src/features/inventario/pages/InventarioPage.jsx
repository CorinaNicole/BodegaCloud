import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Boxes,
  Package,
  Search,
  Plus,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  History,
  RefreshCw,
  X,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ScanBarcode,
  Layers,
  Filter,
  Check,
  ArrowRight,
  TrendingUp,
  Trash2,
  Download,
  Loader2,
} from 'lucide-react';
import { inventarioService } from '../../../services/inventarioService';
import { productosService } from '../../../services/productosService';
import { presentacionesService } from '../../../services/presentacionesService';
import { categoriasService } from '../../../services/categoriasService';
import { useAuth } from '../../../hooks/useAuth';
import { usePagination } from '../../../hooks/usePagination';
import TablePagination from '../../../components/shared/TablePagination';
import RegistrarProductoModal from '../../productos/components/RegistrarProductoModal';
import AjustarStockModal from '../components/AjustarStockModal';
import { exportarInventarioExcel } from '../../../utils/excelExport';

export default function InventarioPage() {
  const { isAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // Pestaña activa: 'existencias' o 'movimientos'
  const [pestaña, setPestaña] = useState('existencias');

  // Datos reales desde PostgreSQL
  const [productos, setProductos] = useState([]);
  const [presentaciones, setPresentaciones] = useState([]);
  const [movimientos, setMovimientos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [mensajeExito, setMensajeExito] = useState('');

  // Filtros de Existencias Físicas
  const [busqueda, setBusqueda] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('TODAS');
  const [filtroStock, setFiltroStock] = useState('todos'); // 'todos', 'disponible', 'bajo', 'agotado'
  const [menuCatAbierto, setMenuCatAbierto] = useState(false);
  const catMenuRef = useRef(null);

  // Filtros de Kardex
  const [busquedaKardex, setBusquedaKardex] = useState('');
  const [filtroTipoMov, setFiltroTipoMov] = useState('TODOS'); // 'TODOS', 'ENTRADA', 'SALIDA', 'AJUSTE'

  // Modales
  const [modalRegistroAbierto, setModalRegistroAbierto] = useState(false);
  const [codigoInicialRegistro, setCodigoInicialRegistro] = useState('');
  const [modalAjusteAbierto, setModalAjusteAbierto] = useState(false);
  const [productoAjusteId, setProductoAjusteId] = useState('');

  // Modal de eliminación de producto
  const [productoAEliminar, setProductoAEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState('');

  // Exportación a Excel
  const [exportandoExcel, setExportandoExcel] = useState(false);

  // Cargar datos desde el backend
  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const [stockData, presData, movsData, catData] = await Promise.all([
        inventarioService.consultarStock(),
        presentacionesService.listar(),
        inventarioService.listarMovimientos(),
        categoriasService.listar(),
      ]);
      setProductos(Array.isArray(stockData) ? stockData : []);
      setPresentaciones(Array.isArray(presData) ? presData : []);
      setMovimientos(Array.isArray(movsData) ? movsData : []);
      setCategorias(Array.isArray(catData) ? catData : []);
    } catch (err) {
      console.error('Error al cargar inventario:', err);
      setError(err.message || 'Error al consultar inventario en la base de datos PostgreSQL.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // Manejar query parameters desde URL (por ejemplo enlaces desde Dashboard o creación de producto)
  useEffect(() => {
    const f = searchParams.get('filtro');
    const tab = searchParams.get('tab');
    const cod = searchParams.get('codigo');
    const reg = searchParams.get('registrar');

    if (f === 'bajo' || f === 'reponer') {
      setFiltroStock('bajo');
      setPestaña('existencias');
    } else if (f === 'agotado') {
      setFiltroStock('agotado');
      setPestaña('existencias');
    } else if (f === 'disponible') {
      setFiltroStock('disponible');
      setPestaña('existencias');
    }

    if (tab === 'kardex' || tab === 'movimientos') {
      setPestaña('movimientos');
    }

    if (cod || reg) {
      setCodigoInicialRegistro(cod || '');
      setModalRegistroAbierto(true);
      const newParams = new URLSearchParams(searchParams);
      newParams.delete('codigo');
      newParams.delete('registrar');
      setSearchParams(newParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Cerrar selector de categoría al hacer click afuera
  useEffect(() => {
    function clickAfuera(e) {
      if (catMenuRef.current && !catMenuRef.current.contains(e.target)) {
        setMenuCatAbierto(false);
      }
    }
    document.addEventListener('pointerdown', clickAfuera);
    return () => document.removeEventListener('pointerdown', clickAfuera);
  }, []);

  // Mapa de códigos de barras por producto (primera presentación con código)
  const codigosPorProducto = useMemo(() => {
    const mapa = new Map();
    for (const pr of presentaciones) {
      if (pr.codigo_barras && !mapa.has(pr.producto_id)) {
        mapa.set(pr.producto_id, pr.codigo_barras);
      }
    }
    return mapa;
  }, [presentaciones]);

  // Indicadores de las cuatro tarjetas superiores (PostgreSQL real, solo productos activos)
  const productosActivos = useMemo(() => {
    return productos.filter((p) => p.activo !== false);
  }, [productos]);

  const totalProductos = productosActivos.length;

  const stockNormal = useMemo(() => {
    return productosActivos.filter((p) => Number(p.stock_actual) > Number(p.stock_minimo)).length;
  }, [productosActivos]);

  const stockBajo = useMemo(() => {
    return productosActivos.filter((p) => {
      const s = Number(p.stock_actual);
      const m = Number(p.stock_minimo);
      return s > 0 && s <= m;
    }).length;
  }, [productosActivos]);

  const agotados = useMemo(() => {
    return productosActivos.filter((p) => Number(p.stock_actual) <= 0).length;
  }, [productosActivos]);

  // Filtrado de productos para Existencias Físicas
  const productosFiltrados = useMemo(() => {
    const q = busqueda.toLowerCase().trim();

    return productosActivos.filter((p) => {
      const codigo = codigosPorProducto.get(p.id) || '';

      const coincideTexto =
        !q ||
        p.nombre?.toLowerCase().includes(q) ||
        p.categoria?.toLowerCase().includes(q) ||
        codigo.toLowerCase().includes(q);

      const coincideCategoria =
        filtroCategoria === 'TODAS' ||
        String(p.categoria_id) === String(filtroCategoria) ||
        p.categoria === filtroCategoria;

      const stockNum = Number(p.stock_actual);
      const minNum = Number(p.stock_minimo);

      const coincideEstado =
        filtroStock === 'todos'
          ? true
          : filtroStock === 'agotado'
          ? stockNum <= 0
          : filtroStock === 'bajo'
          ? stockNum > 0 && stockNum <= minNum
          : stockNum > minNum;

      return coincideTexto && coincideCategoria && coincideEstado;
    });
  }, [productosActivos, busqueda, filtroCategoria, filtroStock, codigosPorProducto]);

  // Paginación uniforme para Existencias Físicas
  const paginationExistencias = usePagination({
    items: productosFiltrados,
    storageKey: 'inventario_existencias',
    initialPageSize: 10,
  });

  // Filtrado de Kardex / Movimientos
  const movimientosFiltrados = useMemo(() => {
    const q = busquedaKardex.toLowerCase().trim();

    return movimientos.filter((m) => {
      const coincideTexto =
        !q ||
        m.producto?.toLowerCase().includes(q) ||
        m.motivo?.toLowerCase().includes(q) ||
        m.usuario?.toLowerCase().includes(q) ||
        m.observaciones?.toLowerCase().includes(q);

      const coincideTipo =
        filtroTipoMov === 'TODOS' || m.tipo_movimiento === filtroTipoMov;

      return coincideTexto && coincideTipo;
    });
  }, [movimientos, busquedaKardex, filtroTipoMov]);

  // Paginación uniforme para Kardex
  const paginationKardex = usePagination({
    items: movimientosFiltrados,
    storageKey: 'inventario_kardex',
    initialPageSize: 10,
  });

  // Reiniciar a página 1 al cambiar filtros o búsqueda
  useEffect(() => {
    paginationExistencias.resetPage();
  }, [busqueda, filtroCategoria, filtroStock]);

  useEffect(() => {
    paginationKardex.resetPage();
  }, [busquedaKardex, filtroTipoMov]);

  // Abrir modal de ajuste con producto pre-seleccionado
  const handleAbrirAjuste = (id = '') => {
    setProductoAjusteId(id ? String(id) : productos[0]?.id ? String(productos[0].id) : '');
    setModalAjusteAbierto(true);
  };

  // Solicitar eliminación de un producto
  const handleSolicitarEliminar = (producto) => {
    setErrorEliminar('');
    setProductoAEliminar(producto);
  };

  // Confirmar eliminación del producto
  const handleConfirmarEliminar = async () => {
    if (!productoAEliminar) return;
    setEliminando(true);
    setErrorEliminar('');
    try {
      await productosService.eliminar(productoAEliminar.id);
      setMensajeExito(`El producto "${productoAEliminar.nombre}" fue eliminado del inventario correctamente.`);
      setProductoAEliminar(null);
      await cargarDatos();
      setTimeout(() => setMensajeExito(''), 4000);
    } catch (err) {
      console.error('Error al eliminar producto:', err);
      setErrorEliminar(err.message || 'Error al eliminar el producto de la base de datos.');
    } finally {
      setEliminando(false);
    }
  };

  const handleExportarExcel = async () => {
    if (!productosFiltrados.length) {
      setError('No hay productos en inventario para exportar con los filtros seleccionados.');
      return;
    }

    setExportandoExcel(true);
    try {
      await exportarInventarioExcel({
        inventario: productosFiltrados,
        filtros: {
          busqueda: busqueda || null,
          categoria: filtroCategoria !== 'TODAS' ? filtroCategoria : null,
          nivelStock: filtroStock !== 'todos' ? filtroStock : null,
        },
        usuario: 'Laura Marcelo',
      });
    } catch (err) {
      console.error('Error al exportar inventario a Excel:', err);
      setError(err.message || 'Error al generar la exportación de inventario.');
    } finally {
      setExportandoExcel(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 text-slate-800 dark:text-slate-100">
      {/* 1. ENCABEZADO PRINCIPAL DE INVENTARIO */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
            <span className="inline-block h-1 w-4 rounded-full bg-indigo-600 dark:bg-indigo-400" />
            <span>CONTROL DE STOCK</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Inventario
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Detecta faltantes, repón a tiempo y revisa cada movimiento.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Botón Actualizar */}
          <button
            type="button"
            onClick={cargarDatos}
            title="Refrescar existencias y movimientos"
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-[#272948] dark:bg-[#181a33] dark:text-slate-200 dark:hover:bg-[#202240]"
          >
            <RefreshCw size={14} className={cargando ? 'animate-spin' : ''} />
            <span>Actualizar</span>
          </button>

          {/* Botón Exportar Excel */}
          <button
            type="button"
            onClick={handleExportarExcel}
            disabled={exportandoExcel || cargando || productosFiltrados.length === 0}
            className="flex items-center gap-1.5 rounded-xl border border-emerald-300 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition disabled:opacity-50"
            title="Descargar existencias de inventario en formato Excel (.xlsx)"
          >
            {exportandoExcel ? (
              <Loader2 size={14} className="animate-spin text-emerald-600" />
            ) : (
              <Download size={14} className="text-emerald-600 dark:text-emerald-400" />
            )}
            <span>{exportandoExcel ? 'Generando...' : 'Descargar Excel'}</span>
          </button>

          {/* Botón Ver movimientos */}
          <button
            type="button"
            onClick={() => setPestaña('movimientos')}
            className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold shadow-2xs transition ${
              pestaña === 'movimientos'
                ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#272948] dark:bg-[#181a33] dark:text-slate-200 dark:hover:bg-[#202240]'
            }`}
          >
            <History size={14} />
            <span>Ver movimientos</span>
          </button>

          {isAdmin && (
            <>
              {/* Botón Ajustar stock */}
              <button
                type="button"
                onClick={() => handleAbrirAjuste('')}
                className="flex items-center gap-1.5 rounded-xl border border-indigo-600 bg-white px-3.5 py-2.5 text-xs font-semibold text-indigo-600 shadow-2xs transition hover:bg-indigo-50 dark:border-indigo-500 dark:bg-[#181a33] dark:text-indigo-300 dark:hover:bg-indigo-950/50 active:scale-95"
              >
                <SlidersHorizontal size={14} />
                <span>Ajustar stock</span>
              </button>

              {/* Botón Registrar producto */}
              <button
                type="button"
                onClick={() => {
                  setCodigoInicialRegistro('');
                  setModalRegistroAbierto(true);
                }}
                className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md transition hover:bg-indigo-700 active:scale-95"
              >
                <Plus size={15} strokeWidth={2.5} />
                <span>Registrar producto</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* MENSAJES DE ESTADO */}
      {mensajeExito && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 shadow-2xs">
          <CheckCircle2 size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span className="font-semibold">{mensajeExito}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 shadow-2xs">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0 text-rose-600 dark:text-rose-400" />
            <span className="font-medium">{error}</span>
          </div>
          <button
            type="button"
            onClick={cargarDatos}
            className="font-bold underline hover:no-underline"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* 2. CUATRO TARJETAS DE INDICADORES HORIZONTALES */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Tarjeta 1: Normal (Verde) */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm dark:border-[#272948] dark:bg-[#181a33]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Productos con stock normal
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <CheckCircle2 size={20} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
            {cargando ? '—' : stockNormal}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
            Existencias superiores al mínimo
          </p>
        </div>

        {/* Tarjeta 2: Stock bajo (Naranja / Ámbar) */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm dark:border-[#272948] dark:bg-[#181a33]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Productos con stock bajo
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
              <AlertTriangle size={20} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-amber-600 dark:text-amber-400">
            {cargando ? '—' : stockBajo}
          </p>
          <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400 font-medium">
            Mayor que cero y menor o igual al mínimo
          </p>
        </div>

        {/* Tarjeta 3: Agotados (Rojo) */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm dark:border-[#272948] dark:bg-[#181a33]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Productos agotados
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <XCircle size={20} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400">
            {cargando ? '—' : agotados}
          </p>
          <p className="mt-1 text-[11px] text-rose-500 font-medium">
            Existencias en cero (sin unidades)
          </p>
        </div>

        {/* Tarjeta 4: Total de productos (Morado) */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm dark:border-[#272948] dark:bg-[#181a33]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total de productos
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Boxes size={20} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {cargando ? '—' : totalProductos}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
            Total controlados en inventario
          </p>
        </div>
      </div>

      {/* 3. SECCIÓN PRINCIPAL A ANCHO COMPLETO: EXISTENCIAS ACTUALES */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs dark:border-[#272948] dark:bg-[#181a33] space-y-5">
        {/* ENCABEZADO DE SECCIÓN Y PESTAÑAS */}
        <div className="flex flex-col gap-4 border-b border-slate-100 dark:border-[#272948] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Existencias actuales
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Stock disponible por producto
            </p>
          </div>

          {/* Pestañas de Navegación */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPestaña('existencias')}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                pestaña === 'existencias'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 dark:bg-[#141529] dark:text-slate-300 dark:hover:bg-[#202240]'
              }`}
            >
              <Boxes size={15} />
              <span>Existencias físicas ({productos.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setPestaña('movimientos')}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                pestaña === 'movimientos'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 dark:bg-[#141529] dark:text-slate-300 dark:hover:bg-[#202240]'
              }`}
            >
              <History size={15} />
              <span>Kardex / Historial de movimientos ({movimientos.length})</span>
            </button>
          </div>
        </div>

        {/* PESTAÑA 1: EXISTENCIAS FÍSICAS */}
        {pestaña === 'existencias' && (
          <div className="space-y-4">
            {/* BARRA DE BÚSQUEDA Y FILTROS AMPLIOS */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              {/* Buscador de ancho amplio */}
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar producto por nombre, categoría o código de barras..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-9 text-xs sm:text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100 dark:border-[#272948] dark:bg-[#141529] dark:text-white dark:focus:ring-indigo-950/60"
                />
                {busqueda && (
                  <button
                    type="button"
                    onClick={() => setBusqueda('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Selector de categoría desde PostgreSQL */}
              <div className="relative shrink-0" ref={catMenuRef}>
                <button
                  type="button"
                  onClick={() => setMenuCatAbierto((prev) => !prev)}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-[#272948] dark:bg-[#141529] dark:text-slate-200 dark:hover:bg-[#1c1e38]"
                >
                  <Filter size={14} className="text-slate-400" />
                  <span className="truncate max-w-[140px]">
                    {filtroCategoria === 'TODAS'
                      ? 'Todas las categorías'
                      : categorias.find((c) => String(c.id) === String(filtroCategoria) || c.nombre === filtroCategoria)?.nombre || 'Categoría'}
                  </span>
                  <ChevronDown size={14} className="text-slate-400 shrink-0" />
                </button>

                {menuCatAbierto && (
                  <div className="absolute right-0 top-full z-30 mt-1.5 max-h-56 w-52 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1 shadow-xl dark:border-[#272948] dark:bg-[#181a33]">
                    <button
                      type="button"
                      onClick={() => {
                        setFiltroCategoria('TODAS');
                        setMenuCatAbierto(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs transition ${
                        filtroCategoria === 'TODAS'
                          ? 'bg-indigo-50 font-bold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                          : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <span>Todas las categorías</span>
                      {filtroCategoria === 'TODAS' && <Check size={13} className="text-indigo-600 dark:text-indigo-400" />}
                    </button>
                    {categorias.map((c) => {
                      const esSel = String(c.id) === String(filtroCategoria) || c.nombre === filtroCategoria;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setFiltroCategoria(String(c.id));
                            setMenuCatAbierto(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs transition ${
                            esSel
                              ? 'bg-indigo-50 font-bold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                              : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/[0.04]'
                          }`}
                        >
                          <span className="truncate">{c.nombre}</span>
                          {esSel && <Check size={13} className="text-indigo-600 dark:text-indigo-400" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Filtros rápidos de estado */}
              <div className="flex items-center gap-1 rounded-2xl border border-slate-200 bg-slate-50/80 p-1 text-xs shrink-0 dark:border-[#272948] dark:bg-[#141529]">
                {[
                  { id: 'todos', label: 'Todos' },
                  { id: 'disponible', label: 'Disponible' },
                  { id: 'bajo', label: 'Stock bajo' },
                  { id: 'agotado', label: 'Agotado' },
                ].map((f) => {
                  const activo = filtroStock === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFiltroStock(f.id)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                        activo
                          ? 'bg-white text-indigo-700 shadow-xs dark:bg-[#1f2142] dark:text-indigo-300'
                          : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* TABLA DE EXISTENCIAS FÍSICAS */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs dark:border-[#272948] dark:bg-[#181a33]">
              {/* VISTA MÓVIL EN TARJETAS (MD:HIDDEN) */}
              <div className="md:hidden divide-y divide-slate-100 dark:divide-[#272948]">
                {cargando ? (
                  <div className="py-12 text-center text-slate-400 dark:text-slate-500">
                    <RefreshCw size={24} className="animate-spin mx-auto mb-2 text-indigo-600" />
                    <p className="font-medium text-xs">Consultando existencias en PostgreSQL...</p>
                  </div>
                ) : productosFiltrados.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 dark:text-slate-500">
                    <Boxes size={32} className="mx-auto mb-2 opacity-30" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                      No se encontraron productos
                    </p>
                  </div>
                ) : (
                  paginationExistencias.paginatedItems.map((p) => {
                    const stock = Number(p.stock_actual || 0);
                    const min = Number(p.stock_minimo || 0);
                    const barcode = codigosPorProducto.get(p.id);
                    const estado = stock <= 0 ? 'Agotado' : stock <= min ? 'Stock bajo' : 'Disponible';
                    const metaSalud = Math.max(min * 2, 10);
                    const porcentajeSalud = Math.min(100, Math.round((stock / metaSalud) * 100));

                    return (
                      <div key={`mob-${p.id}`} className="p-4 space-y-3">
                        <div className="flex items-start gap-3">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white p-1 overflow-hidden shadow-2xs dark:border-[#272948] dark:bg-[#181a33]">
                            {p.imagen_url ? (
                              <img
                                src={p.imagen_url}
                                alt={p.nombre}
                                className="h-full w-full object-contain"
                                onError={(e) => { e.currentTarget.style.display = 'none'; }}
                              />
                            ) : (
                              <Package size={22} className="text-slate-400" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-purple-400">
                                {p.categoria || 'Sin categoría'}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                                  estado === 'Disponible'
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                                    : estado === 'Stock bajo'
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                                }`}
                              >
                                <span className={`h-1.5 w-1.5 rounded-full ${
                                  estado === 'Disponible' ? 'bg-emerald-500' : estado === 'Stock bajo' ? 'bg-amber-500' : 'bg-rose-500'
                                }`} />
                                {estado}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                              {p.nombre}
                            </p>
                            {barcode && (
                              <p className="mt-0.5 text-[10px] font-mono text-slate-400 dark:text-slate-500">
                                {barcode}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-[#141529] p-2.5 text-xs">
                          <div>
                            <span className="text-[10px] text-slate-400 block">Stock actual</span>
                            <span className={`font-mono font-bold text-sm ${
                              stock <= 0 ? 'text-rose-600 dark:text-rose-400' : stock <= min ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-white'
                            }`}>
                              {stock.toLocaleString('es-PE', { maximumFractionDigits: 3 })} {p.unidad_base || 'UND'}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] text-slate-400 block">Stock mínimo</span>
                            <span className="font-mono font-medium text-slate-600 dark:text-slate-300 text-xs">
                              {min.toLocaleString('es-PE', { maximumFractionDigits: 3 })} {p.unidad_base || 'UND'}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden dark:bg-slate-800">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                stock <= 0 ? 'bg-rose-500 w-0' : stock <= min ? 'bg-amber-500' : 'bg-emerald-500'
                              }`}
                              style={{ width: `${porcentajeSalud}%` }}
                            />
                          </div>
                        </div>

                        {isAdmin && (
                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleAbrirAjuste(p.id)}
                              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:border-indigo-400 hover:text-indigo-600 dark:border-[#272948] dark:bg-[#141529] dark:text-slate-300"
                            >
                              <SlidersHorizontal size={12} />
                              <span>Ajustar stock</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSolicitarEliminar(p)}
                              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-[#272948] dark:bg-[#141529]"
                              aria-label={`Eliminar ${p.nombre}`}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* VISTA ESCRITORIO EN TABLA (HIDDEN MD:BLOCK) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50/70 dark:border-[#272948] dark:bg-[#141529]/60 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3.5 min-w-[260px]">Producto</th>
                      <th className="px-4 py-3.5">Categoría</th>
                      <th className="px-4 py-3.5 text-right font-bold">Stock Actual</th>
                      <th className="px-4 py-3.5 text-center">Unidad Base</th>
                      <th className="px-4 py-3.5 text-right font-bold">Stock Mínimo</th>
                      <th className="px-4 py-3.5 min-w-[150px]">Nivel visual</th>
                      <th className="px-4 py-3.5 text-center">Estado</th>
                      {isAdmin && <th className="px-4 py-3.5 text-right">Acción</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#272948]">
                    {cargando ? (
                      <tr>
                        <td colSpan={8} className="py-16 text-center text-slate-400 dark:text-slate-500">
                          <RefreshCw size={24} className="animate-spin mx-auto mb-2 text-indigo-600" />
                          <p className="font-medium text-xs">Consultando existencias en PostgreSQL...</p>
                        </td>
                      </tr>
                    ) : productosFiltrados.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-16 text-center text-slate-400 dark:text-slate-500">
                          <Boxes size={36} className="mx-auto mb-2 opacity-30" />
                          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            No se encontraron productos con estos criterios
                          </p>
                          <p className="text-xs text-slate-400 mt-1">
                            Prueba limpiando la búsqueda o cambiando el filtro de stock.
                          </p>
                        </td>
                      </tr>
                    ) : (
                      paginationExistencias.paginatedItems.map((p) => {
                        const stock = Number(p.stock_actual || 0);
                        const min = Number(p.stock_minimo || 0);
                        const barcode = codigosPorProducto.get(p.id);

                        // Estado visual
                        const estado =
                          stock <= 0 ? 'Agotado' : stock <= min ? 'Stock bajo' : 'Disponible';

                        // Cálculo del nivel visual respecto al mínimo
                        const metaSalud = Math.max(min * 2, 10);
                        const porcentajeSalud = Math.min(100, Math.round((stock / metaSalud) * 100));

                        return (
                          <tr
                            key={p.id}
                            className="transition hover:bg-slate-50/70 dark:hover:bg-[#141529]/40"
                          >
                            {/* 1. PRODUCTO: FOTOGRAFÍA, NOMBRE Y CÓDIGO DE BARRAS */}
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white p-0.5 overflow-hidden shadow-2xs dark:border-[#272948] dark:bg-[#181a33]">
                                  {p.imagen_url ? (
                                    <img
                                      src={p.imagen_url}
                                      alt={p.nombre}
                                      className="h-full w-full object-contain"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                      }}
                                    />
                                  ) : (
                                    <Package size={20} className="text-slate-400" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-xs sm:text-sm font-bold text-slate-900 dark:text-white" title={p.nombre}>
                                    {p.nombre}
                                  </p>
                                  {barcode ? (
                                    <div className="flex items-center gap-1 text-[11px] font-mono text-slate-400 dark:text-slate-500 mt-0.5">
                                      <ScanBarcode size={12} className="shrink-0" />
                                      <span>{barcode}</span>
                                    </div>
                                  ) : (
                                    <span className="text-[10px] text-slate-400 italic">Sin código</span>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* 2. CATEGORÍA */}
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                                {p.categoria || 'Sin categoría'}
                              </span>
                            </td>

                            {/* 3. STOCK ACTUAL */}
                            <td className="px-4 py-3 text-right">
                              <span
                                className={`font-mono font-bold text-sm ${
                                  stock <= 0
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : stock <= min
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {stock.toLocaleString('es-PE', { maximumFractionDigits: 3 })}
                              </span>
                            </td>

                            {/* 4. UNIDAD BASE */}
                            <td className="px-4 py-3 text-center">
                              <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 px-2 py-0.5 rounded-md">
                                {p.unidad_base || 'UND'}
                              </span>
                            </td>

                            {/* 5. STOCK MÍNIMO */}
                            <td className="px-4 py-3 text-right font-mono font-semibold text-slate-500 dark:text-slate-400">
                              {min.toLocaleString('es-PE', { maximumFractionDigits: 3 })}
                            </td>

                            {/* 6. NIVEL VISUAL DE EXISTENCIAS */}
                            <td className="px-4 py-3">
                              <div className="space-y-1">
                                <div className="flex items-center justify-between text-[10px] text-slate-400">
                                  <span>{stock <= 0 ? 'Sin stock' : `${stock} / mín: ${min}`}</span>
                                  <span className="font-mono">{porcentajeSalud}%</span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden dark:bg-slate-800">
                                  <div
                                    className={`h-full rounded-full transition-all duration-300 ${
                                      stock <= 0
                                        ? 'bg-rose-500 w-0'
                                        : stock <= min
                                        ? 'bg-amber-500'
                                        : 'bg-emerald-500'
                                    }`}
                                    style={{ width: `${porcentajeSalud}%` }}
                                  />
                                </div>
                              </div>
                            </td>

                            {/* 7. ESTADO */}
                            <td className="px-4 py-3 text-center">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                                  estado === 'Disponible'
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                                    : estado === 'Stock bajo'
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    estado === 'Disponible'
                                      ? 'bg-emerald-500'
                                      : estado === 'Stock bajo'
                                      ? 'bg-amber-500'
                                      : 'bg-rose-500'
                                  }`}
                                />
                                {estado}
                              </span>
                            </td>

                            {/* 8. ACCIÓN: BOTONES AJUSTAR Y ELIMINAR */}
                            {isAdmin && (
                              <td className="px-4 py-3 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleAbrirAjuste(p.id)}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-indigo-400 hover:text-indigo-600 dark:border-[#272948] dark:bg-[#141529] dark:text-slate-300 dark:hover:border-indigo-500 dark:hover:text-white active:scale-95 cursor-pointer"
                                    title="Ajustar existencias de este producto"
                                  >
                                    <SlidersHorizontal size={12} />
                                    <span>Ajustar</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleSolicitarEliminar(p)}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 shadow-2xs transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-[#272948] dark:bg-[#141529] dark:hover:border-rose-900/60 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 active:scale-95 cursor-pointer"
                                    title={`Eliminar ${p.nombre} del inventario`}
                                    aria-label={`Eliminar ${p.nombre}`}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* CONTROLES DE PAGINACIÓN DE EXISTENCIAS FÍSICAS */}
            <TablePagination
              page={paginationExistencias.page}
              totalPages={paginationExistencias.totalPages}
              totalItems={paginationExistencias.totalItems}
              pageSize={paginationExistencias.pageSize}
              onPageChange={paginationExistencias.setPage}
              onPageSizeChange={paginationExistencias.setPageSize}
              startIndex={paginationExistencias.startIndex}
              endIndex={paginationExistencias.endIndex}
              itemName="productos"
              disabled={cargando}
            />
          </div>
        )}

        {/* PESTAÑA 2: KARDEX / HISTORIAL DE MOVIMIENTOS */}
        {pestaña === 'movimientos' && (
          <div className="space-y-4">
            {/* BUSCADOR Y FILTROS DE KARDEX */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={busquedaKardex}
                  onChange={(e) => setBusquedaKardex(e.target.value)}
                  placeholder="Buscar en historial por producto, motivo o usuario..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-9 text-xs sm:text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100 dark:border-[#272948] dark:bg-[#141529] dark:text-white dark:focus:ring-indigo-950/60"
                />
                {busquedaKardex && (
                  <button
                    type="button"
                    onClick={() => setBusquedaKardex('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Filtro por tipo de movimiento */}
              <div className="flex items-center gap-1 rounded-2xl border border-slate-200 bg-slate-50/80 p-1 text-xs shrink-0 dark:border-[#272948] dark:bg-[#141529]">
                {[
                  { id: 'TODOS', label: 'Todos' },
                  { id: 'ENTRADA', label: 'Entradas' },
                  { id: 'SALIDA', label: 'Salidas' },
                  { id: 'AJUSTE', label: 'Ajustes' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFiltroTipoMov(t.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      filtroTipoMov === t.id
                        ? 'bg-white text-indigo-700 shadow-xs dark:bg-[#1f2142] dark:text-indigo-300'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* TABLA DE MOVIMIENTOS KARDEX */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs dark:border-[#272948] dark:bg-[#181a33]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50/70 dark:border-[#272948] dark:bg-[#141529]/60 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3.5 whitespace-nowrap">Fecha y hora</th>
                      <th className="px-4 py-3.5">Producto</th>
                      <th className="px-4 py-3.5 text-center">Tipo</th>
                      <th className="px-4 py-3.5">Motivo</th>
                      <th className="px-4 py-3.5 text-right font-bold">Cantidad</th>
                      <th className="px-4 py-3.5 text-center">Stock: Ant → Nuevo</th>
                      <th className="px-4 py-3.5">Responsable</th>
                      <th className="px-4 py-3.5 min-w-[200px]">Observaciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#272948]">
                    {cargando ? (
                      <tr>
                        <td colSpan={8} className="py-16 text-center text-slate-400">
                          <RefreshCw size={24} className="animate-spin mx-auto mb-2 text-indigo-600" />
                          <p className="text-xs">Cargando kardex de inventario...</p>
                        </td>
                      </tr>
                    ) : movimientosFiltrados.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-16 text-center text-slate-400">
                          <History size={36} className="mx-auto mb-2 opacity-30" />
                          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            No se encontraron movimientos registrados
                          </p>
                        </td>
                      </tr>
                    ) : (
                      paginationKardex.paginatedItems.map((m) => {
                        const esEntrada = m.tipo_movimiento === 'ENTRADA';
                        const esSalida = m.tipo_movimiento === 'SALIDA';

                        return (
                          <tr
                            key={m.id}
                            className="transition hover:bg-slate-50/70 dark:hover:bg-[#141529]/40"
                          >
                            <td className="px-4 py-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {new Date(m.creado_en).toLocaleString('es-PE', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>

                            <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                              {m.producto}
                            </td>

                            <td className="px-4 py-3 text-center">
                              <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                  esEntrada
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                                    : esSalida
                                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                                    : 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300'
                                }`}
                              >
                                {m.tipo_movimiento}
                              </span>
                            </td>

                            <td className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">
                              {m.motivo}
                            </td>

                            <td className="px-4 py-3 text-right font-mono font-bold">
                              <span
                                className={
                                  esEntrada
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : esSalida
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-slate-900 dark:text-white'
                                }
                              >
                                {esEntrada ? '+' : esSalida ? '-' : ''}
                                {Number(m.cantidad)} {m.unidad_base}
                              </span>
                            </td>

                            <td className="px-4 py-3 text-center font-mono text-[11px] text-slate-500">
                              <span>{Number(m.stock_anterior)}</span>
                              <span className="mx-1 text-slate-400">→</span>
                              <strong className="text-slate-800 dark:text-slate-200">
                                {Number(m.stock_nuevo)}
                              </strong>
                            </td>

                            <td className="px-4 py-3 text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {m.usuario}
                            </td>

                            <td className="px-4 py-3 text-slate-500 dark:text-slate-400 italic text-[11.5px]">
                              {m.observaciones || '—'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* CONTROLES DE PAGINACIÓN DE KARDEX */}
            <TablePagination
              page={paginationKardex.page}
              totalPages={paginationKardex.totalPages}
              totalItems={paginationKardex.totalItems}
              pageSize={paginationKardex.pageSize}
              onPageChange={paginationKardex.setPage}
              onPageSizeChange={paginationKardex.setPageSize}
              startIndex={paginationKardex.startIndex}
              endIndex={paginationKardex.endIndex}
              itemName="movimientos"
              disabled={cargando}
            />
          </div>
        )}
      </div>

      {/* MODAL REGISTRO DE PRODUCTO (REUTILIZA FORMULARIO EXISTENTE CON OPEN FOOD FACTS Y LOCAL) */}
      <RegistrarProductoModal
        isOpen={modalRegistroAbierto}
        onClose={() => setModalRegistroAbierto(false)}
        onSuccess={(nuevo) => {
          setPestaña('existencias');
          setBusqueda('');
          setFiltroCategoria('TODAS');
          setFiltroStock('todos');
          paginationExistencias.setPage(1);
          cargarDatos();
          const nombreProd = nuevo?.nombre || nuevo?.data?.nombre || 'nuevo';
          setMensajeExito(`Producto "${nombreProd}" registrado correctamente en inventario.`);
          setTimeout(() => setMensajeExito(''), 5000);
        }}
        codigoInicial={codigoInicialRegistro}
        categorias={categorias}
      />

      {/* MODAL AJUSTE DE STOCK */}
      <AjustarStockModal
        isOpen={modalAjusteAbierto}
        onClose={() => setModalAjusteAbierto(false)}
        onSuccess={(msg) => {
          cargarDatos();
          setMensajeExito(msg);
          setTimeout(() => setMensajeExito(''), 5000);
        }}
        productos={productos}
        productoInicialId={productoAjusteId}
      />

      {/* MODAL CONFIRMACIÓN DE ELIMINACIÓN DE PRODUCTO */}
      {productoAEliminar && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs transition"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !eliminando) setProductoAEliminar(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-[#272948] bg-white dark:bg-[#181a33] p-6 shadow-2xl transition space-y-5"
          >
            {/* Encabezado */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                  <Trash2 size={22} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Eliminar producto del inventario
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Confirmación de retiro de existencias
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setProductoAEliminar(null)}
                disabled={eliminando}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#202240] dark:hover:text-white transition disabled:opacity-40"
              >
                <X size={18} />
              </button>
            </div>

            {/* Error si ocurre */}
            {errorEliminar && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertTriangle size={15} className="shrink-0" />
                <span>{errorEliminar}</span>
              </div>
            )}

            {/* Ficha del producto a eliminar */}
            <div className="rounded-2xl border border-slate-100 dark:border-[#272948] bg-slate-50/70 dark:bg-[#141529]/60 p-4 space-y-2">
              <p className="text-xs text-slate-400 dark:text-slate-500 font-medium uppercase tracking-wider text-[10px]">
                Producto seleccionado
              </p>
              <h4 className="text-sm font-bold text-slate-800 dark:text-white">
                {productoAEliminar.nombre}
              </h4>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1 rounded-md bg-white dark:bg-[#181a33] px-2 py-0.5 border border-slate-200 dark:border-[#272948] text-[11px]">
                  Categoría: <strong>{productoAEliminar.categoria || 'Sin categoría'}</strong>
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-white dark:bg-[#181a33] px-2 py-0.5 border border-slate-200 dark:border-[#272948] text-[11px]">
                  Stock actual: <strong className="text-amber-600 dark:text-amber-400">{productoAEliminar.stock_actual} {productoAEliminar.unidad_base || 'UND'}</strong>
                </span>
              </div>
            </div>

            {/* Advertencia */}
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              ¿Estás seguro de que deseas eliminar este producto? Dejará de estar disponible en el inventario activo y en el punto de venta. Los movimientos previos en el Kardex se conservarán por seguridad contable.
            </p>

            {/* Botones de acción */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-[#272948]">
              <button
                type="button"
                disabled={eliminando}
                onClick={() => setProductoAEliminar(null)}
                className="rounded-xl border border-slate-200 dark:border-[#272948] bg-white dark:bg-[#141529] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#202240] transition disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                type="button"
                disabled={eliminando}
                onClick={handleConfirmarEliminar}
                className="flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-md hover:bg-rose-700 active:scale-95 transition disabled:opacity-50"
              >
                {eliminando ? (
                  <>
                    <RefreshCw size={13} className="animate-spin" />
                    <span>Eliminando...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={13} />
                    <span>Eliminar producto</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
