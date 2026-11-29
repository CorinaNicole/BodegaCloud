import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Package,
  Layers,
  Tags,
  Search,
  RefreshCw,
  X,
  ScanBarcode,
  Pencil,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Filter,
  Check,
  ChevronDown,
  Trash2,
  Download,
  Camera,
} from "lucide-react";
import { productosService } from "../../../services/productosService";
import { presentacionesService } from "../../../services/presentacionesService";
import { categoriasService } from "../../../services/categoriasService";
import { useAuth } from "../../../hooks/useAuth";
import { usePagination } from "../../../hooks/usePagination";
import TablePagination from "../../../components/shared/TablePagination";
import EditarProductoModal from "../components/EditarProductoModal";
import BarcodeScannerModal from "../../../components/shared/BarcodeScannerModal";
import { exportarProductosExcel } from "../../../utils/excelExport";

const soles = (valor) =>
  `S/ ${Number(valor || 0).toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

// Selector bonito tipo dropdown con buscador y checkmarks
function MenuFiltro({
  icono: Icono,
  etiqueta,
  valorSeleccionado,
  opciones,
  onSeleccionar,
  abierto,
  onToggle,
  ancho = "w-52",
}) {
  return (
    <div className={`relative ${ancho}`}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={abierto}
        className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl border bg-surface px-3 text-xs font-medium transition shadow-2xs ${
          abierto
            ? "border-indigo-500 text-indigo-600 ring-2 ring-indigo-500/10 dark:border-indigo-400 dark:text-indigo-400"
            : "border-slate-200 text-slate-700 hover:border-slate-300 dark:border-border dark:text-text-secondary dark:hover:border-slate-600"
        }`}
      >
        <span className="flex items-center gap-2 truncate">
          <Icono size={14} className="shrink-0 text-slate-400 dark:text-text-secondary" />
          <span className="truncate">
            {etiqueta}: {valorSeleccionado}
          </span>
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 text-slate-400 transition-transform ${
            abierto ? "rotate-180" : ""
          }`}
        />
      </button>

      {abierto && (
        <div className="absolute left-0 top-[calc(100%+6px)] z-30 min-w-full overflow-hidden rounded-xl border border-slate-200 bg-surface p-1.5 shadow-xl dark:border-border dark:bg-slate-900">
          <div className="max-h-60 overflow-y-auto">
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
                  <span className="truncate">{op.etiqueta}</span>
                  {activo && (
                    <Check size={14} className="shrink-0 text-indigo-600 dark:text-indigo-400" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProductosPage() {
  const { isAdmin } = useAuth();

  // Pestaña activa: 'productos' o 'presentaciones'
  const [pestaña, setPestaña] = useState("productos");

  // Datos desde PostgreSQL
  const [productos, setProductos] = useState([]);
  const [presentaciones, setPresentaciones] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [mensajeExito, setMensajeExito] = useState("");

  const [searchParams] = useSearchParams();
  const categoriaParam = searchParams.get("categoria");

  // Filtros bonitos
  const [busqueda, setBusqueda] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState(categoriaParam || "TODAS");
  const [filtroEstado, setFiltroEstado] = useState("TODOS");
  const [menuActivo, setMenuActivo] = useState(null);

  useEffect(() => {
    const cat = searchParams.get("categoria");
    if (cat) {
      setFiltroCategoria(cat);
    }
  }, [searchParams]);

  // Modal de Edición
  const [modalEdicionAbierto, setModalEdicionAbierto] = useState(false);
  const [productoAEditar, setProductoAEditar] = useState(null);

  // Modal de Eliminación
  const [modalEliminarAbierto, setModalEliminarAbierto] = useState(false);
  const [productoAEliminar, setProductoAEliminar] = useState(null);
  const [eliminandoDefinitivo, setEliminandoDefinitivo] = useState(true);
  const [eliminando, setEliminando] = useState(false);
  const [purgando, setPurgando] = useState(false);

  // Exportación a Excel
  const [exportandoExcel, setExportandoExcel] = useState(false);
  const [escanerModalAbierto, setEscanerModalAbierto] = useState(false);

  // Callback al escanear un código de barras con la cámara
  const handleCodigoEscaneado = (codigo) => {
    if (!codigo) return;
    setBusqueda(codigo);
    setPestaña("presentaciones");
    setMensajeExito(`Búsqueda aplicada para código de barras: ${codigo}`);
    setTimeout(() => setMensajeExito(""), 4000);
  };

  // Cargar datos
  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const [prodsData, presData, catData] = await Promise.all([
        productosService.listar(),
        presentacionesService.listar(),
        categoriasService.listar(),
      ]);
      setProductos(Array.isArray(prodsData) ? prodsData : []);
      setPresentaciones(Array.isArray(presData) ? presData : []);
      setCategorias(Array.isArray(catData) ? catData : []);
    } catch (err) {
      console.error("Error al cargar catálogo de productos:", err);
      setError(err.message || "Error al consultar el catálogo de productos");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // Cerrar menús desplegables al presionar Escape o hacer click fuera
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === "Escape") {
        setMenuActivo(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Mapa de presentaciones por producto_id para cálculo de precios
  const presentacionesPorProducto = useMemo(() => {
    const mapa = new Map();
    presentaciones.forEach((pr) => {
      const lista = mapa.get(pr.producto_id) || [];
      lista.push(pr);
      mapa.set(pr.producto_id, lista);
    });
    return mapa;
  }, [presentaciones]);

  // Filtrado de Productos Base
  const productosFiltrados = useMemo(() => {
    return productos.filter((p) => {
      const q = busqueda.toLowerCase().trim();
      const presentacionesDelProd = presentacionesPorProducto.get(p.id) || [];

      // Búsqueda en nombre, categoría, y códigos de barra de sus presentaciones
      const coincideTexto =
        !q ||
        p.nombre?.toLowerCase().includes(q) ||
        p.categoria?.toLowerCase().includes(q) ||
        presentacionesDelProd.some((pr) =>
          pr.codigo_barras?.toLowerCase().includes(q)
        );

      // Filtro de categoría
      const coincideCat =
        filtroCategoria === "TODAS" ||
        String(p.categoria_id) === String(filtroCategoria) ||
        p.categoria === filtroCategoria;

      // Filtro de estado
      const coincideEstado =
        filtroEstado === "TODOS" ||
        (filtroEstado === "ACTIVOS" && p.activo !== false) ||
        (filtroEstado === "INACTIVOS" && p.activo === false);

      return coincideTexto && coincideCat && coincideEstado;
    });
  }, [productos, busqueda, filtroCategoria, filtroEstado, presentacionesPorProducto]);

  // Filtrado de Presentaciones y Precios
  const presentacionesFiltradas = useMemo(() => {
    return presentaciones.filter((pr) => {
      const q = busqueda.toLowerCase().trim();
      const coincideTexto =
        !q ||
        pr.nombre?.toLowerCase().includes(q) ||
        pr.producto?.toLowerCase().includes(q) ||
        pr.codigo_barras?.toLowerCase().includes(q);

      const coincideEstado =
        filtroEstado === "TODOS" ||
        (filtroEstado === "ACTIVOS" && pr.activo !== false) ||
        (filtroEstado === "INACTIVOS" && pr.activo === false);

      return coincideTexto && coincideEstado;
    });
  }, [presentaciones, busqueda, filtroEstado]);

  // Paginación uniforme para Productos Base
  const paginationProductos = usePagination({
    items: productosFiltrados,
    storageKey: "catalogo_productos",
    initialPageSize: 10,
  });

  // Paginación uniforme para Presentaciones Comerciales
  const paginationPresentaciones = usePagination({
    items: presentacionesFiltradas,
    storageKey: "catalogo_presentaciones",
    initialPageSize: 10,
  });

  // Regresar automáticamente a la primera página al cambiar filtros o búsqueda
  useEffect(() => {
    paginationProductos.resetPage();
  }, [busqueda, filtroCategoria, filtroEstado]);

  useEffect(() => {
    paginationPresentaciones.resetPage();
  }, [busqueda, filtroEstado]);

  // Cálculo de métricas superiores
  const totalProductos = productos.length;
  const categoriasActivas = categorias.length;
  const totalPresentaciones = presentaciones.length;

  const inactivosCount = useMemo(() => {
    return productos.filter((p) => p.activo === false).length;
  }, [productos]);

  const handleAbrirEdicion = (producto) => {
    setProductoAEditar(producto);
    setModalEdicionAbierto(true);
  };

  const handleSolicitarEliminar = (producto) => {
    setProductoAEliminar(producto);
    setEliminandoDefinitivo(true);
    setModalEliminarAbierto(true);
  };

  const handleConfirmarEliminar = async () => {
    if (!productoAEliminar) return;
    setEliminando(true);
    try {
      await productosService.eliminar(productoAEliminar.id, eliminandoDefinitivo);
      setMensajeExito(
        eliminandoDefinitivo
          ? `«${productoAEliminar.nombre}» fue eliminado definitivamente de la base de datos.`
          : `«${productoAEliminar.nombre}» fue dado de baja correctamente.`
      );
      setModalEliminarAbierto(false);
      setProductoAEliminar(null);
      await cargarDatos();
      setTimeout(() => setMensajeExito(""), 5000);
    } catch (err) {
      console.error("Error al eliminar producto:", err);
      setError(err.message || "No se pudo eliminar el producto");
    } finally {
      setEliminando(false);
    }
  };

  const handlePurgarInactivos = async () => {
    if (
      !window.confirm(
        `¿Confirmas que deseas borrar definitivamente los ${inactivosCount} productos inactivos de la base de datos? Esta acción es irreversible.`
      )
    ) {
      return;
    }
    setPurgando(true);
    try {
      const res = await productosService.purgarInactivos();
      setMensajeExito(
        res?.message || `Se eliminaron definitivamente ${inactivosCount} productos inactivos.`
      );
      await cargarDatos();
      setTimeout(() => setMensajeExito(""), 5000);
    } catch (err) {
      console.error("Error al purgar inactivos:", err);
      setError(err.message || "Error al purgar productos inactivos");
    } finally {
      setPurgando(false);
    }
  };

  // Etiqueta legible de categoría seleccionada
  const etiquetaCategoriaSeleccionada = useMemo(() => {
    if (filtroCategoria === "TODAS") return "Todas";
    const cat = categorias.find((c) => String(c.id) === String(filtroCategoria));
    return cat ? cat.nombre : "Todas";
  }, [filtroCategoria, categorias]);

  const handleExportarExcel = async () => {
    if (!presentacionesFiltradas.length && !productosFiltrados.length) {
      setError("No hay productos para exportar con los filtros seleccionados.");
      return;
    }

    setExportandoExcel(true);
    try {
      await exportarProductosExcel({
        productos: productosFiltrados,
        presentaciones: presentacionesFiltradas,
        filtros: {
          busqueda: busqueda || null,
          categoria: filtroCategoria !== "TODAS" ? etiquetaCategoriaSeleccionada : null,
          estado: filtroEstado !== "TODOS" ? filtroEstado : null,
        },
        usuario: "Laura Marcelo",
      });
    } catch (err) {
      console.error("Error al exportar catálogo de productos a Excel:", err);
      setError(err.message || "Error al generar la exportación de productos.");
    } finally {
      setExportandoExcel(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 text-slate-800 dark:text-text-primary">
      {/* 1. ENCABEZADO PRINCIPAL */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Catálogo de Productos
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-text-secondary">
            Administra tus artículos, precios y presentaciones de venta.
          </p>
        </div>

        {/* Acciones superiores: Actualizar, Exportar Excel y Limpiar Inactivos */}
        <div className="flex items-center gap-2.5">
          {isAdmin && inactivosCount > 0 && (
            <button
              type="button"
              onClick={handlePurgarInactivos}
              disabled={purgando || cargando}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 shadow-2xs transition hover:bg-rose-100 hover:border-rose-300 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 active:scale-95 disabled:opacity-50"
              title="Borrar definitivamente todos los productos inactivos de la base de datos"
            >
              {purgando ? (
                <Loader2 size={14} className="animate-spin text-rose-600" />
              ) : (
                <Trash2 size={14} className="text-rose-600 dark:text-rose-400" />
              )}
              <span>Borrar {inactivosCount} inactivos</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportarExcel}
            disabled={exportandoExcel || cargando || presentacionesFiltradas.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition disabled:opacity-50"
            title="Descargar catálogo de presentaciones comerciales en formato Excel (.xlsx)"
          >
            {exportandoExcel ? (
              <Loader2 size={14} className="animate-spin text-emerald-600" />
            ) : (
              <Download size={14} className="text-emerald-600 dark:text-emerald-400" />
            )}
            <span>{exportandoExcel ? "Generando..." : "Descargar Excel"}</span>
          </button>

          <button
            type="button"
            onClick={cargarDatos}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-surface px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-border dark:text-text-secondary dark:hover:bg-slate-800 active:scale-95"
          >
            <RefreshCw size={14} className={cargando ? "animate-spin" : ""} />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      {/* MENSAJES DE NOTIFICACIÓN */}
      {mensajeExito && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
          <span>{mensajeExito}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={cargarDatos}
            className="font-semibold underline hover:no-underline"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* 2. INDICADORES DEL CATÁLOGO (3 TARJETAS HORIZONTALES) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Tarjeta 1: Total de productos */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-surface p-5 shadow-xs transition dark:border-border dark:bg-slate-900">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <Package size={24} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-500 dark:text-text-secondary">
              Total de productos
            </p>
            <h3 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {totalProductos}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-text-secondary">
              Artículos base registrados en base de datos
            </p>
          </div>
        </div>

        {/* Tarjeta 2: Categorías activas */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-surface p-5 shadow-xs transition dark:border-border dark:bg-slate-900">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400">
            <Tags size={24} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-500 dark:text-text-secondary">
              Categorías activas
            </p>
            <h3 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {categoriasActivas}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-text-secondary">
              Clasificación de minimarket y abarrotes
            </p>
          </div>
        </div>

        {/* Tarjeta 3: Total de presentaciones comerciales */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-surface p-5 shadow-xs transition dark:border-border dark:bg-slate-900">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
            <ScanBarcode size={24} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-500 dark:text-text-secondary">
              Total de presentaciones
            </p>
            <h3 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {totalPresentaciones}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-text-secondary">
              Formatos de venta con precios al público
            </p>
          </div>
        </div>
      </div>

      {/* 3. PESTAÑAS (PRODUCTOS BASE Y PRESENTACIONES) */}
      <div className="flex border-b border-slate-200 dark:border-border gap-6 text-xs">
        <button
          type="button"
          onClick={() => {
            setPestaña("productos");
            setMenuActivo(null);
          }}
          className={`flex items-center gap-2 pb-3 font-semibold transition border-b-2 ${
            pestaña === "productos"
              ? "border-indigo-600 text-indigo-700 dark:border-indigo-400 dark:text-indigo-300"
              : "border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-text-primary"
          }`}
        >
          <Package size={15} />
          <span>Productos base ({productos.length})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setPestaña("presentaciones");
            setMenuActivo(null);
          }}
          className={`flex items-center gap-2 pb-3 font-semibold transition border-b-2 ${
            pestaña === "presentaciones"
              ? "border-indigo-600 text-indigo-700 dark:border-indigo-400 dark:text-indigo-300"
              : "border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-text-primary"
          }`}
        >
          <ScanBarcode size={15} />
          <span>Presentaciones y precios ({presentaciones.length})</span>
        </button>
      </div>

      {/* 4. BARRA DE HERRAMIENTAS CON SELECTS BONITOS */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Buscador */}
        <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-surface px-3 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/10 dark:border-border dark:bg-slate-900">
          <Search size={15} className="shrink-0 text-slate-400 dark:text-text-secondary" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder={
              pestaña === "productos"
                ? "Buscar producto por nombre, categoría o código..."
                : "Buscar presentación por nombre, producto o código..."
            }
            className="h-10 min-w-0 flex-1 bg-transparent text-xs text-slate-800 placeholder:text-slate-400 outline-none dark:text-white dark:placeholder:text-text-secondary"
          />
          {busqueda && (
            <button
              type="button"
              onClick={() => setBusqueda("")}
              className="rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Botón Escanear con cámara del celular */}
        <button
          type="button"
          onClick={() => setEscanerModalAbierto(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-3.5 py-2.5 text-xs font-semibold text-white shadow-2xs transition active:scale-95 shrink-0"
          title="Abrir cámara del celular para escanear código de barras"
        >
          <Camera size={15} />
          <span className="hidden sm:inline">Escanear con cámara</span>
          <span className="sm:hidden">Escanear</span>
        </button>

        {/* Filtro Bonito por Categoría (en pestaña productos) */}
        {pestaña === "productos" && (
          <MenuFiltro
            icono={Tags}
            etiqueta="Categoría"
            valorSeleccionado={etiquetaCategoriaSeleccionada}
            opciones={[
              { valor: "TODAS", etiqueta: "Todas" },
              ...categorias.map((c) => ({
                valor: String(c.id),
                etiqueta: c.nombre,
              })),
            ]}
            abierto={menuActivo === "categoria"}
            onToggle={() => setMenuActivo(menuActivo === "categoria" ? null : "categoria")}
            onSeleccionar={(v) => {
              setFiltroCategoria(v);
              setMenuActivo(null);
            }}
            ancho="w-52"
          />
        )}

        {/* Filtro Bonito por Estado */}
        <MenuFiltro
          icono={Filter}
          etiqueta="Estado"
          valorSeleccionado={
            filtroEstado === "ACTIVOS"
              ? "Solo Activos"
              : filtroEstado === "INACTIVOS"
              ? "Solo Inactivos"
              : "Todos"
          }
          opciones={[
            { valor: "TODOS", etiqueta: "Todos" },
            { valor: "ACTIVOS", etiqueta: "Solo Activos" },
            { valor: "INACTIVOS", etiqueta: "Solo Inactivos" },
          ]}
          abierto={menuActivo === "estado"}
          onToggle={() => setMenuActivo(menuActivo === "estado" ? null : "estado")}
          onSeleccionar={(v) => {
            setFiltroEstado(v);
            setMenuActivo(null);
          }}
          ancho="w-44"
        />
      </div>

      {/* 5. TABLAS DE CATÁLOGO */}
      {pestaña === "productos" ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-surface shadow-xs dark:border-border dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/80 font-medium text-slate-500 dark:border-border dark:bg-slate-800/50 dark:text-text-secondary">
                <tr>
                  <th className="px-4 py-3.5 w-16">Foto</th>
                  <th className="px-4 py-3.5">Nombre del producto</th>
                  <th className="px-4 py-3.5">Categoría</th>
                  <th className="px-4 py-3.5 text-right">Precio de venta</th>
                  <th className="px-4 py-3.5 text-center">Costo</th>
                  <th className="px-4 py-3.5 text-center">Presentaciones</th>
                  <th className="px-4 py-3.5 text-center">Estado</th>
                  <th className="px-4 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-border">
                {cargando ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-16 text-center text-slate-500 dark:text-text-secondary">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Loader2 size={24} className="animate-spin text-indigo-600 dark:text-indigo-400" />
                        <p className="font-medium">Cargando productos del catálogo...</p>
                      </div>
                    </td>
                  </tr>
                ) : productosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-16 text-center text-slate-400 dark:text-text-secondary">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Package size={32} className="text-slate-300 dark:text-slate-600" />
                        <p className="font-medium text-slate-600 dark:text-text-secondary">
                          No se encontraron productos en el catálogo
                        </p>
                        <p className="text-xs">
                          Prueba cambiando el término de búsqueda o selecciona otra categoría.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginationProductos.paginatedItems.map((p) => {
                    const presList = presentacionesPorProducto.get(p.id) || [];
                    const cantPres = presList.length;

                    // Cálculo del precio de venta según presentaciones
                    let precioTexto = "—";
                    if (cantPres === 1) {
                      precioTexto = soles(presList[0].precio_venta);
                    } else if (cantPres > 1) {
                      const precios = presList.map((pr) => Number(pr.precio_venta || 0));
                      const min = Math.min(...precios);
                      const max = Math.max(...precios);
                      precioTexto =
                        min === max
                          ? soles(min)
                          : `${soles(min)} – ${soles(max)}`;
                    }

                    const esActivo = p.activo !== false;

                    return (
                      <tr
                        key={p.id}
                        className="transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        {/* Fotografía */}
                        <td className="px-4 py-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-0.5 shadow-2xs dark:border-border dark:bg-slate-800">
                            {p.imagen_url ? (
                              <img
                                src={p.imagen_url}
                                alt={p.nombre}
                                className="h-full w-full object-contain"
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                }}
                              />
                            ) : (
                              <Package size={20} className="text-slate-400" />
                            )}
                          </div>
                        </td>

                        {/* Nombre del producto */}
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {p.nombre}
                          </div>
                          <div className="text-[11px] text-slate-400 dark:text-text-secondary">
                            Unidad base: <span className="font-mono">{p.unidad_base || "UND"}</span>
                          </div>
                        </td>

                        {/* Categoría */}
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {p.categoria || "Sin categoría"}
                          </span>
                        </td>

                        {/* Precio de venta */}
                        <td className="px-4 py-3 text-right">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {precioTexto}
                          </span>
                        </td>

                        {/* Costo (Con alta visibilidad y contraste) */}
                        <td className="px-4 py-3 text-center">
                          {p.costo_unitario != null && Number(p.costo_unitario) > 0 ? (
                            <span className="font-bold text-slate-900 dark:text-white">
                              {soles(p.costo_unitario)}
                            </span>
                          ) : (
                            <span
                              title="El costo se calcula a partir de las compras registradas a proveedores"
                              className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:border-border dark:bg-slate-800 dark:text-slate-300 shadow-2xs"
                            >
                              S/ —
                            </span>
                          )}
                        </td>

                        {/* Presentaciones comerciales */}
                        <td className="px-4 py-3 text-center">
                          <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                            <Layers size={12} />
                            <span>
                              {cantPres} {cantPres === 1 ? "presentación" : "presentaciones"}
                            </span>
                          </span>
                        </td>

                        {/* Estado */}
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                              esActivo
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                esActivo ? "bg-emerald-500" : "bg-slate-400"
                              }`}
                            />
                            {esActivo ? "Activo" : "Inactivo"}
                          </span>
                        </td>

                        {/* Acciones: Editar y Eliminar */}
                        <td className="px-4 py-3 text-right">
                          {isAdmin && (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleAbrirEdicion(p)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-surface px-2.5 py-1.5 text-xs font-semibold text-indigo-600 transition hover:border-indigo-300 hover:bg-indigo-50 active:scale-95 dark:border-border dark:text-indigo-400 dark:hover:bg-indigo-950/60"
                                title={`Editar ${p.nombre}`}
                              >
                                <Pencil size={13} />
                                <span>Editar</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleSolicitarEliminar(p)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-surface text-slate-400 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-border dark:hover:border-rose-900/60 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 active:scale-95"
                                title={`Eliminar ${p.nombre} de la base de datos`}
                                aria-label={`Eliminar ${p.nombre}`}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <TablePagination
            page={paginationProductos.page}
            totalPages={paginationProductos.totalPages}
            totalItems={paginationProductos.totalItems}
            pageSize={paginationProductos.pageSize}
            onPageChange={paginationProductos.setPage}
            onPageSizeChange={paginationProductos.setPageSize}
            startIndex={paginationProductos.startIndex}
            endIndex={paginationProductos.endIndex}
            itemName="productos"
            disabled={cargando}
          />
        </section>
      ) : (
        /* PESTAÑA: PRESENTACIONES Y PRECIOS */
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-surface shadow-xs dark:border-border dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/80 font-medium text-slate-500 dark:border-border dark:bg-slate-800/50 dark:text-text-secondary">
                <tr>
                  <th className="px-4 py-3.5">Código de barras</th>
                  <th className="px-4 py-3.5">Presentación comercial</th>
                  <th className="px-4 py-3.5">Producto base asociado</th>
                  <th className="px-4 py-3.5 text-center">Factor conv.</th>
                  <th className="px-4 py-3.5 text-right">Precio de venta</th>
                  <th className="px-4 py-3.5 text-center">Estado</th>
                  <th className="px-4 py-3.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-border">
                {cargando ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-16 text-center text-slate-500">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Loader2 size={24} className="animate-spin text-indigo-600" />
                        <p className="font-medium">Cargando presentaciones...</p>
                      </div>
                    </td>
                  </tr>
                ) : presentacionesFiltradas.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-16 text-center text-slate-400">
                      <p className="font-medium">No se encontraron presentaciones comerciales</p>
                    </td>
                  </tr>
                ) : (
                  paginationPresentaciones.paginatedItems.map((pr) => {
                    const prodBase = productos.find((p) => p.id === pr.producto_id);
                    return (
                      <tr
                        key={pr.id}
                        className="transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        {/* Código de barras */}
                        <td className="px-4 py-3.5 font-mono text-xs">
                          {pr.codigo_barras ? (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-white">
                              <ScanBarcode size={14} className="text-indigo-600 dark:text-indigo-400" />
                              {pr.codigo_barras}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">Sin código</span>
                          )}
                        </td>

                        {/* Presentación */}
                        <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-white">
                          {pr.nombre}
                        </td>

                        {/* Producto base */}
                        <td className="px-4 py-3.5 text-slate-600 dark:text-text-secondary">
                          {pr.producto || prodBase?.nombre || "—"}
                        </td>

                        {/* Factor de conversión */}
                        <td className="px-4 py-3.5 text-center font-mono text-slate-600 dark:text-text-secondary">
                          {Number(pr.factor_conversion || 1).toFixed(3)} {pr.unidad_base || "UND"}
                        </td>

                        {/* Precio de venta */}
                        <td className="px-4 py-3.5 text-right font-bold text-slate-900 dark:text-white">
                          {soles(pr.precio_venta)}
                        </td>

                        {/* Estado */}
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              pr.activo !== false
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                            }`}
                          >
                            {pr.activo !== false ? "Activa" : "Inactiva"}
                          </span>
                        </td>

                        {/* Acción */}
                        <td className="px-4 py-3.5 text-right">
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => {
                                if (prodBase) {
                                  handleAbrirEdicion(prodBase);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-surface px-2.5 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 dark:border-border dark:text-indigo-400 dark:hover:bg-indigo-950/60"
                            >
                              <Pencil size={12} />
                              <span>Editar</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <TablePagination
            page={paginationPresentaciones.page}
            totalPages={paginationPresentaciones.totalPages}
            totalItems={paginationPresentaciones.totalItems}
            pageSize={paginationPresentaciones.pageSize}
            onPageChange={paginationPresentaciones.setPage}
            onPageSizeChange={paginationPresentaciones.setPageSize}
            startIndex={paginationPresentaciones.startIndex}
            endIndex={paginationPresentaciones.endIndex}
            itemName="presentaciones"
            disabled={cargando}
          />
        </section>
      )}

      {/* MODAL EDITAR PRODUCTO */}
      {modalEdicionAbierto && productoAEditar && (
        <EditarProductoModal
          isOpen={modalEdicionAbierto}
          onClose={() => {
            setModalEdicionAbierto(false);
            setProductoAEditar(null);
          }}
          producto={productoAEditar}
          presentaciones={presentaciones}
          categorias={categorias}
          onGuardado={() => {
            setMensajeExito("Producto actualizado correctamente en el catálogo.");
            cargarDatos();
            setTimeout(() => setMensajeExito(""), 4000);
          }}
        />
      )}

      {/* MODAL CONFIRMAR ELIMINACIÓN DE PRODUCTO */}
      {modalEliminarAbierto && productoAEliminar && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs dark:bg-black/70"
          onClick={() => {
            if (!eliminando) {
              setModalEliminarAbierto(false);
              setProductoAEliminar(null);
            }
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl transition dark:border-border dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                <AlertTriangle size={22} />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  ¿Eliminar producto del catálogo?
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-text-secondary leading-relaxed">
                  Estás a punto de eliminar{" "}
                  <strong className="text-slate-800 dark:text-slate-200">
                    «{productoAEliminar.nombre}»
                  </strong>
                  .
                </p>

                <div className="mt-3.5 rounded-xl border border-rose-100 bg-rose-50/60 p-3 text-xs dark:border-rose-900/40 dark:bg-rose-950/30">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={eliminandoDefinitivo}
                      onChange={(e) => setEliminandoDefinitivo(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded text-rose-600 focus:ring-rose-500"
                    />
                    <div className="text-[11.5px] text-slate-700 dark:text-slate-300">
                      <span className="font-semibold block text-rose-800 dark:text-rose-300">
                        Borrar definitivamente de la base de datos
                      </span>
                      {eliminandoDefinitivo
                        ? "Eliminará por completo el registro, sus presentaciones y movimientos."
                        : "Solo se desactivará (baja lógica)."}
                    </div>
                  </label>
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={eliminando}
                onClick={() => {
                  setModalEliminarAbierto(false);
                  setProductoAEliminar(null);
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-border dark:text-text-secondary dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={eliminando}
                onClick={handleConfirmarEliminar}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-50 active:scale-95"
              >
                {eliminando ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Eliminando...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    <span>Sí, eliminar producto</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE ESCÁNER DE CÓDIGOS DE BARRAS */}
      <BarcodeScannerModal
        isOpen={escanerModalAbierto}
        onClose={() => setEscanerModalAbierto(false)}
        onScan={handleCodigoEscaneado}
        titulo="Escanear producto en catálogo"
      />
    </div>
  );
}
