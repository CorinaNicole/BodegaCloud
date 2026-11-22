import { useState } from "react";

import { Store, Check, Users, UserPlus, MoreHorizontal, Wallet, LockKeyhole, ArrowLeftRight, CircleCheck, ShieldCheck, Settings2, Bell, CreditCard, ClipboardList, X, ChevronDown } from "lucide-react";



const inicial = { nombre: "Bodega San Martín", ruc: "20609384715", telefono: "987 654 321", correo: "hola@bodegasanmartin.pe", direccion: "Av. Bolívar 1280", ciudad: "Pueblo Libre, Lima" };

const usuariosIniciales = [

  { id: 1, nombre: "Mariela Quispe Tú", correo: "mariela@bodegasanmartin.pe", rol: "Administrador", estado: "Activo" },

  { id: 2, nombre: "Lucía Rojas", correo: "lucia@bodegasanmartin.pe", rol: "Cajero", estado: "Activo" },

  { id: 3, nombre: "Diego Flores", correo: "diego@bodegasanmartin.pe", rol: "Cajero", estado: "Activo" },

];

const campos = [ ["nombre", "Nombre comercial"], ["ruc", "RUC"], ["telefono", "Teléfono / WhatsApp"], ["correo", "Correo del negocio"], ["direccion", "Dirección"], ["ciudad", "Distrito y ciudad"] ];

const dinero = n => `S/ ${Number(n).toFixed(2)}`;



function Panel({ children, className = "" }) { return <section className={`min-w-0 rounded-xl border border-slate-200 dark:border-border bg-surface shadow-sm ${className}`}>{children}</section>; }

