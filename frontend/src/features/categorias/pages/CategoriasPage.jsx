import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Tags,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  X,
  Layers,
  ShoppingBag,
  TrendingUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Pencil,
  ArrowRight,
  Filter,
  Check,
  Wheat,
  Droplets,
  Package,
  Milk,
  BottleWine,
  Cookie,
  Candy,
  Sparkles,
  Fish,
  UtensilsCrossed,
  Dog,
  Coffee,
  HeartPulse,
  Folder,
} from 'lucide-react';
import { categoriasService } from '../../../services/categoriasService';
import { productosService } from '../../../services/productosService';
import { useAuth } from '../../../hooks/useAuth';
import { usePagination } from '../../../hooks/usePagination';
import TablePagination from '../../../components/shared/TablePagination';
import CrearCategoriaModal from '../components/CrearCategoriaModal';
import EditarCategoriaModal from '../components/EditarCategoriaModal';
import VerProductosCategoriaModal from '../components/VerProductosCategoriaModal';

/**
 * Asigna un ícono de Lucide y un esquema de colores por familia de categoría
 */
function getCategoriaEstilo(nombreCategoria) {
  const c = String(nombreCategoria || '').toLowerCase().trim();

  if (c.includes('fideo') || c.includes('pasta')) {
    return {
      icono: UtensilsCrossed,
      bg: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400',
      border: 'border-amber-200/80 dark:border-amber-900/50',
    };
  }
  if (c.includes('aceite') || c.includes('condimento') || c.includes('vinagre') || c.includes('aderezo')) {
    return {
      icono: Droplets,
      bg: 'bg-yellow-50 dark:bg-yellow-950/40 text-yellow-600 dark:text-yellow-400',
      border: 'border-yellow-200/80 dark:border-yellow-900/50',
    };
  }
  if (c.includes('conserva') || c.includes('enlatado') || c.includes('atun') || c.includes('atún') || c.includes('pescado')) {
    return {
      icono: Fish,
      bg: 'bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400',
      border: 'border-teal-200/80 dark:border-teal-900/50',
    };
  }
  if (c.includes('bebida') || c.includes('gaseosa') || c.includes('agua') || c.includes('jugo') || c.includes('licor')) {
    return {
      icono: BottleWine,
      bg: 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400',
      border: 'border-blue-200/80 dark:border-blue-900/50',
    };
  }
  if (c.includes('lácteo') || c.includes('lacteo') || c.includes('leche') || c.includes('yogur') || c.includes('queso')) {
    return {
      icono: Milk,
      bg: 'bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400',
      border: 'border-sky-200/80 dark:border-sky-900/50',
    };
  }
  if (c.includes('galleta') || c.includes('snack') || c.includes('piqueo') || c.includes('papas')) {
    return {
      icono: Cookie,
      bg: 'bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400',
      border: 'border-orange-200/80 dark:border-orange-900/50',
    };
  }
  if (c.includes('golosina') || c.includes('chocolate') || c.includes('dulce') || c.includes('caramelo')) {
    return {
      icono: Candy,
      bg: 'bg-pink-50 dark:bg-pink-950/40 text-pink-600 dark:text-pink-400',
      border: 'border-pink-200/80 dark:border-pink-900/50',
    };
  }
  if (c.includes('pan') || c.includes('panadería') || c.includes('panaderia') || c.includes('tostada')) {
    return {
      icono: Wheat,
      bg: 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200',
      border: 'border-amber-200/80 dark:border-amber-900/50',
    };
  }
  if (c.includes('cereal') || c.includes('desayuno') || c.includes('avena') || c.includes('cafe') || c.includes('café')) {
    return {
      icono: Coffee,
      bg: 'bg-stone-100 dark:bg-stone-900 text-stone-700 dark:text-stone-300',
      border: 'border-stone-200/80 dark:border-stone-800',
    };
  }
  if (c.includes('embutido') || c.includes('refrigerado') || c.includes('jamon') || c.includes('jamón') || c.includes('salchicha')) {
    return {
      icono: Package,
      bg: 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400',
      border: 'border-rose-200/80 dark:border-rose-900/50',
    };
  }
  if (c.includes('limpieza') || c.includes('detergente') || c.includes('lejia') || c.includes('lejía')) {
    return {
      icono: Sparkles,
      bg: 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-600 dark:text-cyan-400',
      border: 'border-cyan-200/80 dark:border-cyan-900/50',
    };
  }
  if (c.includes('higiene') || c.includes('personal') || c.includes('shampoo') || c.includes('jabon') || c.includes('jabón')) {
    return {
      icono: HeartPulse,
      bg: 'bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400',
      border: 'border-purple-200/80 dark:border-purple-900/50',
    };
  }
  if (c.includes('mascota') || c.includes('perro') || c.includes('gato') || c.includes('pet')) {
    return {
      icono: Dog,
      bg: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400',
      border: 'border-emerald-200/80 dark:border-emerald-900/50',
    };
  }
  if (c.includes('abarrote') || c.includes('arroz') || c.includes('azucar') || c.includes('azúcar') || c.includes('menestra')) {
    return {
      icono: Wheat,
      bg: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400',
      border: 'border-indigo-200/80 dark:border-indigo-900/50',
    };
  }

  return {
    icono: Folder,
    bg: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400',
    border: 'border-indigo-200/80 dark:border-indigo-900/50',
  };
}

