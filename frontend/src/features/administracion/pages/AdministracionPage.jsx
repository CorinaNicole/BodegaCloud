import { useState, useEffect, useMemo, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { usePagination } from "../../../hooks/usePagination";
import TablePagination from "../../../components/shared/TablePagination";
import {
  Store,
  Check,
  Users,
  UserPlus,
  MoreHorizontal,
  CircleCheck,
  ShieldCheck,
  Settings2,
  CreditCard,
  ClipboardList,
  X,
  ChevronDown,
  Search,
  Filter,
  Eye,
  EyeOff,
  Pencil,
  AlertCircle,
  Loader2,
  RefreshCw,
  Power,
  FileText,
} from "lucide-react";
import { usuariosService } from "../../../services/usuariosService";
import { configuracionService } from "../../../services/configuracionService";
import { useAuth } from "../../../hooks/useAuth";

function Panel({ children, className = "" }) {
  return (
    <section
      className={`min-w-0 rounded-2xl border border-slate-200 dark:border-border bg-surface shadow-sm ${className}`}
    >
      {children}
    </section>
  );
}

function TituloPanel({ titulo, subtitulo, icono: Icono, accion }) {
  return (
    <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
      <div>
        <h2 className="text-sm font-bold text-slate-800 dark:text-text-primary">
          {titulo}
        </h2>
        {subtitulo && (
          <p className="mt-1 text-xs text-slate-400 dark:text-text-secondary">
            {subtitulo}
          </p>
        )}
      </div>
      {accion || (Icono && <Icono size={18} className="text-slate-400 dark:text-text-secondary" />)}
    </div>
  );
}

export default function AdministracionPage() {
  const location = useLocation();
  const { user: usuarioAuth } = useAuth();

  // Pestaña inicial según la ruta de acceso (/usuarios o /administracion)
  const [pestana, setPestana] = useState(() => {
    return location.pathname === "/usuarios" ? "Usuarios y equipo" : "Datos del negocio";
  });

  // Estado de configuración comercial
  const [negocio, setNegocio] = useState({
    nombre_comercial: "BodegaCloud",
    ruc: "",
    telefono: "",
    email: "",
    direccion: "",
    texto_ticket: "TICKET INTERNO DE VENTA — NO VÁLIDO COMO COMPROBANTE TRIBUTARIO",
  });
  const [cargandoNegocio, setCargandoNegocio] = useState(true);
  const [guardandoNegocio, setGuardandoNegocio] = useState(false);

  // Estado de usuarios
  const [usuarios, setUsuarios] = useState([]);
  const [cargandoUsuarios, setCargandoUsuarios] = useState(true);
  const [errorUsuarios, setErrorUsuarios] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [filtroRol, setFiltroRol] = useState("TODOS");
  const [filtroEstado, setFiltroEstado] = useState("TODOS");

  // Modales
  const [modalCrearAbierto, setModalCrearAbierto] = useState(false);
  const [modalEditarAbierto, setModalEditarAbierto] = useState(false);
  const [usuarioAEditar, setUsuarioAEditar] = useState(null);

  // Formulario nuevo usuario
  const [formNuevo, setFormNuevo] = useState({
    nombre: "",
    email: "",
    password: "",
    rol: "CAJERO",
  });
  const [mostrarPasswordNuevo, setMostrarPasswordNuevo] = useState(false);
  const [guardandoUsuario, setGuardandoUsuario] = useState(false);
  const [errorFormNuevo, setErrorFormNuevo] = useState("");

  // Formulario editar usuario
  const [formEditar, setFormEditar] = useState({
    nombre: "",
    email: "",
    rol: "CAJERO",
    password: "",
  });
  const [mostrarPasswordEditar, setMostrarPasswordEditar] = useState(false);
  const [errorFormEditar, setErrorFormEditar] = useState("");

  // Menú contextual en tabla
  const [menuAbiertoId, setMenuAbiertoId] = useState(null);

  // Alerta global
  const [mensajeExito, setMensajeExito] = useState("");
  const [mensajeError, setMensajeError] = useState("");

  // Cargar configuración de negocio
  const cargarNegocio = useCallback(async () => {
    setCargandoNegocio(true);
    try {
      const data = await configuracionService.obtener();
      if (data) {
        setNegocio({
          nombre_comercial: data.nombre_comercial || "BodegaCloud",
          ruc: data.ruc || "",
          telefono: data.telefono || "",
          email: data.email || "",
          direccion: data.direccion || "",
          texto_ticket: data.texto_ticket || "TICKET INTERNO DE VENTA — NO VÁLIDO COMO COMPROBANTE TRIBUTARIO",
        });
      }
    } catch (err) {
      console.error("Error al cargar configuración:", err);
    } finally {
      setCargandoNegocio(false);
    }
  }, []);

  // Cargar usuarios
  const cargarUsuarios = useCallback(async () => {
    setCargandoUsuarios(true);
    setErrorUsuarios("");
    try {
      const data = await usuariosService.listar();
      setUsuarios(data);
    } catch (err) {
      setErrorUsuarios(err.message || "Error al conectar con el servidor para listar usuarios.");
    } finally {
      setCargandoUsuarios(false);
    }
  }, []);

  useEffect(() => {
    cargarNegocio();
    cargarUsuarios();
  }, [cargarNegocio, cargarUsuarios]);

  // Filtrado de usuarios en cliente (rápido y responsivo)
  const usuariosFiltrados = useMemo(() => {
    return usuarios.filter((u) => {
      const coincideBusqueda =
        !busqueda.trim() ||
        u.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
        u.email.toLowerCase().includes(busqueda.toLowerCase());

      const coincideRol =
        filtroRol === "TODOS" || u.rol.toUpperCase() === filtroRol.toUpperCase();

      const coincideEstado =
        filtroEstado === "TODOS" ||
        (filtroEstado === "ACTIVO" && u.activo) ||
        (filtroEstado === "INACTIVO" && !u.activo);

      return coincideBusqueda && coincideRol && coincideEstado;
    });
  }, [usuarios, busqueda, filtroRol, filtroEstado]);

  // Paginación uniforme
  const paginationUsuarios = usePagination({
    items: usuariosFiltrados,
    storageKey: "administracion_usuarios_pag",
    initialPageSize: 10,
  });

  useEffect(() => {
    paginationUsuarios.resetPage();
  }, [busqueda, filtroRol, filtroEstado]);

  // Guardar configuración comercial
  const guardarNegocio = async (e) => {
    e.preventDefault();
    setGuardandoNegocio(true);
    setMensajeExito("");
    setMensajeError("");
    try {
      const data = await configuracionService.actualizar(negocio);
      if (data) {
        setNegocio({
          nombre_comercial: data.nombre_comercial || "BodegaCloud",
          ruc: data.ruc || "",
          telefono: data.telefono || "",
          email: data.email || "",
          direccion: data.direccion || "",
          texto_ticket: data.texto_ticket || "TICKET INTERNO DE VENTA — NO VÁLIDO COMO COMPROBANTE TRIBUTARIO",
        });
      }
      setMensajeExito("Los datos comerciales del negocio se guardaron correctamente en PostgreSQL.");
      setTimeout(() => setMensajeExito(""), 4500);
    } catch (err) {
      setMensajeError(err.message || "Error al guardar la configuración comercial.");
    } finally {
      setGuardandoNegocio(false);
    }
  };

  // Crear nuevo usuario
  const handleCrearUsuario = async (e) => {
    e.preventDefault();
    setGuardandoUsuario(true);
    setErrorFormNuevo("");
    try {
      await usuariosService.crear(formNuevo);
      setModalCrearAbierto(false);
      setFormNuevo({ nombre: "", email: "", password: "", rol: "CAJERO" });
      setMensajeExito("Usuario registrado exitosamente en la base de datos.");
      setTimeout(() => setMensajeExito(""), 4500);
      cargarUsuarios();
    } catch (err) {
      setErrorFormNuevo(err.message || "No se pudo registrar el usuario.");
    } finally {
      setGuardandoUsuario(false);
    }
  };

  // Abrir modal edición
  const abrirEditar = (u) => {
    setUsuarioAEditar(u);
    setFormEditar({
      nombre: u.nombre,
      email: u.email,
      rol: u.rol,
      password: "",
    });
    setErrorFormEditar("");
    setMenuAbiertoId(null);
    setModalEditarAbierto(true);
  };

  // Guardar edición de usuario
  const handleEditarUsuario = async (e) => {
    e.preventDefault();
    if (!usuarioAEditar) return;
    setGuardandoUsuario(true);
    setErrorFormEditar("");
    try {
      const payload = {
        nombre: formEditar.nombre,
        email: formEditar.email,
        rol: formEditar.rol,
      };
      if (formEditar.password.trim()) {
        payload.password = formEditar.password.trim();
      }
      await usuariosService.actualizar(usuarioAEditar.id, payload);
      setModalEditarAbierto(false);
      setUsuarioAEditar(null);
      setMensajeExito("Usuario actualizado satisfactoriamente.");
      setTimeout(() => setMensajeExito(""), 4500);
      cargarUsuarios();
    } catch (err) {
      setErrorFormEditar(err.message || "No se pudo actualizar el usuario.");
    } finally {
      setGuardandoUsuario(false);
    }
  };

  // Cambiar estado activo/inactivo
  const handleCambiarEstado = async (u) => {
    setMenuAbiertoId(null);
    setMensajeExito("");
    setMensajeError("");
    try {
      const res = await usuariosService.cambiarEstado(u.id, !u.activo);
      setMensajeExito(
        `Usuario ${res?.nombre || u.nombre} ha sido ${!u.activo ? "activado" : "desactivado"} correctamente.`
      );
      setTimeout(() => setMensajeExito(""), 4500);
      cargarUsuarios();
    } catch (err) {
      setMensajeError(err.message || "Error al cambiar el estado del usuario.");
      setTimeout(() => setMensajeError(""), 5000);
    }
  };

  return (
    <div className="space-y-5 pb-8 text-slate-700 dark:text-text-primary">
      {/* ENCABEZADO */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
            ADMINISTRACIÓN GENERAL
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {pestana === "Usuarios y equipo" ? "Usuarios y accesos" : "Datos de la bodega"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-400 dark:text-text-secondary">
            Gestión de cuentas de cajeros, permisos de administradores y configuración de comprobantes.
          </p>
        </div>

        {pestana === "Usuarios y equipo" && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cargarUsuarios}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs font-medium text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background transition"
            >
              <RefreshCw size={14} className={cargandoUsuarios ? "animate-spin" : ""} />
              <span>Actualizar</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFormNuevo({ nombre: "", email: "", password: "", rol: "CAJERO" });
                setErrorFormNuevo("");
                setModalCrearAbierto(true);
              }}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition"
            >
              <UserPlus size={15} />
              <span>+ Nuevo usuario</span>
            </button>
          </div>
        )}

        {pestana === "Datos del negocio" && (
          <button
            type="button"
            onClick={guardarNegocio}
            disabled={guardandoNegocio}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition disabled:opacity-50"
          >
            {guardandoNegocio ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
            <span>Guardar cambios</span>
          </button>
        )}
      </div>

      {/* PESTAÑAS PRINCIPALES */}
      <div className="flex flex-wrap gap-6 border-b border-slate-200 dark:border-border">
        {["Usuarios y equipo", "Datos del negocio", "Preferencias", "Registro de actividad"].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setPestana(t)}
            className={`border-b-2 pb-3 text-xs font-medium transition ${
              pestana === t
                ? "border-indigo-600 font-bold text-indigo-600 dark:text-indigo-400"
                : "border-transparent text-slate-400 dark:text-text-secondary hover:text-indigo-600 dark:hover:text-indigo-400"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* ALERTAS GLOBALES */}
      {mensajeExito && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
        >
          <span className="flex items-center gap-2">
            <CircleCheck size={16} className="text-emerald-600 dark:text-emerald-400" />
            {mensajeExito}
          </span>
          <button onClick={() => setMensajeExito("")} aria-label="Cerrar aviso">
            <X size={15} />
          </button>
        </div>
      )}

      {mensajeError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={16} className="text-rose-600 dark:text-rose-400" />
            {mensajeError}
          </span>
          <button onClick={() => setMensajeError("")} aria-label="Cerrar aviso">
            <X size={15} />
          </button>
        </div>
      )}

      {/* ========================================================
          PESTAÑA 1: USUARIOS Y EQUIPO (CONECTADA A POSTGRESQL)
          ======================================================== */}
      {pestana === "Usuarios y equipo" && (
        <Panel>
          <TituloPanel
            titulo="Cuentas de usuario"
            subtitulo={`${usuariosFiltrados.length} usuarios registrados en PostgreSQL`}
            icono={Users}
          />

          {/* FILTROS Y BÚSQUEDA */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-4">
            <div className="relative min-w-[240px] flex-1">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                placeholder="Buscar por nombre o correo electrónico..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface pl-9 pr-3.5 py-2 text-xs text-slate-800 dark:text-white outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={filtroRol}
                onChange={(e) => setFiltroRol(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs text-slate-700 dark:text-text-primary outline-none focus:border-indigo-500"
              >
                <option value="TODOS">Todos los roles</option>
                <option value="ADMINISTRADOR">Administrador</option>
                <option value="CAJERO">Cajero</option>
              </select>

              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs text-slate-700 dark:text-text-primary outline-none focus:border-indigo-500"
              >
                <option value="TODOS">Todos los estados</option>
                <option value="ACTIVO">Activos</option>
                <option value="INACTIVO">Inactivos</option>
              </select>
            </div>
          </div>

          {/* TABLA DE USUARIOS REALES */}
          {cargandoUsuarios ? (
            <div className="flex flex-col items-center justify-center p-12 text-xs text-slate-400">
              <Loader2 size={24} className="animate-spin text-indigo-600 mb-2" />
              <span>Consultando usuarios en PostgreSQL...</span>
            </div>
          ) : errorUsuarios ? (
            <div className="p-6 text-center text-xs text-rose-600">
              <AlertCircle size={24} className="mx-auto mb-2 text-rose-500" />
              <p>{errorUsuarios}</p>
            </div>
          ) : usuariosFiltrados.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400">
              No se encontraron usuarios con los criterios de búsqueda seleccionados.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="bg-slate-50 dark:bg-background text-[11px] text-slate-400 dark:text-text-secondary">
                  <tr>
                    <th className="px-5 py-3 font-medium">Usuario</th>
                    <th className="px-5 py-3 font-medium">Rol</th>
                    <th className="px-5 py-3 font-medium">Estado</th>
                    <th className="px-5 py-3 font-medium">Fecha de registro</th>
                    <th className="px-5 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-border">
                  {paginationUsuarios.paginatedItems.map((u) => {
                    const esAdmin = u.rol.toUpperCase() === "ADMINISTRADOR";
                    const esPropioUsuario = usuarioAuth?.id === u.id;

                    return (
                      <tr
                        key={u.id}
                        className="transition hover:bg-slate-50/70 dark:hover:bg-background/40"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 dark:bg-indigo-950 font-bold text-indigo-600 dark:text-indigo-400 text-xs">
                              {u.nombre.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-semibold text-slate-800 dark:text-text-primary flex items-center gap-1.5">
                                <span>{u.nombre}</span>
                                {esPropioUsuario && (
                                  <span className="rounded bg-indigo-100 dark:bg-indigo-900/50 px-1.5 py-0.2 text-[9px] font-bold text-indigo-700 dark:text-indigo-300">
                                    Tú
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-400 dark:text-text-secondary">
                                {u.email}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[10.5px] font-semibold ${
                              esAdmin
                                ? "bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                            }`}
                          >
                            <ShieldCheck size={12} />
                            <span>{u.rol}</span>
                          </span>
                        </td>

                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                              u.activo
                                ? "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400"
                                : "bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                u.activo ? "bg-emerald-500" : "bg-rose-500"
                              }`}
                            />
                            <span>{u.activo ? "Activo" : "Inactivo"}</span>
                          </span>
                        </td>

                        <td className="px-5 py-3.5 text-slate-400 dark:text-text-secondary text-[11px]">
                          {u.creado_en
                            ? new Date(u.creado_en).toLocaleDateString("es-PE", {
                                year: "numeric",
                                month: "short",
                                day: "2-digit",
                              })
                            : "—"}
                        </td>

                        <td className="relative px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setMenuAbiertoId(menuAbiertoId === u.id ? null : u.id)
                            }
                            aria-label={`Opciones de ${u.nombre}`}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-background transition"
                          >
                            <MoreHorizontal size={17} />
                          </button>

                          {menuAbiertoId === u.id && (
                            <div className="absolute right-5 top-11 z-30 w-44 rounded-xl border border-slate-200 dark:border-border bg-surface p-1 shadow-xl text-left">
                              <button
                                type="button"
                                onClick={() => abrirEditar(u)}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-700 dark:text-text-primary hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition"
                              >
                                <Pencil size={13} className="text-indigo-600" />
                                <span>Editar datos</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleCambiarEstado(u)}
                                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs transition ${
                                  u.activo
                                    ? "text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                    : "text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                                }`}
                              >
                                <Power size={13} />
                                <span>{u.activo ? "Desactivar usuario" : "Activar usuario"}</span>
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

          <TablePagination
            page={paginationUsuarios.page}
            totalPages={paginationUsuarios.totalPages}
            totalItems={paginationUsuarios.totalItems}
            pageSize={paginationUsuarios.pageSize}
            onPageChange={paginationUsuarios.setPage}
            onPageSizeChange={paginationUsuarios.setPageSize}
            startIndex={paginationUsuarios.startIndex}
            endIndex={paginationUsuarios.endIndex}
            itemName="usuarios"
          />

          <div className="border-t border-slate-100 dark:border-border bg-slate-50 dark:bg-background px-5 py-3 text-[11px] leading-relaxed text-slate-400 dark:text-text-secondary">
            • <strong>Administrador:</strong> Acceso total a productos, compras, reportes, cajas y control de usuarios.<br />
            • <strong>Cajero:</strong> Registro de ventas, consulta de catálogo y apertura/cierre de su propia caja.
          </div>
        </Panel>
      )}

      {/* ========================================================
          PESTAÑA 2: DATOS DEL NEGOCIO (CONECTADA A POSTGRESQL)
          ======================================================== */}
      {pestana === "Datos del negocio" && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)]">
          <form onSubmit={guardarNegocio}>
            <Panel>
              <TituloPanel
                titulo="Datos comerciales de la bodega"
                subtitulo="Información oficial que se imprime en los tickets térmicos y comprobantes de venta."
                icono={Store}
              />

              <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-text-primary mb-1.5">
                    Nombre comercial de la bodega *
                  </label>
                  <input
                    required
                    type="text"
                    value={negocio.nombre_comercial}
                    onChange={(e) =>
                      setNegocio((n) => ({ ...n, nombre_comercial: e.target.value }))
                    }
                    placeholder="Ej. BodegaCloud"
                    className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3.5 py-2.5 text-xs text-slate-800 dark:text-white outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-text-primary mb-1.5">
                    RUC (opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={11}
                    value={negocio.ruc}
                    onChange={(e) =>
                      setNegocio((n) => ({ ...n, ruc: e.target.value }))
                    }
                    placeholder="11 dígitos numéricos (opcional)"
                    className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3.5 py-2.5 text-xs text-slate-800 dark:text-white outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-text-primary mb-1.5">
                    Teléfono / WhatsApp de atención (opcional)
                  </label>
                  <input
                    type="text"
                    value={negocio.telefono}
                    onChange={(e) =>
                      setNegocio((n) => ({ ...n, telefono: e.target.value }))
                    }
                    placeholder="Ej. 987 654 321 (opcional)"
                    className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3.5 py-2.5 text-xs text-slate-800 dark:text-white outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-text-primary mb-1.5">
                    Correo electrónico comercial (opcional)
                  </label>
                  <input
                    type="email"
                    value={negocio.email}
                    onChange={(e) =>
                      setNegocio((n) => ({ ...n, email: e.target.value }))
                    }
                    placeholder="contacto@ejemplo.com (opcional)"
                    className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3.5 py-2.5 text-xs text-slate-800 dark:text-white outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-text-primary mb-1.5">
                    Dirección física (opcional)
                  </label>
                  <input
                    type="text"
                    value={negocio.direccion}
                    onChange={(e) =>
                      setNegocio((n) => ({ ...n, direccion: e.target.value }))
                    }
                    placeholder="Dirección del local (opcional)"
                    className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3.5 py-2.5 text-xs text-slate-800 dark:text-white outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-text-primary mb-1.5">
                    Texto al pie del ticket de venta
                  </label>
                  <input
                    type="text"
                    value={negocio.texto_ticket}
                    onChange={(e) =>
                      setNegocio((n) => ({ ...n, texto_ticket: e.target.value }))
                    }
                    placeholder="TICKET INTERNO DE VENTA — NO VÁLIDO COMO COMPROBANTE TRIBUTARIO"
                    className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3.5 py-2.5 text-xs text-slate-800 dark:text-white outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end border-t border-slate-100 dark:border-border p-4 bg-slate-50/50 dark:bg-background/50">
                <button
                  type="submit"
                  disabled={guardandoNegocio}
                  className="flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition disabled:opacity-50"
                >
                  {guardandoNegocio ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Check size={15} />
                  )}
                  <span>Guardar datos comerciales</span>
                </button>
              </div>
            </Panel>
          </form>

          {/* PANEL LATERAL: VISTA PREVIA Y VALIDACIÓN */}
          <div className="space-y-4">
            <Panel>
              <TituloPanel titulo="Vista previa del ticket" icono={FileText} />
              <div className="p-5">
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-border bg-white dark:bg-slate-900/60 p-4 font-mono text-[11px] leading-tight text-slate-800 dark:text-slate-200 shadow-sm space-y-2">
                  <div className="text-center font-bold text-sm uppercase">
                    {negocio.nombre_comercial || "BODEGACLOUD"}
                  </div>
                  {negocio.ruc && negocio.ruc.trim() && (
                    <div className="text-center text-[10px]">RUC: {negocio.ruc.trim()}</div>
                  )}
                  {negocio.direccion && negocio.direccion.trim() && (
                    <div className="text-center text-[10px] text-slate-500">{negocio.direccion.trim()}</div>
                  )}
                  {negocio.telefono && negocio.telefono.trim() && (
                    <div className="text-center text-[10px] text-slate-500">Tel: {negocio.telefono.trim()}</div>
                  )}
                  {negocio.email && negocio.email.trim() && (
                    <div className="text-center text-[9px] text-slate-400">{negocio.email.trim()}</div>
                  )}
                  <div className="border-b border-dashed border-slate-300 dark:border-border my-2" />
                  <div className="text-center text-[9.5px] font-bold text-slate-800 dark:text-slate-200 uppercase tracking-tight">
                    TICKET INTERNO DE VENTA
                  </div>
                  <div className="space-y-0.5 text-[9.5px] text-slate-500 dark:text-slate-400 my-1">
                    <div className="flex justify-between">
                      <span>Venta N.º:</span>
                      <span className="font-bold text-slate-700 dark:text-slate-300">000001</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Fecha:</span>
                      <span>{new Date().toLocaleDateString("es-PE")}</span>
                    </div>
                  </div>
                  <div className="border-b border-dashed border-slate-300 dark:border-border my-2" />
                  <div className="text-center text-[8.5px] font-bold text-slate-600 dark:text-slate-300">
                    {negocio.texto_ticket || "TICKET INTERNO DE VENTA — NO VÁLIDO COMO COMPROBANTE TRIBUTARIO"}
                  </div>
                  <div className="text-center text-[8px] italic text-slate-400">
                    (Control interno de venta sin validez fiscal)
                  </div>
                </div>
                <p className="mt-3 text-[11px] text-slate-400 dark:text-text-secondary leading-relaxed">
                  Los cambios que guardes aquí se reflejan automáticamente en los tickets generados por los cajeros y en la exportación PDF.
                </p>
              </div>
            </Panel>

            <Panel>
              <TituloPanel titulo="Medios de cobro habilitados" icono={CreditCard} />
              <div className="p-5 space-y-3 text-xs">
                {["Efectivo", "Yape", "Plin"].map((p) => (
                  <div key={p} className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <CircleCheck size={15} className="text-emerald-500" />
                      <span>{p}</span>
                    </span>
                    <span className="text-[10px] text-emerald-600 font-semibold bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded">
                      Operativo
                    </span>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      )}

      {/* ========================================================
          PESTAÑA 3: PREFERENCIAS
          ======================================================== */}
      {pestana === "Preferencias" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel>
            <TituloPanel
              titulo="Parámetros operativos"
              subtitulo="Configuración general del punto de venta."
              icono={Settings2}
            />
            <div className="p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-border">
                <div>
                  <div className="font-semibold text-slate-800 dark:text-white">Alerta de existencias bajas</div>
                  <div className="text-[11px] text-slate-400">Notificar visualmente cuando el producto llegue al stock mínimo</div>
                </div>
                <span className="text-emerald-600 font-semibold text-[11px]">Activado</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-border">
                <div>
                  <div className="font-semibold text-slate-800 dark:text-white">Control de gaveta en turnos</div>
                  <div className="text-[11px] text-slate-400">Exigir apertura de sesión de caja antes de registrar ventas</div>
                </div>
                <span className="text-emerald-600 font-semibold text-[11px]">Activado</span>
              </div>
            </div>
          </Panel>

          <Panel>
            <TituloPanel
              titulo="Formato de comprobantes"
              subtitulo="Parámetros del documento térmico."
              icono={CreditCard}
            />
            <div className="p-5 space-y-2.5 text-xs text-slate-600 dark:text-text-secondary">
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-border">
                <span>Ancho térmico</span>
                <span className="font-bold text-slate-800 dark:text-white">80 mm estándar</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-border">
                <span>Moneda operativa</span>
                <span className="font-bold text-slate-800 dark:text-white">Soles peruanos (S/)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-border">
                <span>Tipo de comprobante</span>
                <span className="font-bold text-slate-800 dark:text-white">Ticket interno de venta</span>
              </div>
            </div>
          </Panel>
        </div>
      )}

      {/* ========================================================
          PESTAÑA 4: REGISTRO DE ACTIVIDAD
          ======================================================== */}
      {pestana === "Registro de actividad" && (
        <Panel className="max-w-3xl">
          <TituloPanel
            titulo="Auditoría de acciones administrativas"
            subtitulo="Historial de eventos de seguridad y configuración."
            icono={ClipboardList}
          />
          <div className="divide-y divide-slate-100 dark:divide-border px-5 pb-5 text-xs">
            <div className="flex items-center justify-between py-3">
              <span className="font-semibold text-slate-800 dark:text-text-primary">
                Sesión administrativa activa
                <span className="ml-2 font-normal text-slate-400">· {usuarioAuth?.nombre || "Administrador"}</span>
              </span>
              <span className="text-slate-400 text-[11px]">En curso</span>
            </div>
          </div>
        </Panel>
      )}

      {/* ========================================================
          MODAL: CREAR NUEVO USUARIO
          ======================================================== */}
      {modalCrearAbierto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setModalCrearAbierto(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-2xl border border-slate-200 dark:border-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-border pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <UserPlus size={18} className="text-indigo-600" />
                Registrar nuevo usuario
              </h3>
              <button
                type="button"
                onClick={() => setModalCrearAbierto(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-background"
              >
                <X size={18} />
              </button>
            </div>

            {errorFormNuevo && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
                <AlertCircle size={15} className="shrink-0" />
                <span>{errorFormNuevo}</span>
              </div>
            )}

            <form onSubmit={handleCrearUsuario} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-text-primary mb-1">
                  Nombre completo *
                </label>
                <input
                  required
                  type="text"
                  placeholder="Ej. Carmen Sandoval"
                  value={formNuevo.nombre}
                  onChange={(e) =>
                    setFormNuevo((f) => ({ ...f, nombre: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs text-slate-800 dark:text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-text-primary mb-1">
                  Correo electrónico *
                </label>
                <input
                  required
                  type="email"
                  placeholder="carmen@bodegacloud.pe"
                  value={formNuevo.email}
                  onChange={(e) =>
                    setFormNuevo((f) => ({ ...f, email: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs text-slate-800 dark:text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-text-primary mb-1">
                  Rol en el sistema *
                </label>
                <select
                  value={formNuevo.rol}
                  onChange={(e) =>
                    setFormNuevo((f) => ({ ...f, rol: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs text-slate-800 dark:text-white outline-none focus:border-indigo-500"
                >
                  <option value="CAJERO">Cajero (Ventas y caja diaria)</option>
                  <option value="ADMINISTRADOR">Administrador (Acceso total)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-text-primary mb-1">
                  Contraseña inicial *
                </label>
                <div className="relative">
                  <input
                    required
                    type={mostrarPasswordNuevo ? "text" : "password"}
                    placeholder="Mínimo 6 caracteres"
                    value={formNuevo.password}
                    onChange={(e) =>
                      setFormNuevo((f) => ({ ...f, password: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3 pr-9 py-2 text-xs text-slate-800 dark:text-white outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarPasswordNuevo(!mostrarPasswordNuevo)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {mostrarPasswordNuevo ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                <p className="mt-1 text-[10.5px] text-slate-400">
                  La contraseña se almacenará cifrada con hash seguro bcryptjs en PostgreSQL.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-border">
                <button
                  type="button"
                  onClick={() => setModalCrearAbierto(false)}
                  className="rounded-xl border border-slate-200 dark:border-border px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-background"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoUsuario}
                  className="flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-50"
                >
                  {guardandoUsuario && <Loader2 size={13} className="animate-spin" />}
                  <span>Registrar usuario</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: EDITAR USUARIO
          ======================================================== */}
      {modalEditarAbierto && usuarioAEditar && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setModalEditarAbierto(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-2xl border border-slate-200 dark:border-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-border pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Pencil size={17} className="text-indigo-600" />
                Editar usuario #{usuarioAEditar.id}
              </h3>
              <button
                type="button"
                onClick={() => setModalEditarAbierto(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-background"
              >
                <X size={18} />
              </button>
            </div>

            {errorFormEditar && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
                <AlertCircle size={15} className="shrink-0" />
                <span>{errorFormEditar}</span>
              </div>
            )}

            <form onSubmit={handleEditarUsuario} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-text-primary mb-1">
                  Nombre completo
                </label>
                <input
                  required
                  type="text"
                  value={formEditar.nombre}
                  onChange={(e) =>
                    setFormEditar((f) => ({ ...f, nombre: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs text-slate-800 dark:text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-text-primary mb-1">
                  Correo electrónico
                </label>
                <input
                  required
                  type="email"
                  value={formEditar.email}
                  onChange={(e) =>
                    setFormEditar((f) => ({ ...f, email: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs text-slate-800 dark:text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-text-primary mb-1">
                  Rol en el sistema
                </label>
                <select
                  value={formEditar.rol}
                  onChange={(e) =>
                    setFormEditar((f) => ({ ...f, rol: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs text-slate-800 dark:text-white outline-none focus:border-indigo-500"
                >
                  <option value="CAJERO">Cajero</option>
                  <option value="ADMINISTRADOR">Administrador</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-text-primary mb-1">
                  Nueva contraseña (opcional)
                </label>
                <div className="relative">
                  <input
                    type={mostrarPasswordEditar ? "text" : "password"}
                    placeholder="Dejar en blanco para mantener la actual"
                    value={formEditar.password}
                    onChange={(e) =>
                      setFormEditar((f) => ({ ...f, password: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3 pr-9 py-2 text-xs text-slate-800 dark:text-white outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarPasswordEditar(!mostrarPasswordEditar)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {mostrarPasswordEditar ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-border">
                <button
                  type="button"
                  onClick={() => setModalEditarAbierto(false)}
                  className="rounded-xl border border-slate-200 dark:border-border px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-background"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoUsuario}
                  className="flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-50"
                >
                  {guardandoUsuario && <Loader2 size={13} className="animate-spin" />}
                  <span>Guardar cambios</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