function TituloPanel({ titulo, subtitulo, icono: Icono, accion }) { return <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-3"><div><h2 className="text-sm font-semibold text-slate-800 dark:text-text-primary">{titulo}</h2>{subtitulo && <p className="mt-1 text-[11px] text-slate-400 dark:text-text-secondary">{subtitulo}</p>}</div>{accion || (Icono && <Icono size={17} className="text-slate-400 dark:text-text-secondary" />)}</div>; }



export default function AdministracionPage() {

  const [pestana, setPestana] = useState("Mi negocio");

  const [negocio, setNegocio] = useState(inicial);

  const [guardado, setGuardado] = useState(inicial);

  const [usuarios, setUsuarios] = useState(usuariosIniciales);

  const [menuUsuario, setMenuUsuario] = useState(null);

  const [modal, setModal] = useState("");

  const [aviso, setAviso] = useState("");

  const [invitacion, setInvitacion] = useState({ nombre: "", correo: "", rol: "Cajero" });
  const [rolAbierto, setRolAbierto] = useState(false);

  const [cajaAbierta, setCajaAbierta] = useState(true);

  const [preferencias, setPreferencias] = useState({ stock: true, ventas: true, comprobante: true });

  const [actividad, setActividad] = useState([{ id: 1, accion: "Configuración inicial del negocio", fecha: "08 nov. 2026", usuario: "Mariela Quispe" }]);

  const registrar = (accion) => setActividad(a => [{ id: Date.now(), accion, fecha: "08 nov. 2026", usuario: "Mariela Quispe" }, ...a]);

  const guardar = () => { setGuardado({ ...negocio }); setAviso("Datos guardados en esta demostración. Aún no se envían al backend."); registrar("Actualizó los datos del negocio"); };

  const invitar = (e) => { e.preventDefault(); if (!invitacion.nombre.trim() || !invitacion.correo.trim()) return; setUsuarios(u => [...u, { ...invitacion, id: Date.now(), estado: "Pendiente" }]); setModal(""); setInvitacion({ nombre: "", correo: "", rol: "Cajero" }); setAviso("Usuario añadido a la demostración; no se ha enviado ninguna invitación real."); registrar("Agregó un usuario de demostración"); };

  const cambiarEstado = (u) => { setUsuarios(a => a.map(x => x.id === u.id ? { ...x, estado: x.estado === "Activo" ? "Inactivo" : "Activo" } : x)); setMenuUsuario(null); registrar("Cambió el estado de un usuario"); };

  return <div className="space-y-4 pb-6 text-slate-700 dark:text-text-primary">

    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold text-slate-800 dark:text-text-primary">Administración</h1><p className="mt-1 text-xs text-slate-400 dark:text-text-secondary">Tu bodega, tu equipo y la operación diaria en un solo lugar.</p></div><button type="button" onClick={guardar} className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-700"><Check size={15}/> Guardar cambios</button></div>

    <div className="flex flex-wrap gap-5 border-b border-slate-200 dark:border-border">{["Mi negocio", "Preferencias", "Suscripción", "Registro de actividad"].map(t => <button key={t} type="button" onClick={() => setPestana(t)} className={`border-b-2 pb-3 text-xs transition ${pestana === t ? "border-indigo-500 font-semibold text-indigo-600 dark:text-indigo-300" : "border-transparent text-slate-400 dark:text-text-secondary hover:text-indigo-500 dark:hover:text-indigo-300"}`}>{t}</button>)}</div>

    {aviso && <div role="status" className="flex items-center justify-between gap-2 rounded-lg border border-indigo-100 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950 px-3 py-2 text-xs text-indigo-700 dark:text-indigo-200"><span>{aviso}</span><button onClick={() => setAviso("")} aria-label="Cerrar aviso"><X size={15}/></button></div>}

    {pestana === "Mi negocio" && <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(290px,1fr)]">

      <div className="space-y-4">

        <Panel><TituloPanel titulo="Datos del negocio" subtitulo="Se mostrarán en tus comprobantes de venta." icono={Store}/><div className="grid grid-cols-1 gap-x-4 gap-y-3 px-4 pb-4 sm:grid-cols-2">{campos.map(([id, etiqueta]) => <label key={id} className="block min-w-0"><span className="mb-1.5 block text-[11px] text-slate-500 dark:text-text-secondary">{etiqueta}</span><input value={negocio[id]} onChange={e => setNegocio(n => ({ ...n, [id]: e.target.value }))} className="w-full rounded-lg border border-slate-200 dark:border-border bg-surface px-3 py-2.5 text-xs text-slate-700 dark:text-text-primary outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-50 dark:focus:ring-indigo-950" /></label>)}</div></Panel>

        <Panel><TituloPanel titulo="Usuarios y roles" subtitulo={`${usuarios.length} usuarios con acceso al negocio`} accion={<button onClick={() => setModal("invitar")} className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-border px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-background"><UserPlus size={15}/> Invitar usuario</button>}/><div className="overflow-x-auto"><table className="w-full min-w-[500px] text-left text-xs"><thead className="bg-slate-50 dark:bg-background text-[11px] text-slate-400 dark:text-text-secondary"><tr><th className="px-4 py-3 font-medium">Usuario</th><th className="px-4 py-3 font-medium">Rol</th><th className="px-4 py-3 font-medium">Estado</th><th className="px-4 py-3"></th></tr></thead><tbody>{usuarios.map(u => <tr key={u.id} className="border-t border-slate-100 dark:border-border"><td className="px-4 py-3"><div className="font-medium text-slate-700 dark:text-text-primary">{u.nombre}</div><div className="mt-0.5 text-[11px] text-slate-400 dark:text-text-secondary">{u.correo}</div></td><td className="px-4 py-3"><span className={`rounded-md px-2 py-1 text-[10px] ${u.rol === "Administrador" ? "bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-text-secondary"}`}>{u.rol}</span></td><td className="px-4 py-3"><span className={`rounded-md px-2 py-1 text-[10px] ${u.estado === "Activo" ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-300" : u.estado === "Pendiente" ? "bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-300" : "bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-300"}`}>{u.estado}</span></td><td className="relative px-4 py-3 text-right"><button onClick={() => setMenuUsuario(menuUsuario === u.id ? null : u.id)} aria-label={`Opciones de ${u.nombre}`} className="rounded-md p-1.5 text-slate-400 dark:text-text-secondary hover:bg-slate-100 dark:hover:bg-slate-800"><MoreHorizontal size={17}/></button>{menuUsuario === u.id && <div className="absolute right-3 top-10 z-20 w-44 rounded-lg border border-slate-200 dark:border-border bg-surface p-1 text-left shadow-lg"><button onClick={() => cambiarEstado(u)} className="w-full rounded-md px-3 py-2 text-left text-xs hover:bg-indigo-50 dark:hover:bg-indigo-950">{u.estado === "Activo" ? "Desactivar usuario" : "Activar usuario"}</button></div>}</td></tr>)}</tbody></table></div><div className="border-t border-slate-100 dark:border-border bg-slate-50 dark:bg-background px-4 py-3 text-[11px] leading-relaxed text-slate-400 dark:text-text-secondary">Administrador: acceso total, reportes y configuración.<br/>Cajero: registrar ventas y consultar existencias, sin modificar costos.</div></Panel>

      </div>

      <div className="space-y-4"><Panel><div className="flex items-center justify-between px-4 pt-4"><h2 className="text-sm font-semibold text-slate-800 dark:text-text-primary">Caja del día</h2><span className={`rounded-md px-2 py-1 text-[10px] ${cajaAbierta ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-300" : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-text-secondary"}`}>{cajaAbierta ? "Abierta" : "Cerrada"}</span></div><div className="px-4 pb-4"><p className="mt-2 text-[11px] text-slate-400 dark:text-text-secondary">Efectivo esperado en caja</p><p className="mt-1 text-3xl font-medium tracking-tight text-slate-800 dark:text-text-primary">{dinero(658.5)}</p><div className="mt-4 space-y-2 text-xs">{[["Fondo de apertura",150],["Ventas en efectivo",508.5],["Ingresos / egresos",0]].map(([n,v]) => <div key={n} className="flex justify-between gap-2"><span className="text-slate-400 dark:text-text-secondary">{n}</span><span className="font-medium text-slate-600 dark:text-text-secondary">{dinero(v)}</span></div>)}</div><p className="mt-4 border-t border-slate-100 dark:border-border pt-3 text-[11px] text-slate-400 dark:text-text-secondary">Caja 01 · Abierta por Mariela a las 07:30</p><div className="mt-3 grid grid-cols-2 gap-2"><button onClick={() => setModal("movimientos")} className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-border px-2 py-2.5 text-xs hover:bg-slate-50 dark:hover:bg-background"><ArrowLeftRight size={14}/> Movimientos</button><button onClick={() => setModal("caja")} className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-border px-2 py-2.5 text-xs hover:bg-slate-50 dark:hover:bg-background"><LockKeyhole size={14}/> {cajaAbierta ? "Cerrar caja" : "Abrir caja"}</button></div></div></Panel>

        <Panel><TituloPanel titulo="Operación y comprobantes"/><div className="px-4 pb-4"><p className="text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-text-secondary">Medios de pago habilitados</p><div className="mt-3 grid grid-cols-2 gap-y-3 text-xs">{["Efectivo", "Tarjeta", "Yape", "Plin"].map(p => <span key={p} className="flex items-center gap-2"><CircleCheck size={15} className="text-emerald-500 dark:text-emerald-300"/>{p}</span>)}</div><p className="mt-3 text-[11px] text-slate-400 dark:text-text-secondary">Yape y Plin: 987 654 321 · Mariela Quispe</p><div className="mt-4 space-y-2 border-t border-slate-100 dark:border-border pt-4 text-xs">{[["Moneda", "Sol peruano (S/)"],["Impuesto", "IGV 18% incluido"],["Boleta electrónica", "Serie B001"]].map(([a,b]) => <div key={a} className="flex justify-between gap-2"><span className="text-slate-400 dark:text-text-secondary">{a}</span><span className="text-right font-medium text-slate-600 dark:text-text-secondary">{b}</span></div>)}</div><button onClick={() => {setPestana("Preferencias"); setAviso("Configuración de comprobantes de demostración.");}} className="mt-4 text-xs font-medium text-indigo-600 dark:text-indigo-300 hover:underline">Configurar comprobantes →</button></div></Panel></div>

    </div>}

    {pestana === "Preferencias" && <div className="grid gap-4 lg:grid-cols-2"><Panel><TituloPanel titulo="Preferencias del negocio" subtitulo="Configura cómo deseas trabajar en BodegaCloud." icono={Settings2}/><div className="space-y-4 px-4 pb-4">{[["stock","Alertas de stock bajo","Mostrar avisos cuando los productos necesiten reposición"],["ventas","Notificaciones de ventas","Mostrar avisos de operaciones realizadas"],["comprobante","Comprobante de venta","Preparar un ticket al completar la venta"]].map(([id,t,d]) => <label key={id} className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-slate-100 dark:border-border p-3"><span><span className="block text-xs font-medium text-slate-700 dark:text-text-primary">{t}</span><span className="mt-1 block text-[11px] text-slate-400 dark:text-text-secondary">{d}</span></span><input type="checkbox" checked={preferencias[id]} onChange={e => setPreferencias(p => ({...p,[id]:e.target.checked}))} className="h-4 w-4 accent-indigo-600"/></label>)}</div></Panel><Panel><TituloPanel titulo="Comprobantes" subtitulo="Configuración visual de demostración." icono={CreditCard}/><div className="space-y-3 px-4 pb-4 text-xs"><div className="flex justify-between"><span className="text-slate-400 dark:text-text-secondary">Serie</span><span>B001</span></div><div className="flex justify-between"><span className="text-slate-400 dark:text-text-secondary">Moneda</span><span>Soles (S/)</span></div><div className="flex justify-between"><span className="text-slate-400 dark:text-text-secondary">IGV</span><span>18% incluido</span></div><p className="rounded-lg bg-amber-50 dark:bg-amber-950 p-3 text-[11px] text-amber-700 dark:text-amber-300">La emisión electrónica real requiere integración con el backend y el proveedor correspondiente.</p></div></Panel></div>}

    {pestana === "Suscripción" && <Panel className="max-w-xl"><TituloPanel titulo="Plan de BodegaCloud" subtitulo="Información de suscripción de demostración." icono={ShieldCheck}/><div className="space-y-3 px-4 pb-5"><span className="inline-block rounded-md bg-indigo-50 dark:bg-indigo-950 px-3 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-300">Plan de prueba</span><p className="text-sm text-slate-600 dark:text-text-secondary">La gestión de suscripciones y pagos estará disponible cuando se integre el servicio correspondiente.</p></div></Panel>}

    {pestana === "Registro de actividad" && <Panel className="max-w-3xl"><TituloPanel titulo="Registro de actividad" subtitulo="Acciones realizadas durante esta sesión de demostración." icono={ClipboardList}/><div className="divide-y divide-slate-100 dark:divide-border">{actividad.map(a => <div key={a.id} className="flex flex-wrap justify-between gap-2 px-4 py-3 text-xs"><span className="font-medium text-slate-700 dark:text-text-primary">{a.accion}<span className="ml-2 font-normal text-slate-400 dark:text-text-secondary">· {a.usuario}</span></span><span className="text-slate-400 dark:text-text-secondary">{a.fecha}</span></div>)}</div></Panel>}

    <p className="flex items-center gap-2 text-[11px] text-slate-400 dark:text-text-secondary"><ShieldCheck size={14}/> Solo los administradores pueden editar los datos del negocio y gestionar los permisos del equipo. Datos de demostración.</p>

    {modal && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/60 p-4" onMouseDown={e => { if (e.target === e.currentTarget) setModal(""); }}><div role="dialog" aria-modal="true" className="w-full max-w-md rounded-xl bg-surface p-5 shadow-xl"><div className="flex items-center justify-between gap-2"><h3 className="text-lg font-semibold text-slate-800 dark:text-text-primary">{modal === "invitar" ? "Invitar usuario" : modal === "movimientos" ? "Movimientos de caja" : cajaAbierta ? "Cerrar caja" : "Abrir caja"}</h3><button onClick={() => setModal("")} aria-label="Cerrar"><X size={18}/></button></div>{modal === "invitar" ? <form onSubmit={invitar} className="mt-4 space-y-3">{[["nombre","Nombre completo"],["correo","Correo electrónico"]].map(([id,t]) => <label key={id} className="block text-xs text-slate-600 dark:text-text-secondary">{t}<input required type={id === "correo" ? "email" : "text"} value={invitacion[id]} onChange={e => setInvitacion(i => ({...i,[id]:e.target.value}))} className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-border px-3 py-2.5 outline-none focus:border-indigo-400"/></label>)}<div className="block text-xs text-slate-600 dark:text-text-secondary">Rol
              <div className="relative mt-1.5">
                {rolAbierto && (
                  <button type="button" aria-label="Cerrar opciones de rol" className="fixed inset-0 z-10 cursor-default" onClick={() => setRolAbierto(false)} />
                )}
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={rolAbierto}
                  onClick={() => setRolAbierto(v => !v)}
                  className={`relative z-10 flex w-full items-center gap-2 rounded-lg border bg-surface px-3 py-2.5 text-left text-xs transition focus:outline-none ${rolAbierto ? "border-indigo-400 ring-2 ring-indigo-50 dark:ring-indigo-950" : "border-slate-200 dark:border-border hover:border-indigo-300 dark:hover:border-indigo-600"}`}
                >
                  <ShieldCheck size={16} className="shrink-0 text-indigo-500 dark:text-indigo-300" />
                  <span className="flex-1 text-slate-700 dark:text-text-primary">{invitacion.rol}</span>
                  <ChevronDown size={15} className={`text-slate-400 dark:text-text-secondary transition-transform ${rolAbierto ? "rotate-180" : ""}`} />
                </button>
                {rolAbierto && (
                  <div role="listbox" aria-label="Rol" className="absolute left-0 right-0 top-full z-20 mt-1 rounded-lg border border-slate-200 dark:border-border bg-surface p-1 shadow-lg">
                    {["Cajero", "Administrador"].map(opcion => (
                      <button
                        key={opcion}
                        type="button"
                        role="option"
                        aria-selected={invitacion.rol === opcion}
                        onClick={() => { setInvitacion(i => ({ ...i, rol: opcion })); setRolAbierto(false); }}
                        className={`flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-left text-xs transition ${invitacion.rol === opcion ? "bg-indigo-50 dark:bg-indigo-950 font-medium text-indigo-600 dark:text-indigo-300" : "text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background"}`}
                      >
                        {opcion === "Administrador" ? <ShieldCheck size={15} /> : <Users size={15} />}
                        <span className="flex-1">{opcion}</span>
                        {invitacion.rol === opcion && <Check size={15} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div><p className="text-[11px] text-slate-400 dark:text-text-secondary">Se añadirá un usuario de demostración; no se enviará un correo real.</p><button type="submit" className="w-full rounded-lg bg-indigo-600 py-2.5 text-xs font-medium text-white">Agregar usuario</button></form> : modal === "movimientos" ? <div className="mt-4 space-y-3 text-xs"><div className="flex justify-between"><span>Fondo de apertura</span><span>S/ 150.00</span></div><div className="flex justify-between"><span>Ventas en efectivo</span><span>S/ 508.50</span></div><div className="flex justify-between border-t pt-3 font-semibold"><span>Total esperado</span><span>S/ 658.50</span></div><button onClick={() => setModal("")} className="w-full rounded-lg border border-slate-200 dark:border-border py-2.5">Cerrar</button></div> : <div className="mt-4 space-y-4"><p className="text-sm text-slate-600 dark:text-text-secondary">¿Deseas {cajaAbierta ? "cerrar" : "abrir"} la caja de demostración? No se registrará ningún movimiento real.</p><div className="flex justify-end gap-2"><button onClick={() => setModal("")} className="rounded-lg border border-slate-200 dark:border-border px-4 py-2 text-xs">Cancelar</button><button onClick={() => {setCajaAbierta(v => !v); registrar(cajaAbierta ? "Cerró la caja (demo)" : "Abrió la caja (demo)"); setModal(""); setAviso("Estado de caja actualizado solo en esta demostración.");}} className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white">Confirmar</button></div></div>}</div></div>}

  </div>;

}