// Opciones de ordenamiento
const OPCIONES_ORDEN = [
  { id: 'AZ', etiqueta: 'Nombre A–Z' },
  { id: 'ZA', etiqueta: 'Nombre Z–A' },
  { id: 'MAS_PRODS', etiqueta: 'Más productos' },
  { id: 'MENOS_PRODS', etiqueta: 'Menos productos' },
];

// Opciones de filtro por productos
const OPCIONES_FILTRO = [
  { id: 'TODAS', etiqueta: 'Todas las categorías' },
  { id: 'CON_PRODS', etiqueta: 'Con productos' },
  { id: 'SIN_PRODS', etiqueta: 'Sin productos' },
];

export default function CategoriasPage() {
  const { isAdmin } = useAuth();
  const navigate = useNavigate();

  // Datos reales desde PostgreSQL
  const [categorias, setCategorias] = useState([]);
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [exitoMensaje, setExitoMensaje] = useState('');

  // Filtros y ordenamiento
  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('TODAS');
  const [orden, setOrden] = useState('AZ');

  // Menús desplegables
  const [menuFiltroAbierto, setMenuFiltroAbierto] = useState(false);
  const [menuOrdenAbierto, setMenuOrdenAbierto] = useState(false);
  const filtroRef = useRef(null);
  const ordenRef = useRef(null);

  // Modales
  const [modalCrearAbierto, setModalCrearAbierto] = useState(false);
  const [modalEditarAbierto, setModalEditarAbierto] = useState(false);
  const [modalVerProdsAbierto, setModalVerProdsAbierto] = useState(false);
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState(null);

  // Cerrar menús al hacer click afuera
  useEffect(() => {
    function clickAfuera(e) {
      if (filtroRef.current && !filtroRef.current.contains(e.target)) {
        setMenuFiltroAbierto(false);
      }
      if (ordenRef.current && !ordenRef.current.contains(e.target)) {
        setMenuOrdenAbierto(false);
      }
    }
    document.addEventListener('pointerdown', clickAfuera);
    return () => document.removeEventListener('pointerdown', clickAfuera);
  }, []);

  // Cargar categorías y productos desde PostgreSQL
  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const [catsData, prodsData] = await Promise.all([
        categoriasService.listar(),
        productosService.listar(),
      ]);
      setCategorias(Array.isArray(catsData) ? catsData : []);
      setProductos(Array.isArray(prodsData) ? prodsData : []);
    } catch (err) {
      console.error('Error al cargar categorías:', err);
      setError(err.message || 'Error al conectar con la base de datos PostgreSQL.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // Mapa de productos asociados por categoría (soporta tanto ID numérico/string como nombre)
  const productosPorCategoria = useMemo(() => {
    const mapaPorId = new Map();
    const mapaPorNombre = new Map();

    for (const prod of productos) {
      if (prod.categoria_id != null) {
        const idStr = String(prod.categoria_id);
        const idNum = Number(prod.categoria_id);
        if (!mapaPorId.has(idStr)) mapaPorId.set(idStr, []);
        if (!mapaPorId.has(idNum)) mapaPorId.set(idNum, []);
        mapaPorId.get(idStr).push(prod);
        if (idStr !== idNum) mapaPorId.get(idNum).push(prod);
      }
      if (prod.categoria) {
        const nom = String(prod.categoria).toLowerCase().trim();
        if (!mapaPorNombre.has(nom)) mapaPorNombre.set(nom, []);
        mapaPorNombre.get(nom).push(prod);
      }
    }

    return {
      obtener: (cat) => {
        if (!cat) return [];
        const porIdStr = mapaPorId.get(String(cat.id));
        if (porIdStr && porIdStr.length > 0) return porIdStr;
        const porIdNum = mapaPorId.get(Number(cat.id));
        if (porIdNum && porIdNum.length > 0) return porIdNum;
        if (cat.nombre) {
          const porNom = mapaPorNombre.get(String(cat.nombre).toLowerCase().trim());
          if (porNom && porNom.length > 0) return porNom;
        }
        return [];
      },
    };
  }, [productos]);

  // Cuatro métricas reales para las tarjetas superiores
  const totalCategorias = categorias.length;

  const categoriasConProductos = useMemo(() => {
    return categorias.filter((c) => productosPorCategoria.obtener(c).length > 0).length;
  }, [categorias, productosPorCategoria]);

  const totalProductos = productos.length;

  const categoriaMasUtilizada = useMemo(() => {
    if (!categorias.length) return null;
    let maxCat = null;
    let maxCount = -1;

    for (const c of categorias) {
      const prods = productosPorCategoria.obtener(c);
      if (prods.length > maxCount) {
        maxCount = prods.length;
        maxCat = { ...c, count: prods.length };
      }
    }

    return maxCat && maxCount > 0 ? maxCat : null;
  }, [categorias, productosPorCategoria]);

  // Filtrado y ordenamiento de categorías
  const categoriasProcesadas = useMemo(() => {
    const q = busqueda.toLowerCase().trim();

    const filtradas = categorias.filter((cat) => {
      const prods = productosPorCategoria.obtener(cat);
      const cant = prods.length;

      // Filtro por texto
      const coincideTexto =
        !q ||
        cat.nombre.toLowerCase().includes(q) ||
        (cat.descripcion && cat.descripcion.toLowerCase().includes(q));

      // Filtro por cantidad de productos
      const coincideTipo =
        filtroTipo === 'TODAS' ||
        (filtroTipo === 'CON_PRODS' && cant > 0) ||
        (filtroTipo === 'SIN_PRODS' && cant === 0);

      return coincideTexto && coincideTipo;
    });

    // Ordenamiento
    return filtradas.sort((a, b) => {
      const prodsA = productosPorCategoria.obtener(a).length;
      const prodsB = productosPorCategoria.obtener(b).length;

      if (orden === 'AZ') {
        return a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' });
      }
      if (orden === 'ZA') {
        return b.nombre.localeCompare(a.nombre, 'es', { sensitivity: 'base' });
      }
      if (orden === 'MAS_PRODS') {
        return prodsB - prodsA;
      }
      if (orden === 'MENOS_PRODS') {
        return prodsA - prodsB;
      }
      return 0;
    });
  }, [categorias, busqueda, filtroTipo, orden, productosPorCategoria]);

  // Paginación uniforme para Categorías
  const paginationCategorias = usePagination({
    items: categoriasProcesadas,
    storageKey: 'categorias',
    initialPageSize: 10,
  });

  const categoriasPaginadas = paginationCategorias.paginatedItems;

  useEffect(() => {
    paginationCategorias.resetPage();
  }, [busqueda, filtroTipo, orden]);

  // Manejador al crear categoría exitosamente
  const handleCategoriaCreada = (nueva) => {
    setExitoMensaje(`Categoría "${nueva.nombre}" registrada correctamente.`);
    cargarDatos();
    setTimeout(() => setExitoMensaje(''), 4000);
  };

  // Manejador al actualizar categoría exitosamente
  const handleCategoriaActualizada = (actualizada) => {
    setExitoMensaje(`Categoría "${actualizada.nombre}" actualizada correctamente.`);
    cargarDatos();
    setTimeout(() => setExitoMensaje(''), 4000);
  };

  // Abrir modal de productos
  const handleVerProductos = (cat) => {
    setCategoriaSeleccionada(cat);
    setModalVerProdsAbierto(true);
  };

  // Abrir modal de edición
  const handleEditar = (e, cat) => {
    e.stopPropagation();
    setCategoriaSeleccionada(cat);
    setModalEditarAbierto(true);
  };

  return (
    <div className="space-y-6 pb-12 text-slate-800 dark:text-slate-100">
      {/* 1. ENCABEZADO PRINCIPAL */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Categorías
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Organiza tus productos en categorías para un mejor control y búsqueda.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={cargarDatos}
            title="Actualizar datos desde PostgreSQL"
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-[#272948] dark:bg-[#181a33] dark:text-slate-200 dark:hover:bg-[#202240]"
          >
            <RefreshCw size={14} className={cargando ? 'animate-spin' : ''} />
            <span>Actualizar</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setModalCrearAbierto(true)}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md transition hover:bg-indigo-700 active:scale-95"
            >
              <Plus size={16} strokeWidth={2.5} />
              <span>+ Nueva categoría</span>
            </button>
          )}
        </div>
      </div>

      {/* MENSAJES DE ALERTA O ÉXITO */}
      {exitoMensaje && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 shadow-2xs">
          <CheckCircle2 size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span className="font-semibold">{exitoMensaje}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 shadow-2xs">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0 text-rose-600 dark:text-rose-400" />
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
        {/* Tarjeta 1: Total de categorías */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm dark:border-[#272948] dark:bg-[#181a33]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total de categorías
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Tags size={20} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {cargando ? '—' : totalCategorias}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
            Categorías registradas en base de datos
          </p>
        </div>

        {/* Tarjeta 2: Categorías con productos */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm dark:border-[#272948] dark:bg-[#181a33]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Categorías con productos
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <Layers size={20} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {cargando ? '—' : categoriasConProductos}
          </p>
          <p className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
            {totalCategorias > 0
              ? `${Math.round((categoriasConProductos / totalCategorias) * 100)}% de familias activas`
              : '0% activas'}
          </p>
        </div>

        {/* Tarjeta 3: Productos en catálogo */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm dark:border-[#272948] dark:bg-[#181a33]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Productos en catálogo
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
              <ShoppingBag size={20} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {cargando ? '—' : totalProductos}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
            Artículos base vinculados en PostgreSQL
          </p>
        </div>

        {/* Tarjeta 4: Categoría más utilizada */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm dark:border-[#272948] dark:bg-[#181a33]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Categoría más utilizada
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
              <TrendingUp size={20} />
            </div>
          </div>
          <p className="mt-2 truncate text-xl font-bold tracking-tight text-slate-900 dark:text-white" title={categoriaMasUtilizada?.nombre}>
            {cargando ? '—' : categoriaMasUtilizada ? categoriaMasUtilizada.nombre : 'Sin productos'}
          </p>
          <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400 font-medium">
            {categoriaMasUtilizada
              ? `${categoriaMasUtilizada.count} productos registrados`
              : 'Registra artículos para este indicador'}
          </p>
        </div>
      </div>

      {/* 3. BARRA DE HERRAMIENTAS: BÚSQUEDA Y FILTROS */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs dark:border-[#272948] dark:bg-[#181a33] sm:flex-row sm:items-center">
        {/* Campo de búsqueda */}
        <div className="relative flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar categoría por nombre o descripción..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-9 text-xs sm:text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100 dark:border-[#272948] dark:bg-[#141529] dark:text-white dark:focus:ring-indigo-950/60"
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

        {/* Filtro: Todas / Con productos / Sin productos */}
        <div className="relative shrink-0" ref={filtroRef}>
          <button
            type="button"
            onClick={() => setMenuFiltroAbierto((prev) => !prev)}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-[#272948] dark:bg-[#141529] dark:text-slate-200 dark:hover:bg-[#1c1e38]"
          >
            <Filter size={14} className="text-slate-400" />
            <span>
              {OPCIONES_FILTRO.find((f) => f.id === filtroTipo)?.etiqueta}
            </span>
            <ChevronDown size={14} className="text-slate-400" />
          </button>

          {menuFiltroAbierto && (
            <div className="absolute right-0 top-full z-30 mt-1.5 w-48 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1 shadow-xl dark:border-[#272948] dark:bg-[#181a33]">
              {OPCIONES_FILTRO.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setFiltroTipo(f.id);
                    setMenuFiltroAbierto(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs transition ${
                    filtroTipo === f.id
                      ? 'bg-indigo-50 font-bold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                      : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <span>{f.etiqueta}</span>
                  {filtroTipo === f.id && <Check size={13} className="text-indigo-600 dark:text-indigo-400" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Selector de ordenamiento */}
        <div className="relative shrink-0" ref={ordenRef}>
          <button
            type="button"
            onClick={() => setMenuOrdenAbierto((prev) => !prev)}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-[#272948] dark:bg-[#141529] dark:text-slate-200 dark:hover:bg-[#1c1e38]"
          >
            <span>Orden:</span>
            <span className="text-indigo-600 dark:text-indigo-400">
              {OPCIONES_ORDEN.find((o) => o.id === orden)?.etiqueta}
            </span>
            <ChevronDown size={14} className="text-slate-400" />
          </button>

          {menuOrdenAbierto && (
            <div className="absolute right-0 top-full z-30 mt-1.5 w-44 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1 shadow-xl dark:border-[#272948] dark:bg-[#181a33]">
              {OPCIONES_ORDEN.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    setOrden(o.id);
                    setMenuOrdenAbierto(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs transition ${
                    orden === o.id
                      ? 'bg-indigo-50 font-bold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                      : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <span>{o.etiqueta}</span>
                  {orden === o.id && <Check size={13} className="text-indigo-600 dark:text-indigo-400" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 4. CUADRÍCULA DE TARJETAS DE CATEGORÍAS (4 COLS EN DESKTOP, 2 EN TABLET, 1 EN MÓVIL) */}
      {cargando ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="animate-pulse rounded-3xl border border-slate-200/80 bg-white p-5 space-y-4 dark:border-[#272948] dark:bg-[#181a33]"
            >
              <div className="flex items-center justify-between">
                <div className="h-12 w-12 rounded-2xl bg-slate-100 dark:bg-slate-800" />
                <div className="h-5 w-16 rounded-full bg-slate-100 dark:bg-slate-800" />
              </div>
              <div className="space-y-2">
                <div className="h-4 w-3/4 rounded bg-slate-100 dark:bg-slate-800" />
                <div className="h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-800" />
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-[#272948] flex justify-between">
                <div className="h-4 w-20 rounded bg-slate-100 dark:bg-slate-800" />
                <div className="h-4 w-6 rounded bg-slate-100 dark:bg-slate-800" />
              </div>
            </div>
          ))}
        </div>
      ) : categoriasProcesadas.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-[#272948] dark:bg-[#181a33]">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400 mb-3">
            <Tags size={28} />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-white">
            No se encontraron categorías
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm">
            {busqueda || filtroTipo !== 'TODAS'
              ? 'Prueba modificando los términos de búsqueda o limpiando los filtros seleccionados.'
              : 'Aún no tienes categorías registradas en la base de datos.'}
          </p>
          {(busqueda || filtroTipo !== 'TODAS') && (
            <button
              type="button"
              onClick={() => {
                setBusqueda('');
                setFiltroTipo('TODAS');
              }}
              className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#272948] dark:bg-[#141529] dark:text-slate-300"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categoriasPaginadas.map((cat) => {
            const estilo = getCategoriaEstilo(cat.nombre);
            const Icono = estilo.icono;
            const prods = productosPorCategoria.obtener(cat);
            const cant = prods.length;
            const esActiva = cat.activo !== false;

            return (
              <div
                key={cat.id}
                onClick={() => handleVerProductos(cat)}
                className="group relative flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md cursor-pointer dark:border-[#272948] dark:bg-[#181a33] dark:hover:border-indigo-800/80"
              >
                {/* PARTE SUPERIOR: ÍCONO, ESTADO Y BOTÓN EDITAR */}
                <div>
                  <div className="flex items-center justify-between">
                    <div className={`flex h-12 w-12 items-center justify-center rounded-2xl shadow-2xs transition group-hover:scale-105 ${estilo.bg}`}>
                      <Icono size={24} strokeWidth={2} />
                    </div>

                    <div className="flex items-center gap-1.5">
                      {/* Estado activo de la categoría */}
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          esActiva
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {esActiva ? 'Activa' : 'Inactiva'}
                      </span>

                      {/* Botón lápiz para editar */}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={(e) => handleEditar(e, cat)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-[#202240] dark:hover:text-indigo-400 transition"
                          title="Consultar y editar categoría"
                        >
                          <Pencil size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* NOMBRE Y DESCRIPCIÓN */}
                  <div className="mt-4">
                    <h3
                      className="text-base font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition truncate"
                      title={cat.nombre}
                    >
                      {cat.nombre}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400 min-h-[32px]">
                      {cat.descripcion || 'Sin descripción adicional registrada.'}
                    </p>
                  </div>
                </div>

                {/* PARTE INFERIOR: CANTIDAD DE PRODUCTOS Y FLECHA PARA CONSULTAR */}
                <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-[#272948] flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 dark:bg-[#141529] px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <Layers size={13} className="text-slate-400" />
                    <span>
                      {cant} {cant === 1 ? 'producto' : 'productos'}
                    </span>
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleVerProductos(cat);
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-50 text-slate-400 hover:bg-indigo-600 hover:text-white dark:bg-[#141529] dark:hover:bg-indigo-600 dark:hover:text-white transition shadow-2xs"
                    title="Ver productos de esta categoría"
                  >
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. CONTROLES DE PAGINACIÓN */}
      <TablePagination
        page={paginationCategorias.page}
        totalPages={paginationCategorias.totalPages}
        totalItems={paginationCategorias.totalItems}
        pageSize={paginationCategorias.pageSize}
        onPageChange={paginationCategorias.setPage}
        onPageSizeChange={paginationCategorias.setPageSize}
        startIndex={paginationCategorias.startIndex}
        endIndex={paginationCategorias.endIndex}
        itemName="categorías"
        disabled={cargando}
      />

      {/* MODAL NUEVA CATEGORÍA */}
      {modalCrearAbierto && (
        <CrearCategoriaModal
          isOpen={modalCrearAbierto}
          onClose={() => setModalCrearAbierto(false)}
          onSuccess={handleCategoriaCreada}
          categoriasExistentes={categorias}
        />
      )}

      {/* MODAL EDITAR CATEGORÍA */}
      {modalEditarAbierto && categoriaSeleccionada && (
        <EditarCategoriaModal
          isOpen={modalEditarAbierto}
          onClose={() => {
            setModalEditarAbierto(false);
            setCategoriaSeleccionada(null);
          }}
          onSuccess={handleCategoriaActualizada}
          categoria={categoriaSeleccionada}
          cantidadProductos={productosPorCategoria.obtener(categoriaSeleccionada).length}
          categoriasExistentes={categorias}
        />
      )}

      {/* MODAL VER PRODUCTOS DE LA CATEGORÍA */}
      {modalVerProdsAbierto && categoriaSeleccionada && (
        <VerProductosCategoriaModal
          isOpen={modalVerProdsAbierto}
          onClose={() => {
            setModalVerProdsAbierto(false);
            setCategoriaSeleccionada(null);
          }}
          categoria={categoriaSeleccionada}
          productos={productosPorCategoria.obtener(categoriaSeleccionada)}
        />
      )}
    </div>
  );
}
