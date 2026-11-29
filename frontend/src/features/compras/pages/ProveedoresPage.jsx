import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  CheckCircle2,
  PauseCircle,
  ShoppingCart,
  Plus,
  Search,
  Phone,
  Mail,
  MapPin,
  FileText,
  AlertCircle,
  XCircle,
  RefreshCw,
  X,
  Pencil,
  PowerOff,
  Power,
  Eye,
  Download,
  Receipt,
  Building2,
  Calendar,
  Layers,
  ArrowUpDown,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  Check,
  Package,
  Clock,
  User,
  ShoppingBag,
  FileSpreadsheet,
  SlidersHorizontal,
  LayoutGrid,
  Menu,
  MoreVertical,
  TrendingUp,
} from "lucide-react";
import { proveedoresService } from "../../../services/proveedoresService";
import { comprasService } from "../../../services/comprasService";
import { useAuth } from "../../../hooks/useAuth";
import { usePagination } from "../../../hooks/usePagination";
import TablePagination from "../../../components/shared/TablePagination";
import { exportarProveedoresExcel } from "../../../utils/excelExport";

const soles = (valor) =>
  `S/ ${Number(valor || 0).toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatearFecha = (fechaStr, incluirHora = false) => {
  if (!fechaStr) return "Sin compras";
  try {
    const d = new Date(fechaStr);
    if (isNaN(d.getTime())) return "Sin compras";
    return new Intl.DateTimeFormat("es-PE", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      ...(incluirHora
        ? { hour: "2-digit", minute: "2-digit", hour12: true }
        : {}),
    }).format(d);
  } catch {
    return "Sin compras";
  }
};

const getIniciales = (nombre = "") => {
  const limpio = nombre.trim();
  if (!limpio) return "PR";
  const palabras = limpio.split(/\s+/).filter(Boolean);
  if (palabras.length === 1) {
    return palabras[0].slice(0, 2).toUpperCase();
  }
  return (palabras[0][0] + palabras[1][0]).toUpperCase();
};

export default function ProveedoresPage() {
  const { usuario, isAdmin } = useAuth();
  const navigate = useNavigate();

  // Pestaña activa: 'directorio' o 'historial'
  const [pestaña, setPestaña] = useState("directorio");

  // Modo de visualización: 'tabla' (lista) o 'grid' (cuadrícula de tarjetas)
  const [vistaModo, setVistaModo] = useState("tabla");

  // Datos principales desde PostgreSQL
  const [proveedores, setProveedores] = useState([]);
  const [compras, setCompras] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [mensajeExito, setMensajeExito] = useState("");

  // Búsqueda y Filtros de Proveedores
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos"); // 'todos', 'activos', 'inactivos'
  const [filtroUbicacion, setFiltroUbicacion] = useState("todas");
  const [menuEstadoAbierto, setMenuEstadoAbierto] = useState(false);
  const [menuUbicacionAbierto, setMenuUbicacionAbierto] = useState(false);
  const estadoRef = useRef(null);
  const ubicacionRef = useRef(null);

  // Menú de 3 puntos activo por fila de proveedor
  const [menuFilaActivo, setMenuFilaActivo] = useState(null);

  // Filtros de Historial de Compras
  const [busquedaCompras, setBusquedaCompras] = useState("");
  const [filtroProveedorCompra, setFiltroProveedorCompra] = useState("todos");

  // Panel Lateral de Detalle del Proveedor (Slide-over drawer)
  const [panelProveedor, setPanelProveedor] = useState(null);

  // Modal Ver Detalle de Compra
  const [compraDetalle, setCompraDetalle] = useState(null);
  const [cargandoDetalleCompra, setCargandoDetalleCompra] = useState(false);

  // Modal Crear / Editar Proveedor
  const [modalAbierto, setModalAbierto] = useState(false);
  const [modoEdicion, setModoEdicion] = useState(false);
  const [proveedorEditandoId, setProveedorEditandoId] = useState(null);
  const [form, setForm] = useState({
    nombre: "",
    ruc: "",
    telefono: "",
    email: "",
    direccion: "",
  });
  const [guardando, setGuardando] = useState(false);
  const [errorModal, setErrorModal] = useState("");

  // Modal Confirmar Desactivación / Reactivación
  const [modalEstadoProveedor, setModalEstadoProveedor] = useState(null);
  const [cambiandoEstado, setCambiandoEstado] = useState(false);

  // Estado de exportación
  const [exportando, setExportando] = useState(false);

  // Cargar Proveedores y Compras en paralelo
  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const [provsData, comprasData] = await Promise.all([
        proveedoresService.listar(),
        comprasService.listar().catch(() => []),
      ]);
      setProveedores(Array.isArray(provsData) ? provsData : []);
      setCompras(Array.isArray(comprasData) ? comprasData : []);
    } catch (err) {
      console.error("Error al cargar proveedores:", err);
      setError(
        err.message || "Error al conectar con la base de datos de proveedores"
      );
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // Click fuera para menús desplegables
  useEffect(() => {
    function handleClickAfuera(e) {
      if (estadoRef.current && !estadoRef.current.contains(e.target)) {
        setMenuEstadoAbierto(false);
      }
      if (ubicacionRef.current && !ubicacionRef.current.contains(e.target)) {
        setMenuUbicacionAbierto(false);
      }
      if (!e.target.closest(".menu-fila-acciones")) {
        setMenuFilaActivo(null);
      }
    }
    document.addEventListener("pointerdown", handleClickAfuera);
    return () => document.removeEventListener("pointerdown", handleClickAfuera);
  }, []);

  // Mantener panelProveedor sincronizado cuando cambian los datos
  useEffect(() => {
    if (panelProveedor) {
      const actualizado = proveedores.find((p) => p.id === panelProveedor.id);
      if (actualizado) {
        setPanelProveedor(actualizado);
      }
    }
  }, [proveedores]);

  // 1. CÁLCULO DE MÉTRICAS HORIZONTALES (EXACTAS AL DISEÑO)
  const totalProveedores = proveedores.length;
  const proveedoresActivos = useMemo(
    () => proveedores.filter((p) => p.activo).length,
    [proveedores]
  );
  const proveedoresInactivos = totalProveedores - proveedoresActivos;

  // Compras del mes actual (excluyendo anuladas)
  const totalComprasMes = useMemo(() => {
    const ahora = new Date();
    const mesActual = ahora.getMonth();
    const anioActual = ahora.getFullYear();

    return compras
      .filter((c) => {
        if (c.estado === "ANULADA") return false;
        if (!c.fecha_compra) return false;
        const d = new Date(c.fecha_compra);
        return d.getMonth() === mesActual && d.getFullYear() === anioActual;
      })
      .reduce((sum, c) => sum + Number(c.total || 0), 0);
  }, [compras]);

  // Lista única de ubicaciones registradas para el filtro
  const ubicacionesDisponibles = useMemo(() => {
    const setUbicaciones = new Set();
    proveedores.forEach((p) => {
      if (p.direccion && p.direccion.trim()) {
        setUbicaciones.add(p.direccion.trim());
      }
    });
    return Array.from(setUbicaciones);
  }, [proveedores]);

  // 2. FILTRADO DE PROVEEDORES
  const proveedoresFiltrados = useMemo(() => {
    return proveedores.filter((p) => {
      const q = busqueda.toLowerCase().trim();
      const coincideTexto =
        !q ||
        p.nombre?.toLowerCase().includes(q) ||
        p.ruc?.includes(q) ||
        p.email?.toLowerCase().includes(q) ||
        p.telefono?.toLowerCase().includes(q) ||
        p.direccion?.toLowerCase().includes(q);

      const coincideEstado =
        filtroEstado === "todos"
          ? true
          : filtroEstado === "activos"
          ? p.activo
          : !p.activo;

      const coincideUbicacion =
        filtroUbicacion === "todas" ||
        (p.direccion && p.direccion.trim() === filtroUbicacion);

      return coincideTexto && coincideEstado && coincideUbicacion;
    });
  }, [proveedores, busqueda, filtroEstado, filtroUbicacion]);

  // Paginación uniforme para Directorio de Proveedores
  const paginationProveedores = usePagination({
    items: proveedoresFiltrados,
    storageKey: "proveedores_directorio",
    initialPageSize: 10,
  });

  useEffect(() => {
    paginationProveedores.resetPage();
  }, [busqueda, filtroEstado, filtroUbicacion]);

  // 3. FILTRADO DE HISTORIAL DE COMPRAS
  const comprasFiltradas = useMemo(() => {
    return compras.filter((c) => {
      const q = busquedaCompras.toLowerCase().trim();
      const coincideTexto =
        !q ||
        c.proveedor?.toLowerCase().includes(q) ||
        c.numero_comprobante?.toLowerCase().includes(q) ||
        String(c.id).includes(q) ||
        c.observaciones?.toLowerCase().includes(q);

      const coincideProv =
        filtroProveedorCompra === "todos" ||
        String(c.proveedor_id) === String(filtroProveedorCompra);

      return coincideTexto && coincideProv;
    });
  }, [compras, busquedaCompras, filtroProveedorCompra]);

  // Paginación uniforme para Compras
  const paginationCompras = usePagination({
    items: comprasFiltradas,
    storageKey: "proveedores_compras",
    initialPageSize: 10,
  });

  useEffect(() => {
    paginationCompras.resetPage();
  }, [busquedaCompras, filtroProveedorCompra]);

  // Compras específicas del proveedor seleccionado en el panel lateral
  const comprasDelProveedor = useMemo(() => {
    if (!panelProveedor) return [];
    return compras.filter(
      (c) => String(c.proveedor_id) === String(panelProveedor.id)
    );
  }, [compras, panelProveedor]);

  // ACCIONES DEL FORMULARIO DE PROVEEDOR
  const abrirModalCrear = () => {
    setModoEdicion(false);
    setProveedorEditandoId(null);
    setForm({ nombre: "", ruc: "", telefono: "", email: "", direccion: "" });
    setErrorModal("");
    setModalAbierto(true);
  };

  const abrirModalEditar = (p) => {
    setModoEdicion(true);
    setProveedorEditandoId(p.id);
    setForm({
      nombre: p.nombre || "",
      ruc: p.ruc || "",
      telefono: p.telefono || "",
      email: p.email || "",
      direccion: p.direccion || "",
    });
    setErrorModal("");
    setModalAbierto(true);
    setMenuFilaActivo(null);
  };

  const handleGuardarProveedor = async (e) => {
    e.preventDefault();
    if (!form.nombre.trim()) {
      setErrorModal("El nombre comercial o razón social es obligatorio.");
      return;
    }
    if (form.ruc && !/^\d{11}$/.test(form.ruc.trim())) {
      setErrorModal("El RUC debe contener exactamente 11 dígitos numéricos.");
      return;
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setErrorModal("El correo electrónico no tiene un formato válido.");
      return;
    }

    setGuardando(true);
    setErrorModal("");
    try {
      if (modoEdicion) {
        await proveedoresService.actualizar(proveedorEditandoId, form);
        setMensajeExito("Proveedor actualizado correctamente.");
      } else {
        await proveedoresService.crear(form);
        setMensajeExito("Proveedor registrado con éxito.");
      }
      setModalAbierto(false);
      await cargarDatos();
      setTimeout(() => setMensajeExito(""), 4000);
    } catch (err) {
      setErrorModal(err.message || "Error al guardar el proveedor");
    } finally {
      setGuardando(false);
    }
  };

  // CAMBIO DE ESTADO (ACTIVAR / DESACTIVAR)
  const handleToggleEstado = async () => {
    if (!modalEstadoProveedor) return;
    setCambiandoEstado(true);
    try {
      if (modalEstadoProveedor.activo) {
        await proveedoresService.desactivar(modalEstadoProveedor.id);
        setMensajeExito(
          `Proveedor «${modalEstadoProveedor.nombre}» desactivado correctamente.`
        );
      } else {
        await proveedoresService.activar(modalEstadoProveedor.id);
        setMensajeExito(
          `Proveedor «${modalEstadoProveedor.nombre}» reactivado correctamente.`
        );
      }
      setModalEstadoProveedor(null);
      await cargarDatos();
      setTimeout(() => setMensajeExito(""), 4000);
    } catch (err) {
      setError(err.message || "Error al actualizar estado del proveedor");
    } finally {
      setCambiandoEstado(false);
    }
  };

  // VER DETALLE DE COMPRA
  const handleVerDetalleCompra = async (id) => {
    setCargandoDetalleCompra(true);
    try {
      const data = await comprasService.obtenerPorId(id);
      setCompraDetalle(data);
    } catch (err) {
      console.error("Error al cargar detalle de compra:", err);
      setError("No se pudo cargar el comprobante de la compra.");
    } finally {
      setCargandoDetalleCompra(false);
    }
  };

  // EXPORTAR A EXCEL
  const handleExportarExcel = async () => {
    setExportando(true);
    try {
      await exportarProveedoresExcel({
        proveedores: proveedoresFiltrados,
        filtros: {
          estado:
            filtroEstado === "activos"
              ? "Solo Activos"
              : filtroEstado === "inactivos"
              ? "Solo Inactivos"
              : "Todos",
          busqueda: busqueda || "",
        },
        usuario: usuario?.nombre || "Laura Marcelo",
      });
      setMensajeExito("Directorio de proveedores exportado correctamente.");
      setTimeout(() => setMensajeExito(""), 4000);
    } catch (err) {
      console.error("Error al exportar Excel:", err);
      setError(err.message || "Error al exportar proveedores a Excel");
    } finally {
      setExportando(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 text-slate-800 dark:text-text-primary">
      {/* 1. ENCABEZADO DEL MÓDULO (EXACTO AL DISEÑO) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-[11px] font-bold tracking-wider text-indigo-600 uppercase dark:text-indigo-400">
            ABASTECIMIENTO
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Proveedores
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-text-secondary">
            Directorio de distribuidores comerciales, contactos y compras.
          </p>
        </div>

        {/* Acciones superiores */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={cargarDatos}
            disabled={cargando}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-border dark:bg-slate-900 dark:text-text-secondary dark:hover:bg-slate-800 active:scale-95"
          >
            <RefreshCw size={14} className={cargando ? "animate-spin" : ""} />
            <span>Actualizar</span>
          </button>

          <button
            type="button"
            onClick={handleExportarExcel}
            disabled={exportando || cargando || proveedoresFiltrados.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-border dark:bg-slate-900 dark:text-text-secondary dark:hover:bg-slate-800 active:scale-95 disabled:opacity-50"
            title="Exportar proveedores en formato Excel profesional"
          >
            <Download size={14} className="text-slate-600 dark:text-slate-300" />
            <span>{exportando ? "Exportando..." : "Exportar Excel"}</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={abrirModalCrear}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 active:scale-95 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <Plus size={15} />
              <span>+ Nuevo proveedor</span>
            </button>
          )}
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
            <AlertCircle size={16} className="shrink-0 text-rose-600" />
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

      {/* 2. CUATRO TARJETAS DE INDICADORES (CON ÍCONOS Y ESTILOS IDÉNTICOS AL DISEÑO) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Tarjeta 1: Total de proveedores */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition dark:border-border dark:bg-slate-900">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-purple-100 text-purple-600 dark:bg-purple-950/70 dark:text-purple-400">
            <Users size={22} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-500 dark:text-text-secondary">
              Total de proveedores
            </p>
            <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {totalProveedores}
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-400 dark:text-text-secondary">
              Registrados en el sistema
            </p>
          </div>
        </div>

        {/* Tarjeta 2: Proveedores activos */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition dark:border-border dark:bg-slate-900">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400">
            <CheckCircle2 size={22} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-500 dark:text-text-secondary">
              Proveedores activos
            </p>
            <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {proveedoresActivos}
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-400 dark:text-text-secondary">
              Disponibles para compras
            </p>
          </div>
        </div>

        {/* Tarjeta 3: Inactivos / suspendidos */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition dark:border-border dark:bg-slate-900">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400">
            <PauseCircle size={22} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-500 dark:text-text-secondary">
              Inactivos / suspendidos
            </p>
            <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {proveedoresInactivos}
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-400 dark:text-text-secondary">
              Sin operaciones
            </p>
          </div>
        </div>

        {/* Tarjeta 4: Compras del mes */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition dark:border-border dark:bg-slate-900">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
            <ShoppingCart size={22} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-500 dark:text-text-secondary">
              Compras del mes
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <h3 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {soles(totalComprasMes)}
              </h3>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                <TrendingUp size={11} /> +12%
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400 dark:text-text-secondary">
              Respecto al mes anterior
            </p>
          </div>
        </div>
      </div>

      {/* 3. PESTAÑAS PRINCIPALES */}
      <div className="flex border-b border-slate-200 dark:border-border gap-6 text-xs">
        <button
          type="button"
          onClick={() => setPestaña("directorio")}
          className={`flex items-center gap-2 pb-3 font-semibold transition border-b-2 ${
            pestaña === "directorio"
              ? "border-indigo-600 text-indigo-700 dark:border-indigo-400 dark:text-indigo-300"
              : "border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-text-primary"
          }`}
        >
          <Users size={15} />
          <span>Directorio de proveedores</span>
        </button>

        <button
          type="button"
          onClick={() => setPestaña("historial")}
          className={`flex items-center gap-2 pb-3 font-semibold transition border-b-2 ${
            pestaña === "historial"
              ? "border-indigo-600 text-indigo-700 dark:border-indigo-400 dark:text-indigo-300"
              : "border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-text-primary"
          }`}
        >
          <ShoppingCart size={15} />
          <span>Historial de compras</span>
        </button>
      </div>

      {/* CONTENIDO SEGÚN PESTAÑA */}
      {pestaña === "directorio" ? (
        <>
          {/* BARRA DE HERRAMIENTAS: BÚSQUEDA, FILTROS Y TOGGLE LISTA/GRID */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {/* Buscador */}
            <div className="relative flex-1">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-text-secondary"
              />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar proveedor por nombre, RUC, teléfono o correo..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-9 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 dark:border-border dark:bg-slate-900 dark:text-white"
              />
              {busqueda && (
                <button
                  type="button"
                  onClick={() => setBusqueda("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Filtro 1: Todos los estados */}
            <div className="relative" ref={estadoRef}>
              <button
                type="button"
                onClick={() => {
                  setMenuEstadoAbierto((prev) => !prev);
                  setMenuUbicacionAbierto(false);
                }}
                className={`flex h-10 items-center justify-between gap-2 rounded-xl border bg-white px-3 text-xs font-medium transition shadow-2xs dark:bg-slate-900 ${
                  menuEstadoAbierto
                    ? "border-indigo-500 text-indigo-600 ring-2 ring-indigo-500/10 dark:border-indigo-400 dark:text-indigo-400"
                    : "border-slate-200 text-slate-700 hover:border-slate-300 dark:border-border dark:text-text-secondary"
                }`}
              >
                <SlidersHorizontal size={14} className="text-slate-400" />
                <span>
                  {filtroEstado === "activos"
                    ? "Solo Activos"
                    : filtroEstado === "inactivos"
                    ? "Solo Inactivos"
                    : "Todos los estados"}
                </span>
                <ChevronDown
                  size={14}
                  className={`text-slate-400 transition-transform ${
                    menuEstadoAbierto ? "rotate-180" : ""
                  }`}
                />
              </button>

              {menuEstadoAbierto && (
                <div className="absolute left-0 sm:right-0 sm:left-auto top-[calc(100%+4px)] z-30 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-border dark:bg-slate-900">
                  {[
                    { valor: "todos", label: "Todos los estados" },
                    { valor: "activos", label: "Activos" },
                    { valor: "inactivos", label: "Inactivos" },
                  ].map((op) => (
                    <button
                      key={op.valor}
                      type="button"
                      onClick={() => {
                        setFiltroEstado(op.valor);
                        setMenuEstadoAbierto(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition ${
                        filtroEstado === op.valor
                          ? "bg-indigo-50 font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                          : "text-slate-700 hover:bg-slate-50 dark:text-text-secondary dark:hover:bg-slate-800"
                      }`}
                    >
                      <span>{op.label}</span>
                      {filtroEstado === op.valor && (
                        <Check size={14} className="text-indigo-600 dark:text-indigo-400" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Filtro 2: Todas las ubicaciones */}
            <div className="relative" ref={ubicacionRef}>
              <button
                type="button"
                onClick={() => {
                  setMenuUbicacionAbierto((prev) => !prev);
                  setMenuEstadoAbierto(false);
                }}
                className={`flex h-10 items-center justify-between gap-2 rounded-xl border bg-white px-3 text-xs font-medium transition shadow-2xs dark:bg-slate-900 ${
                  menuUbicacionAbierto
                    ? "border-indigo-500 text-indigo-600 ring-2 ring-indigo-500/10 dark:border-indigo-400 dark:text-indigo-400"
                    : "border-slate-200 text-slate-700 hover:border-slate-300 dark:border-border dark:text-text-secondary"
                }`}
              >
                <MapPin size={14} className="text-slate-400" />
                <span className="max-w-[130px] truncate">
                  {filtroUbicacion === "todas" ? "Todas las ubicaciones" : filtroUbicacion}
                </span>
                <ChevronDown
                  size={14}
                  className={`text-slate-400 transition-transform ${
                    menuUbicacionAbierto ? "rotate-180" : ""
                  }`}
                />
              </button>

              {menuUbicacionAbierto && (
                <div className="absolute right-0 top-[calc(100%+4px)] z-30 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-border dark:bg-slate-900 max-h-56 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setFiltroUbicacion("todas");
                      setMenuUbicacionAbierto(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition ${
                      filtroUbicacion === "todas"
                        ? "bg-indigo-50 font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                        : "text-slate-700 hover:bg-slate-50 dark:text-text-secondary dark:hover:bg-slate-800"
                    }`}
                  >
                    <span>Todas las ubicaciones</span>
                    {filtroUbicacion === "todas" && (
                      <Check size={14} className="text-indigo-600 dark:text-indigo-400" />
                    )}
                  </button>

                  {ubicacionesDisponibles.map((ub) => (
                    <button
                      key={ub}
                      type="button"
                      onClick={() => {
                        setFiltroUbicacion(ub);
                        setMenuUbicacionAbierto(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition ${
                        filtroUbicacion === ub
                          ? "bg-indigo-50 font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                          : "text-slate-700 hover:bg-slate-50 dark:text-text-secondary dark:hover:bg-slate-800"
                      }`}
                    >
                      <span className="truncate">{ub}</span>
                      {filtroUbicacion === ub && (
                        <Check size={14} className="text-indigo-600 dark:text-indigo-400" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Toggle de vista: Lista (Tabla) vs Cuadrícula (Cards) */}
            <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-2xs dark:border-border dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setVistaModo("tabla")}
                title="Vista en tabla"
                className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                  vistaModo === "tabla"
                    ? "bg-indigo-600 text-white shadow-2xs"
                    : "text-slate-400 hover:text-slate-700 dark:hover:text-white"
                }`}
              >
                <Menu size={15} />
              </button>
              <button
                type="button"
                onClick={() => setVistaModo("grid")}
                title="Vista en tarjetas"
                className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                  vistaModo === "grid"
                    ? "bg-indigo-600 text-white shadow-2xs"
                    : "text-slate-400 hover:text-slate-700 dark:hover:text-white"
                }`}
              >
                <LayoutGrid size={15} />
              </button>
            </div>
          </div>

          {/* VISTA EN TABLA (LISTA EXACTA AL DISEÑO) */}
          {vistaModo === "tabla" ? (
            <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-border dark:bg-slate-900">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50/80 font-bold uppercase tracking-wider text-[10.5px] text-slate-500 dark:border-border dark:bg-slate-800/50 dark:text-text-secondary">
                    <tr>
                      <th className="px-4 py-3.5">PROVEEDOR</th>
                      <th className="px-4 py-3.5">RUC</th>
                      <th className="px-4 py-3.5">CONTACTO</th>
                      <th className="px-4 py-3.5">UBICACIÓN</th>
                      <th className="px-4 py-3.5 text-center">PRODUCTOS</th>
                      <th className="px-4 py-3.5 text-center">ÚLTIMA COMPRA</th>
                      <th className="px-4 py-3.5 text-right">TOTAL COMPRADO</th>
                      <th className="px-4 py-3.5 text-center">ESTADO</th>
                      <th className="px-4 py-3.5 text-right">ACCIONES</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-border">
                    {cargando ? (
                      <tr>
                        <td colSpan={9} className="px-4 py-16 text-center text-slate-400">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <div className="h-7 w-7 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                            <p className="font-medium">Cargando directorio de proveedores...</p>
                          </div>
                        </td>
                      </tr>
                    ) : proveedoresFiltrados.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="px-4 py-16 text-center text-slate-400">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <Users size={36} className="text-slate-300 dark:text-slate-600" />
                            <p className="font-medium text-slate-600 dark:text-text-secondary">
                              No se encontraron proveedores
                            </p>
                            <p className="text-xs">
                              {busqueda
                                ? "Prueba cambiando el término de búsqueda o selecciona otra ubicación."
                                : "Registra tus proveedores comerciales para emitir compras."}
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      paginationProveedores.paginatedItems.map((p) => {
                        const iniciales = getIniciales(p.nombre);
                        const prodAsoc = Number(p.productos_asociados || 0);

                        return (
                          <tr
                            key={p.id}
                            className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                          >
                            {/* 1. Proveedor */}
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-purple-100 font-bold text-xs text-purple-700 dark:bg-purple-950/70 dark:text-purple-300 shadow-2xs">
                                  {iniciales}
                                </div>
                                <div className="min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => setPanelProveedor(p)}
                                    className="font-bold text-slate-900 hover:text-indigo-600 hover:underline dark:text-white dark:hover:text-indigo-400 text-left truncate block text-xs"
                                  >
                                    {p.nombre}
                                  </button>
                                  <span className="text-[11px] text-slate-400 dark:text-text-secondary block truncate">
                                    {p.descripcion || `Distribuidor registrado (#${p.id})`}
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* 2. RUC */}
                            <td className="px-4 py-3.5 font-mono text-slate-700 dark:text-slate-300 text-xs">
                              {p.ruc || <span className="italic text-slate-300 dark:text-slate-600 font-sans">Sin RUC</span>}
                            </td>

                            {/* 3. Contacto con íconos morados */}
                            <td className="px-4 py-3.5 text-slate-600 dark:text-text-secondary space-y-1">
                              {p.telefono ? (
                                <div className="flex items-center gap-1.5 truncate">
                                  <Phone size={12} className="shrink-0 text-indigo-500" />
                                  <span className="truncate">{p.telefono}</span>
                                </div>
                              ) : null}
                              {p.email ? (
                                <div className="flex items-center gap-1.5 truncate">
                                  <Mail size={12} className="shrink-0 text-indigo-500" />
                                  <span className="truncate text-slate-500 dark:text-slate-400">{p.email}</span>
                                </div>
                              ) : null}
                              {!p.telefono && !p.email && (
                                <span className="italic text-slate-300 dark:text-slate-600">No registrado</span>
                              )}
                            </td>

                            {/* 4. Ubicación con MapPin */}
                            <td className="px-4 py-3.5 text-slate-600 dark:text-text-secondary max-w-[180px]">
                              {p.direccion ? (
                                <div className="flex items-center gap-1.5 truncate" title={p.direccion}>
                                  <MapPin size={13} className="shrink-0 text-slate-400" />
                                  <span className="truncate">{p.direccion}</span>
                                </div>
                              ) : (
                                <span className="italic text-slate-300 dark:text-slate-600">Sin dirección</span>
                              )}
                            </td>

                            {/* 5. Productos con Package icon */}
                            <td className="px-4 py-3.5 text-center">
                              <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300 font-medium">
                                <Package size={13} className="text-indigo-500" />
                                <span>{prodAsoc}</span>
                              </span>
                            </td>

                            {/* 6. Última compra con Calendar icon */}
                            <td className="px-4 py-3.5 text-center text-slate-600 dark:text-text-secondary">
                              {p.ultima_compra ? (
                                <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                                  <Calendar size={13} className="text-slate-400" />
                                  <span>{formatearFecha(p.ultima_compra)}</span>
                                </span>
                              ) : (
                                <span className="italic text-slate-300 dark:text-slate-600">Sin compras</span>
                              )}
                            </td>

                            {/* 7. Total comprado */}
                            <td className="px-4 py-3.5 text-right font-bold text-slate-900 dark:text-white">
                              {soles(p.total_comprado)}
                            </td>

                            {/* 8. Estado */}
                            <td className="px-4 py-3.5 text-center">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                                  p.activo
                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                    : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    p.activo ? "bg-emerald-500" : "bg-slate-400"
                                  }`}
                                />
                                {p.activo ? "Activo" : "Inactivo"}
                              </span>
                            </td>

                            {/* 9. Acciones (Pencil + 3 puntos) */}
                            <td className="px-4 py-3.5 text-right">
                              <div className="relative inline-flex items-center justify-end gap-1 menu-fila-acciones">
                                <button
                                  type="button"
                                  onClick={() => abrirModalEditar(p)}
                                  title="Editar proveedor"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600 dark:border-border dark:bg-slate-900 dark:text-text-secondary dark:hover:bg-slate-800 active:scale-95"
                                >
                                  <Pencil size={13} />
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setMenuFilaActivo((prev) => (prev === p.id ? null : p.id))
                                  }
                                  title="Opciones adicionales"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800 dark:border-border dark:bg-slate-900 dark:text-text-secondary dark:hover:bg-slate-800 active:scale-95"
                                >
                                  <MoreVertical size={14} />
                                </button>

                                {menuFilaActivo === p.id && (
                                  <div className="absolute right-0 top-[calc(100%+4px)] z-40 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-border dark:bg-slate-900 text-left">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPanelProveedor(p);
                                        setMenuFilaActivo(null);
                                      }}
                                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50 dark:text-text-secondary dark:hover:bg-slate-800"
                                    >
                                      <Eye size={13} className="text-indigo-600" />
                                      <span>Ver detalle</span>
                                    </button>

                                    {isAdmin && (
                                      <>
                                        {p.activo && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              navigate(`/compras?proveedor=${p.id}`);
                                              setMenuFilaActivo(null);
                                            }}
                                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50 dark:text-text-secondary dark:hover:bg-slate-800"
                                          >
                                            <ShoppingCart size={13} className="text-emerald-600" />
                                            <span>Registrar compra</span>
                                          </button>
                                        )}

                                        <button
                                          type="button"
                                          onClick={() => {
                                            setModalEstadoProveedor(p);
                                            setMenuFilaActivo(null);
                                          }}
                                          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs transition ${
                                            p.activo
                                              ? "text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                                              : "text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                                          }`}
                                        >
                                          {p.activo ? (
                                            <>
                                              <PowerOff size={13} />
                                              <span>Desactivar</span>
                                            </>
                                          ) : (
                                            <>
                                              <Power size={13} />
                                              <span>Reactivar</span>
                                            </>
                                          )}
                                        </button>
                                      </>
                                    )}
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Paginación unificada */}
              <TablePagination
                page={paginationProveedores.page}
                totalPages={paginationProveedores.totalPages}
                totalItems={paginationProveedores.totalItems}
                pageSize={paginationProveedores.pageSize}
                onPageChange={paginationProveedores.setPage}
                onPageSizeChange={paginationProveedores.setPageSize}
                startIndex={paginationProveedores.startIndex}
                endIndex={paginationProveedores.endIndex}
                itemName="proveedores"
                disabled={cargando}
              />
            </section>
          ) : (
            /* VISTA EN CUADRÍCULA (GRID CARDS) */
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {proveedoresFiltrados.length === 0 ? (
                  <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-400 dark:border-border dark:bg-slate-900">
                    <Users size={36} className="mx-auto mb-2 text-slate-300" />
                    <p className="font-medium text-slate-600">No se encontraron proveedores</p>
                  </div>
                ) : (
                  paginationProveedores.paginatedItems.map((p) => {
                    const iniciales = getIniciales(p.nombre);
                    const prodAsoc = Number(p.productos_asociados || 0);

                    return (
                      <div
                        key={p.id}
                        className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:border-indigo-300 dark:border-border dark:bg-slate-900"
                      >
                        <div>
                          {/* Top: Avatar, nombre y estado */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-purple-100 font-bold text-sm text-purple-700 dark:bg-purple-950/70 dark:text-purple-300 shadow-2xs">
                                {iniciales}
                              </div>
                              <div className="min-w-0">
                                <h4
                                  onClick={() => setPanelProveedor(p)}
                                  className="font-bold text-slate-900 hover:text-indigo-600 hover:underline dark:text-white cursor-pointer truncate text-sm"
                                >
                                  {p.nombre}
                                </h4>
                                <span className="text-[11px] text-slate-400 dark:text-text-secondary block">
                                  RUC: {p.ruc || "Sin RUC"}
                                </span>
                              </div>
                            </div>

                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                p.activo
                                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                  : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  p.activo ? "bg-emerald-500" : "bg-slate-400"
                                }`}
                              />
                              {p.activo ? "Activo" : "Inactivo"}
                            </span>
                          </div>

                          {/* Contacto y Ubicación */}
                          <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-border dark:text-text-secondary">
                            {p.telefono && (
                              <div className="flex items-center gap-2 truncate">
                                <Phone size={13} className="shrink-0 text-indigo-500" />
                                <span>{p.telefono}</span>
                              </div>
                            )}
                            {p.email && (
                              <div className="flex items-center gap-2 truncate">
                                <Mail size={13} className="shrink-0 text-indigo-500" />
                                <span className="truncate">{p.email}</span>
                              </div>
                            )}
                            {p.direccion && (
                              <div className="flex items-center gap-2 truncate">
                                <MapPin size={13} className="shrink-0 text-slate-400" />
                                <span className="truncate">{p.direccion}</span>
                              </div>
                            )}
                          </div>

                          {/* Métricas pequeñas */}
                          <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/40 text-center">
                            <div>
                              <span className="block text-[10px] text-slate-400">Total comprado:</span>
                              <span className="text-xs font-bold text-slate-900 dark:text-white">
                                {soles(p.total_comprado)}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[10px] text-slate-400">Productos:</span>
                              <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                                {prodAsoc} ítems
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Botones de acción */}
                        <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-border">
                          <button
                            type="button"
                            onClick={() => setPanelProveedor(p)}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-border dark:bg-slate-900 dark:text-text-secondary"
                          >
                            <Eye size={13} />
                            <span>Ver detalle</span>
                          </button>

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => abrirModalEditar(p)}
                              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:text-indigo-600 dark:border-border dark:bg-slate-900"
                            >
                              <Pencil size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Paginación para cuadrícula */}
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-border dark:bg-slate-900">
                <TablePagination
                  page={paginationProveedores.page}
                  totalPages={paginationProveedores.totalPages}
                  totalItems={paginationProveedores.totalItems}
                  pageSize={paginationProveedores.pageSize}
                  onPageChange={paginationProveedores.setPage}
                  onPageSizeChange={paginationProveedores.setPageSize}
                  startIndex={paginationProveedores.startIndex}
                  endIndex={paginationProveedores.endIndex}
                  itemName="proveedores"
                  disabled={cargando}
                />
              </div>
            </div>
          )}
        </>
      ) : (
        /* PESTAÑA 2: HISTORIAL DE COMPRAS ASOCIADAS */
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={busquedaCompras}
                onChange={(e) => setBusquedaCompras(e.target.value)}
                placeholder="Buscar por proveedor, comprobante o ID..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-9 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 dark:border-border dark:bg-slate-900 dark:text-white"
              />
              {busquedaCompras && (
                <button
                  type="button"
                  onClick={() => setBusquedaCompras("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <select
              value={filtroProveedorCompra}
              onChange={(e) => setFiltroProveedorCompra(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500 dark:border-border dark:bg-slate-900 dark:text-text-secondary"
            >
              <option value="todos">Todos los proveedores</option>
              {proveedores.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-border dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/80 font-bold uppercase tracking-wider text-[10.5px] text-slate-500 dark:border-border dark:bg-slate-800/50 dark:text-text-secondary">
                  <tr>
                    <th className="px-4 py-3.5">ID / Código</th>
                    <th className="px-4 py-3.5">Proveedor</th>
                    <th className="px-4 py-3.5">Fecha</th>
                    <th className="px-4 py-3.5">Comprobante</th>
                    <th className="px-4 py-3.5 text-center">Productos</th>
                    <th className="px-4 py-3.5 text-right">Total</th>
                    <th className="px-4 py-3.5 text-center">Estado</th>
                    <th className="px-4 py-3.5 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-border">
                  {comprasFiltradas.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-16 text-center text-slate-400">
                        <Receipt size={32} className="mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                        <p className="font-medium text-slate-600 dark:text-text-secondary">
                          No se encontraron compras registradas
                        </p>
                      </td>
                    </tr>
                  ) : (
                    paginationCompras.paginatedItems.map((c) => (
                      <tr
                        key={c.id}
                        className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-3.5 font-bold text-slate-900 dark:text-white">
                          #{c.id}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-slate-800 dark:text-slate-200">
                          {c.proveedor}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600 dark:text-text-secondary">
                          {formatearFecha(c.fecha_compra, true)}
                        </td>
                        <td className="px-4 py-3.5 font-mono">
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {c.tipo_comprobante}{" "}
                            {c.numero_comprobante ? `(${c.numero_comprobante})` : ""}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center font-mono">
                          {Number(c.cantidad_productos || 0)} ítems
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold text-slate-900 dark:text-white">
                          {soles(c.total)}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                              c.estado === "ANULADA"
                                ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                                : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                            }`}
                          >
                            {c.estado}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleVerDetalleCompra(c.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50 dark:border-border dark:bg-slate-900 dark:text-indigo-400 dark:hover:bg-indigo-950/60"
                          >
                            <Eye size={12} />
                            <span>Ver detalle</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <TablePagination
              page={paginationCompras.page}
              totalPages={paginationCompras.totalPages}
              totalItems={paginationCompras.totalItems}
              pageSize={paginationCompras.pageSize}
              onPageChange={paginationCompras.setPage}
              onPageSizeChange={paginationCompras.setPageSize}
              startIndex={paginationCompras.startIndex}
              endIndex={paginationCompras.endIndex}
              itemName="compras"
              disabled={cargando}
            />
          </div>
        </section>
      )}

      {/* 4. PANEL LATERAL DE DETALLE DEL PROVEEDOR (SLIDE-OVER DRAWER) */}
      {panelProveedor && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/60 backdrop-blur-xs transition"
          onClick={() => setPanelProveedor(null)}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl transition dark:bg-slate-900 border-l border-slate-200 dark:border-border"
            onClick={(e) => e.stopPropagation()}
          >
            {/* ENCABEZADO DEL PANEL */}
            <div className="flex items-center justify-between border-b border-slate-100 p-6 dark:border-border">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-purple-100 text-base font-bold text-purple-700 shadow-2xs dark:bg-purple-950/70 dark:text-purple-300">
                  {getIniciales(panelProveedor.nombre)}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                    {panelProveedor.nombre}
                  </h3>
                  <div className="mt-1 flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        panelProveedor.activo
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          panelProveedor.activo ? "bg-emerald-500" : "bg-slate-400"
                        }`}
                      />
                      {panelProveedor.activo ? "Activo" : "Inactivo"}
                    </span>
                    <span className="text-xs text-slate-400">ID: #{panelProveedor.id}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      abrirModalEditar(panelProveedor);
                    }}
                    title="Editar proveedor"
                    className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:text-indigo-600 dark:border-border dark:bg-slate-900 dark:text-text-secondary"
                  >
                    <Pencil size={15} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPanelProveedor(null)}
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* CONTENIDO DEL PANEL CON SCROLL */}
            <div className="flex-1 space-y-6 overflow-y-auto p-6 text-xs">
              {/* DATOS COMERCIALES */}
              <div className="space-y-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-border dark:bg-slate-800/40">
                <h4 className="font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 text-[11px]">
                  Información Comercial
                </h4>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[11px]">RUC:</span>
                    <span className="font-mono font-semibold text-slate-800 dark:text-white">
                      {panelProveedor.ruc || "Sin RUC"}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[11px]">Teléfono:</span>
                    <span className="font-medium text-slate-800 dark:text-white">
                      {panelProveedor.telefono || "No registrado"}
                    </span>
                  </div>

                  <div className="col-span-2">
                    <span className="text-slate-400 block text-[11px]">Correo electrónico:</span>
                    <span className="font-medium text-slate-800 dark:text-white break-all">
                      {panelProveedor.email || "No registrado"}
                    </span>
                  </div>

                  <div className="col-span-2">
                    <span className="text-slate-400 block text-[11px]">Dirección fiscal / local:</span>
                    <span className="font-medium text-slate-800 dark:text-white">
                      {panelProveedor.direccion || "Sin dirección registrada"}
                    </span>
                  </div>
                </div>
              </div>

              {/* RESUMEN DE OPERACIONES (4 TARJETAS) */}
              <div>
                <h4 className="font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 text-[11px] mb-3">
                  Resumen de Abastecimiento
                </h4>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-slate-200/80 bg-white p-3 dark:border-border dark:bg-slate-800/30">
                    <span className="text-[10.5px] text-slate-400 block">Total comprado:</span>
                    <span className="text-base font-bold text-slate-900 dark:text-white">
                      {soles(panelProveedor.total_comprado)}
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-white p-3 dark:border-border dark:bg-slate-800/30">
                    <span className="text-[10.5px] text-slate-400 block">Cantidad compras:</span>
                    <span className="text-base font-bold text-slate-900 dark:text-white">
                      {panelProveedor.total_compras || 0} compras
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-white p-3 dark:border-border dark:bg-slate-800/30">
                    <span className="text-[10.5px] text-slate-400 block">Productos asociados:</span>
                    <span className="text-base font-bold text-indigo-600 dark:text-indigo-400">
                      {panelProveedor.productos_asociados || 0} productos
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-white p-3 dark:border-border dark:bg-slate-800/30">
                    <span className="text-[10.5px] text-slate-400 block">Última compra:</span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {formatearFecha(panelProveedor.ultima_compra)}
                    </span>
                  </div>
                </div>
              </div>

              {/* COMPRAS RECIENTES */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 text-[11px]">
                    Compras Recientes ({comprasDelProveedor.length})
                  </h4>
                  {comprasDelProveedor.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setFiltroProveedorCompra(String(panelProveedor.id));
                        setPestaña("historial");
                        setPanelProveedor(null);
                      }}
                      className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400 text-xs"
                    >
                      Ver todas las compras →
                    </button>
                  )}
                </div>

                {comprasDelProveedor.length === 0 ? (
                  <div className="rounded-xl border border-slate-200/80 bg-white p-6 text-center text-slate-400 dark:border-border dark:bg-slate-800">
                    <Receipt size={24} className="mx-auto mb-1.5 opacity-40" />
                    <p>No se han registrado compras con este distribuidor.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {comprasDelProveedor.slice(0, 5).map((comp) => (
                      <div
                        key={comp.id}
                        onClick={() => handleVerDetalleCompra(comp.id)}
                        className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white p-3 transition hover:border-indigo-300 hover:bg-indigo-50/30 dark:border-border dark:bg-slate-800/30 cursor-pointer"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-800 dark:text-white">
                              Compra #{comp.id}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300 font-mono">
                              {comp.tipo_comprobante}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400">
                            {formatearFecha(comp.fecha_compra, true)}
                          </span>
                        </div>

                        <div className="text-right">
                          <span className="block font-bold text-slate-900 dark:text-white">
                            {soles(comp.total)}
                          </span>
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${
                              comp.estado === "ANULADA"
                                ? "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                                : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                            }`}
                          >
                            {comp.estado}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* PIE DEL PANEL LATERAL: BOTÓN REGISTRAR COMPRA */}
            <div className="border-t border-slate-100 bg-slate-50/80 p-4 dark:border-border dark:bg-slate-900 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setFiltroProveedorCompra(String(panelProveedor.id));
                  setPestaña("historial");
                  setPanelProveedor(null);
                }}
                className="flex-1 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-border dark:bg-slate-800 dark:text-slate-200"
              >
                Ver historial de compras
              </button>

              {isAdmin && panelProveedor.activo && (
                <button
                  type="button"
                  onClick={() => {
                    navigate(`/compras?proveedor=${panelProveedor.id}`);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
                >
                  <ShoppingCart size={14} />
                  <span>Registrar compra</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL CREAR / EDITAR PROVEEDOR */}
      {modalAbierto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs dark:bg-black/70"
          onClick={() => {
            if (!guardando) setModalAbierto(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl transition dark:border-border dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-border">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-100 text-purple-600 dark:bg-purple-950 dark:text-purple-400">
                  <Users size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {modoEdicion ? "Editar Proveedor" : "Registrar Nuevo Proveedor"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-text-secondary">
                    Configura datos comerciales y de contacto del distribuidor.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalAbierto(false)}
                disabled={guardando}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleGuardarProveedor} className="p-6 space-y-4 text-xs">
              {errorModal && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                  <AlertCircle size={15} className="shrink-0 text-rose-600" />
                  <span>{errorModal}</span>
                </div>
              )}

              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-text-primary">
                  Razón Social o Nombre Comercial *
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  placeholder="Ej. Distribuidora Lima Norte o Grupo Gloria"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-border dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-text-primary">
                    Número de RUC (11 dígitos)
                  </label>
                  <input
                    type="text"
                    maxLength={11}
                    value={form.ruc}
                    onChange={(e) =>
                      setForm({ ...form, ruc: e.target.value.replace(/\D/g, "") })
                    }
                    placeholder="20123456789"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-border dark:bg-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-text-primary">
                    Teléfono de Contacto
                  </label>
                  <input
                    type="tel"
                    maxLength={20}
                    value={form.telefono}
                    onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                    placeholder="987 654 210"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-border dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-text-primary">
                  Correo Electrónico
                </label>
                <input
                  type="email"
                  maxLength={150}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="ventas@distribuidora.com"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-border dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-text-primary">
                  Dirección o Ubicación (ej. Lima, Perú)
                </label>
                <input
                  type="text"
                  maxLength={250}
                  value={form.direccion}
                  onChange={(e) => setForm({ ...form, direccion: e.target.value })}
                  placeholder="Lima, Perú"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-border dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-border">
                <button
                  type="button"
                  disabled={guardando}
                  onClick={() => setModalAbierto(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-border dark:text-text-secondary dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  {guardando ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <span>{modoEdicion ? "Guardar cambios" : "Registrar proveedor"}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. MODAL CONFIRMAR ACTIVACIÓN / DESACTIVACIÓN */}
      {modalEstadoProveedor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs dark:bg-black/70"
          onClick={() => {
            if (!cambiandoEstado) setModalEstadoProveedor(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl transition dark:border-border dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                  modalEstadoProveedor.activo
                    ? "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
                    : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
                }`}
              >
                {modalEstadoProveedor.activo ? <PowerOff size={22} /> : <Power size={22} />}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {modalEstadoProveedor.activo
                    ? "¿Desactivar proveedor?"
                    : "¿Reactivar proveedor?"}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-text-secondary leading-relaxed">
                  {modalEstadoProveedor.activo
                    ? `El proveedor «${modalEstadoProveedor.nombre}» no estará disponible para registrar nuevas compras. Su historial contable y compras previas se conservarán intactos.`
                    : `El proveedor «${modalEstadoProveedor.nombre}» volverá a estar habilitado para registrar compras de mercadería.`}
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={cambiandoEstado}
                onClick={() => setModalEstadoProveedor(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-border dark:text-text-secondary dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={cambiandoEstado}
                onClick={handleToggleEstado}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs transition ${
                  modalEstadoProveedor.activo
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {cambiandoEstado ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Actualizando...</span>
                  </>
                ) : (
                  <span>
                    {modalEstadoProveedor.activo
                      ? "Sí, desactivar"
                      : "Sí, reactivar"}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. MODAL DETALLE DE COMPRA */}
      {compraDetalle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs dark:bg-black/70"
          onClick={() => setCompraDetalle(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl transition dark:border-border dark:bg-slate-900 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-border pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Comprobante de Compra #{compraDetalle.id}
                </h3>
                <p className="text-xs text-slate-400">
                  {formatearFecha(compraDetalle.fecha_compra, true)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompraDetalle(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">Proveedor:</span>
                <span className="font-semibold text-slate-800 dark:text-white">
                  {compraDetalle.proveedor}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Comprobante:</span>
                <span className="font-semibold text-slate-800 dark:text-white">
                  {compraDetalle.tipo_comprobante}{" "}
                  {compraDetalle.numero_comprobante ? `(${compraDetalle.numero_comprobante})` : ""}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Registrado por:</span>
                <span className="text-slate-700 dark:text-text-secondary">
                  {compraDetalle.usuario || "Laura Marcelo"}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Estado:</span>
                <span className="font-bold text-emerald-600">
                  {compraDetalle.estado}
                </span>
              </div>
            </div>

            <div className="border rounded-xl border-slate-200 dark:border-border overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-[10.5px] text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="p-2.5">Producto</th>
                    <th className="p-2.5 text-right">Cant.</th>
                    <th className="p-2.5 text-right">Costo unit.</th>
                    <th className="p-2.5 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-border">
                  {compraDetalle.detalles?.map((item) => (
                    <tr key={item.id}>
                      <td className="p-2.5 font-medium text-slate-800 dark:text-white">
                        {item.producto}{" "}
                        <span className="text-slate-400">({item.presentacion})</span>
                      </td>
                      <td className="p-2.5 text-right font-mono">{Number(item.cantidad)}</td>
                      <td className="p-2.5 text-right font-mono">{soles(item.costo_unitario)}</td>
                      <td className="p-2.5 text-right font-bold text-slate-800 dark:text-white">
                        {soles(item.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-border text-sm">
              <span className="font-semibold text-slate-600 dark:text-text-secondary">
                Total Compra:
              </span>
              <span className="text-lg font-bold text-slate-900 dark:text-white">
                {soles(compraDetalle.total)}
              </span>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setCompraDetalle(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-border dark:text-text-secondary dark:hover:bg-slate-800"
              >
                Cerrar comprobante
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
