import { useMemo, useState } from "react";
import {
  Search, Download, CalendarDays, ChevronDown, SlidersHorizontal, X,
  Printer, Send, CheckCircle2, Info, ChevronLeft, ChevronRight,
  ReceiptText, Check, Wallet, CreditCard, Smartphone
} from "lucide-react";

const VENTAS_INICIALES = [
  { id: "B001-000128", hora: "16:42", cajero: "Lucía", pago: "Yape", total: 22.5, estado: "Completada", fecha: "2026-11-08", cliente: "Cliente general", caja: "Caja 01", productos: [{ nombre: "Leche Gloria 400 g", cantidad: 2, precio: 4.5 }, { nombre: "Arroz Costeño 1 kg", cantidad: 1, precio: 5.5 }, { nombre: "Inca Kola 1.5 L", cantidad: 1, precio: 8 }], operacion: "846291" },
  { id: "B001-000127", hora: "16:35", cajero: "Mariela", pago: "Efectivo", total: 15, estado: "Completada", fecha: "2026-11-08", cliente: "Cliente frecuente", caja: "Caja 01", productos: [{ nombre: "Galletas Soda Field", cantidad: 2, precio: 3.8 }, { nombre: "Aceite Primor 1 L", cantidad: 1, precio: 7.4 }] },
  { id: "B001-000126", hora: "16:28", cajero: "Lucía", pago: "Tarjeta", total: 38, estado: "Completada", fecha: "2026-11-08", cliente: "Cliente general", caja: "Caja 01", productos: [{ nombre: "Productos varios", cantidad: 1, precio: 38 }] },
  { id: "B001-000125", hora: "16:20", cajero: "Lucía", pago: "Plin", total: 12.5, estado: "Completada", fecha: "2026-11-08", cliente: "Cliente general", caja: "Caja 01", productos: [{ nombre: "Productos varios", cantidad: 1, precio: 12.5 }] },
  { id: "B001-000124", hora: "16:12", cajero: "Mariela", pago: "Efectivo", total: 28.5, estado: "Completada", fecha: "2026-11-08", cliente: "Cliente frecuente", caja: "Caja 01", productos: [{ nombre: "Productos varios", cantidad: 1, precio: 28.5 }] },
  { id: "B001-000123", hora: "16:05", cajero: "Lucía", pago: "Yape", total: 6, estado: "Completada", fecha: "2026-11-08", cliente: "Cliente general", caja: "Caja 01", productos: [{ nombre: "Agua San Luis", cantidad: 3, precio: 2 }] },
  { id: "B001-000122", hora: "15:54", cajero: "Mariela", pago: "Tarjeta", total: 9.9, estado: "Anulada", fecha: "2026-11-08", cliente: "Cliente general", caja: "Caja 01", productos: [{ nombre: "Detergente Bolívar", cantidad: 1, precio: 9.9 }] },
  { id: "B001-000121", hora: "15:45", cajero: "Lucía", pago: "Efectivo", total: 18.9, estado: "Completada", fecha: "2026-11-08", cliente: "Cliente general", caja: "Caja 01", productos: [{ nombre: "Productos varios", cantidad: 1, precio: 18.9 }] },
  { id: "B001-000120", hora: "15:33", cajero: "Mariela", pago: "Plin", total: 11, estado: "Completada", fecha: "2026-11-07", cliente: "Cliente general", caja: "Caja 01", productos: [{ nombre: "Arroz Costeño", cantidad: 2, precio: 5.5 }] }
];

const dinero = (valor) => `S/ ${Number(valor).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fechaBonita = (fecha) => new Date(`${fecha}T12:00:00`).toLocaleDateString("es-PE", { day: "2-digit", month: "short", year: "numeric" });

function Filtro({ icono: Icono, valor, opciones, onChange, abierto, onAbrir, ancho = "w-44" }) {
  return (
    <div className={`relative ${ancho}`}>
      <button type="button" onClick={onAbrir} aria-expanded={abierto} className={`flex h-10 w-full items-center gap-2 rounded-lg border bg-surface px-3 text-xs transition ${abierto ? "border-indigo-400 text-indigo-600 dark:text-indigo-300" : "border-slate-200 dark:border-border text-slate-600 dark:text-text-secondary hover:border-indigo-300 dark:hover:border-indigo-600"}`}>
        <Icono size={15} className="shrink-0" />
        <span className="min-w-0 flex-1 truncate text-left">{valor}</span>
        <ChevronDown size={14} className={`shrink-0 transition-transform ${abierto ? "rotate-180" : ""}`} />
      </button>
      {abierto && (
        <div className="absolute right-0 top-[calc(100%+6px)] z-30 min-w-full rounded-xl border border-slate-200 dark:border-border bg-surface p-1.5 shadow-xl">
          {opciones.map((opcion) => (
            <button key={opcion.valor} type="button" onClick={() => onChange(opcion.valor)} className={`flex w-full items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-left text-xs transition ${valor === opcion.etiqueta ? "bg-indigo-50 dark:bg-indigo-950 font-medium text-indigo-600 dark:text-indigo-300" : "text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background"}`}>
              <span className="whitespace-nowrap">{opcion.etiqueta}</span>
              {valor === opcion.etiqueta && <Check size={14} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function VentasPage() {
  const [ventas, setVentas] = useState(VENTAS_INICIALES);
  const [seleccionada, setSeleccionada] = useState("B001-000128");
  const [busqueda, setBusqueda] = useState("");
  const [fecha, setFecha] = useState("2026-11-08");
  const [pago, setPago] = useState("Todos los pagos");
  const [estado, setEstado] = useState("Todos los estados");
  const [menuAbierto, setMenuAbierto] = useState(null);
  const [pagina, setPagina] = useState(1);
  const [mensaje, setMensaje] = useState("");
  const [confirmarAnulacion, setConfirmarAnulacion] = useState(false);

  const filtradas = useMemo(() => ventas.filter((venta) => {
    const texto = busqueda.trim().toLowerCase();
    return (!texto || `${venta.id} ${venta.cliente} ${venta.cajero}`.toLowerCase().includes(texto)) &&
      (fecha === "Todas" || venta.fecha === fecha) &&
      (pago === "Todos los pagos" || venta.pago === pago) &&
      (estado === "Todos los estados" || venta.estado === estado);
  }), [ventas, busqueda, fecha, pago, estado]);

  const totalVendido = filtradas.filter((v) => v.estado === "Completada").reduce((s, v) => s + v.total, 0);
  const completadas = filtradas.filter((v) => v.estado === "Completada").length;
  const anuladas = filtradas.filter((v) => v.estado === "Anulada").length;
  const porPagina = 7;
  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / porPagina));
  const paginaActual = Math.min(pagina, totalPaginas);
  const visibles = filtradas.slice((paginaActual - 1) * porPagina, paginaActual * porPagina);
  const detalle = ventas.find((v) => v.id === seleccionada);
  const fechaEtiqueta = fecha === "Todas" ? "Todas las fechas" : `Hoy, ${fechaBonita(fecha)}`;

  function actualizarFiltro(setter, valor) { setter(valor); setPagina(1); setMenuAbierto(null); }
  function exportar() {
    const filas = [["Comprobante", "Fecha", "Hora", "Cajero", "Cliente", "Pago", "Total", "Estado"], ...filtradas.map((v) => [v.id, v.fecha, v.hora, v.cajero, v.cliente, v.pago, v.total, v.estado])];
    const contenido = filas.map((fila) => fila.map((celda) => `"${String(celda).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", contenido], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = "bodegacloud_ventas.csv"; a.click(); URL.revokeObjectURL(url);
    setMensaje("Se exportó el listado filtrado en formato CSV.");
  }
  function anular() {
    if (!detalle || detalle.estado === "Anulada") return;
    setVentas((actuales) => actuales.map((v) => v.id === detalle.id ? { ...v, estado: "Anulada" } : v));
    setConfirmarAnulacion(false);
    setMensaje("Venta anulada solo en esta demostración. No se modificó el backend.");
  }
  function imprimir() {
    if (!detalle) return;
    setMensaje(`Impresión de ${detalle.id}: pendiente de conectar con la ticketera.`);
  }
  function enviar() { setMensaje("El envío del comprobante estará disponible al integrar el backend."); }

  return (
    <div className="space-y-4 pb-6 text-slate-700 dark:text-text-primary" onKeyDown={(e) => { if (e.key === "Escape") { setMenuAbierto(null); setConfirmarAnulacion(false); } }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800 dark:text-text-primary">Historial de ventas</h1>
          <p className="mt-1 text-xs text-slate-400 dark:text-text-secondary">Consulta cada operación y encuentra todos sus detalles.</p>
        </div>
        <button type="button" onClick={exportar} className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-border bg-surface px-3 py-2.5 text-xs text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background"><Download size={15} /> Exportar ventas</button>
      </div>

      {mensaje && <div role="status" className="flex items-center justify-between gap-3 rounded-lg border border-indigo-100 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950 px-3 py-2 text-xs text-indigo-700 dark:text-indigo-200"><span>{mensaje}</span><button type="button" onClick={() => setMensaje("")} aria-label="Cerrar aviso"><X size={15}/></button></div>}

      <div className="flex flex-wrap gap-2">
        <div className="flex min-w-[230px] flex-1 items-center gap-2 rounded-lg border border-slate-200 dark:border-border bg-surface px-3 focus-within:border-indigo-400">
          <Search size={16} className="shrink-0 text-slate-400 dark:text-text-secondary" />
          <input value={busqueda} onChange={(e) => actualizarFiltro(setBusqueda, e.target.value)} placeholder="Buscar comprobante o cliente" className="h-10 min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-slate-400 dark:placeholder:text-text-secondary" />
          {busqueda ? <button type="button" onClick={() => actualizarFiltro(setBusqueda, "")} aria-label="Limpiar búsqueda"><X size={14}/></button> : <span className="text-[10px] text-slate-400 dark:text-text-secondary">⌘ K</span>}
        </div>
        <Filtro icono={CalendarDays} valor={fechaEtiqueta} abierto={menuAbierto === "fecha"} onAbrir={() => setMenuAbierto(menuAbierto === "fecha" ? null : "fecha")} onChange={(v) => actualizarFiltro(setFecha, v)} ancho="w-[170px]" opciones={[{ valor: "2026-11-08", etiqueta: "Hoy, 08 nov 2026" }, { valor: "2026-11-07", etiqueta: "07 nov 2026" }, { valor: "Todas", etiqueta: "Todas las fechas" }]} />
        <Filtro icono={ChevronDown} valor={pago} abierto={menuAbierto === "pago"} onAbrir={() => setMenuAbierto(menuAbierto === "pago" ? null : "pago")} onChange={(v) => actualizarFiltro(setPago, v)} ancho="w-[150px]" opciones={["Todos los pagos", "Efectivo", "Tarjeta", "Yape", "Plin"].map((v) => ({ valor: v, etiqueta: v }))} />
        <Filtro icono={SlidersHorizontal} valor={estado} abierto={menuAbierto === "estado"} onAbrir={() => setMenuAbierto(menuAbierto === "estado" ? null : "estado")} onChange={(v) => actualizarFiltro(setEstado, v)} ancho="w-[165px]" opciones={["Todos los estados", "Completada", "Anulada"].map((v) => ({ valor: v, etiqueta: v }))} />
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_365px]">
        <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 dark:border-border bg-surface shadow-sm">
          <div className="flex items-start justify-between gap-3 px-4 py-4">
            <div><h2 className="text-sm font-semibold text-slate-800 dark:text-text-primary">Ventas {fecha === "2026-11-08" ? "de hoy" : "registradas"}</h2><p className="mt-1 text-[11px] text-slate-400 dark:text-text-secondary">{completadas} completadas · {anuladas} anuladas</p></div>
            <div className="text-right"><p className="text-lg font-semibold text-slate-800 dark:text-text-primary">{dinero(totalVendido)}</p><p className="text-[11px] text-slate-400 dark:text-text-secondary">Total vendido</p></div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[610px] text-left text-xs">
              <thead className="bg-slate-50 dark:bg-background text-[11px] text-slate-400 dark:text-text-secondary"><tr>
                <th className="px-4 py-3 font-medium">Comprobante</th><th className="px-3 py-3 font-medium">Hora</th><th className="px-3 py-3 font-medium">Cajero</th><th className="px-3 py-3 font-medium">Pago</th><th className="px-3 py-3 font-medium">Total</th><th className="px-3 py-3 font-medium">Estado</th>
              </tr></thead>
              <tbody>
                {visibles.map((v) => <tr key={v.id} onClick={() => { setSeleccionada(v.id); setConfirmarAnulacion(false); }} className={`cursor-pointer border-t border-slate-100 dark:border-border transition hover:bg-indigo-50/60 dark:hover:bg-indigo-950/60 ${seleccionada === v.id ? "bg-indigo-50 dark:bg-indigo-950" : ""}`}>
                  <td className="px-4 py-4 font-medium text-slate-700 dark:text-text-primary">{v.id}</td><td className="px-3 py-4 text-slate-500 dark:text-text-secondary">{v.hora}</td><td className="px-3 py-4 text-slate-500 dark:text-text-secondary">{v.cajero}</td><td className="px-3 py-4 text-slate-500 dark:text-text-secondary">{v.pago}</td><td className="px-3 py-4 text-slate-600 dark:text-text-secondary">{dinero(v.total)}</td>
                  <td className="px-3 py-4"><span className={`rounded-md px-2 py-1 text-[10px] ${v.estado === "Completada" ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-300" : "bg-rose-50 dark:bg-rose-950 text-rose-500 dark:text-rose-300"}`}>{v.estado}</span></td>
                </tr>)}
                {!visibles.length && <tr><td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-400 dark:text-text-secondary">No se encontraron ventas con los filtros seleccionados.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-border px-4 py-3">
            <span className="text-[11px] text-slate-400 dark:text-text-secondary">{filtradas.length ? (paginaActual - 1) * porPagina + 1 : 0}–{Math.min(paginaActual * porPagina, filtradas.length)} de {filtradas.length} registros</span>
            <div className="flex items-center gap-1.5 text-xs">
              <button type="button" disabled={paginaActual === 1} onClick={() => setPagina((p) => p - 1)} className="rounded-md border border-slate-200 dark:border-border px-3 py-2 disabled:opacity-40">Anterior</button>
              <span className="rounded-md bg-indigo-50 dark:bg-indigo-950 px-3 py-2 font-medium text-indigo-600 dark:text-indigo-300">{paginaActual}</span>
              <button type="button" disabled={paginaActual === totalPaginas} onClick={() => setPagina((p) => p + 1)} className="rounded-md border border-slate-200 dark:border-border px-3 py-2 disabled:opacity-40">Siguiente</button>
            </div>
          </div>
        </section>

        <aside className="min-w-0 rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
          {detalle ? <>
            <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-semibold text-slate-800 dark:text-text-primary">Detalle de venta</h2><button type="button" onClick={() => setSeleccionada(null)} aria-label="Cerrar detalle" className="rounded p-1 text-slate-400 dark:text-text-secondary hover:bg-slate-100 dark:hover:bg-slate-800"><X size={16}/></button></div>
            <span className={`mt-3 inline-block rounded-md px-2 py-1 text-[10px] ${detalle.estado === "Completada" ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-300" : "bg-rose-50 dark:bg-rose-950 text-rose-500 dark:text-rose-300"}`}>{detalle.estado}</span>
            <h3 className="mt-2 text-xl font-medium tracking-tight text-slate-800 dark:text-text-primary">{detalle.id}</h3>
            <p className="mt-1 text-[11px] text-slate-400 dark:text-text-secondary">Boleta electrónica · {fechaBonita(detalle.fecha)}, {detalle.hora}</p>
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 dark:bg-background p-3">
              <div><p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-text-secondary">Cliente</p><p className="mt-1 text-xs font-medium text-slate-700 dark:text-text-primary">{detalle.cliente}</p><p className="mt-1 text-[10px] text-slate-400 dark:text-text-secondary">Sin documento</p></div>
              <div><p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-text-secondary">Atendido por</p><p className="mt-1 text-xs font-medium text-slate-700 dark:text-text-primary">{detalle.cajero} Rojas</p><p className="mt-1 text-[10px] text-slate-400 dark:text-text-secondary">{detalle.caja}</p></div>
            </div>
            <div className="mt-4 flex items-center justify-between text-[11px] text-slate-400 dark:text-text-secondary"><span>Producto / cantidad</span><span>Importe</span></div>
            <div className="mt-2 space-y-3 border-b border-slate-100 dark:border-border pb-4">
              {detalle.productos.map((producto, indice) => <div key={`${producto.nombre}-${indice}`} className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-medium text-slate-700 dark:text-text-primary">{producto.nombre}</p><p className="mt-1 text-[11px] text-slate-400 dark:text-text-secondary">{producto.cantidad} × {dinero(producto.precio)}</p></div><span className="shrink-0 text-xs text-slate-600 dark:text-text-secondary">{dinero(producto.cantidad * producto.precio)}</span></div>)}
            </div>
            <div className="mt-3 space-y-2 text-xs"><div className="flex justify-between text-slate-400 dark:text-text-secondary"><span>Subtotal</span><span>{dinero(detalle.total / 1.18)}</span></div><div className="flex justify-between text-slate-400 dark:text-text-secondary"><span>IGV (18%)</span><span>{dinero(detalle.total - detalle.total / 1.18)}</span></div><div className="flex items-center justify-between pt-1"><span className="font-medium text-slate-700 dark:text-text-primary">Total pagado</span><span className="text-xl font-semibold text-slate-800 dark:text-text-primary">{dinero(detalle.total)}</span></div></div>
            <div className={`mt-4 flex items-start gap-2 rounded-lg p-3 ${detalle.estado === "Completada" ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300" : "bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-300"}`}><CheckCircle2 size={17} className="mt-0.5 shrink-0"/><div><p className="text-xs font-medium">{detalle.estado === "Completada" ? `Pagado con ${detalle.pago}` : "Venta anulada"}</p><p className="mt-1 text-[10px] opacity-80">{detalle.operacion ? `Operación ${detalle.operacion} · Pago de demostración` : "Registro de demostración"}</p></div></div>
            <div className="mt-3 grid grid-cols-2 gap-2"><button type="button" onClick={imprimir} className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-border py-2.5 text-xs text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background"><Printer size={15}/> Imprimir</button><button type="button" onClick={enviar} className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-border py-2.5 text-xs text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background"><Send size={15}/> Enviar</button></div>
            {detalle.estado !== "Anulada" && <button type="button" onClick={() => setConfirmarAnulacion(true)} className="mt-3 w-full py-2 text-center text-[11px] text-rose-500 dark:text-rose-300 hover:underline">Anular venta</button>}
          </> : <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-center"><ReceiptText size={30} className="text-slate-300 dark:text-slate-400"/><p className="text-sm font-medium text-slate-600 dark:text-text-secondary">Selecciona una venta</p><p className="text-xs text-slate-400 dark:text-text-secondary">Haz clic en un comprobante para consultar sus detalles.</p></div>}
        </aside>
      </div>
      <div className="flex items-start gap-2 text-[11px] text-slate-400 dark:text-text-secondary"><Info size={14} className="mt-0.5 shrink-0"/><p>Las ventas anuladas no se incluyen en el total vendido. Los importes están expresados en soles. Datos de demostración.</p></div>
      {confirmarAnulacion && detalle && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/60 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setConfirmarAnulacion(false); }}><div role="dialog" aria-modal="true" aria-label="Confirmar anulación" className="w-full max-w-sm rounded-xl bg-surface p-5 shadow-xl"><h3 className="text-base font-semibold text-slate-800 dark:text-text-primary">¿Anular esta venta?</h3><p className="mt-2 text-sm text-slate-500 dark:text-text-secondary">Se marcará {detalle.id} como anulada solo en esta demostración. No se modificará la base de datos.</p><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setConfirmarAnulacion(false)} className="rounded-lg border border-slate-200 dark:border-border px-4 py-2 text-xs">Cancelar</button><button type="button" onClick={anular} className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-medium text-white">Anular venta</button></div></div></div>}
    </div>
  );
}
