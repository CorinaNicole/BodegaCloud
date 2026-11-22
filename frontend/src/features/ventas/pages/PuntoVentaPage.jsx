import { useEffect, useMemo, useRef, useState } from "react";

import {

  Search, ScanBarcode, Plus, Minus, Trash2, UserRound, ChevronDown,

  Banknote, CreditCard, Smartphone, Check, Keyboard, Pause, RotateCcw,

  Wheat, Droplets, Package, Milk, BottleWine, Cookie, Sparkles, Fish,

  CircleAlert, CheckCircle2, X, ShoppingCart,

} from "lucide-react";



// Datos de demostración. Más adelante se reemplazarán por la API.

const PRODUCTOS = [

  { id: 1, nombre: "Arroz Costeño", detalle: "Bolsa · 1 kg", precio: 5.5, stock: 36, categoria: "Abarrotes", codigo: "775000000001", icono: Wheat },

  { id: 2, nombre: "Aceite Primor", detalle: "Botella · 1 L", precio: 10.9, stock: 3, categoria: "Abarrotes", codigo: "775000000002", icono: Droplets },

  { id: 3, nombre: "Azúcar rubia", detalle: "Bolsa · 1 kg", precio: 4.2, stock: 0, categoria: "Abarrotes", codigo: "775000000003", icono: Package },

  { id: 4, nombre: "Inca Kola", detalle: "Botella · 1.5 L", precio: 8, stock: 18, categoria: "Bebidas", codigo: "775000000004", icono: BottleWine },

  { id: 5, nombre: "Agua San Luis", detalle: "Botella · 625 ml", precio: 2, stock: 48, categoria: "Bebidas", codigo: "775000000005", icono: Droplets },

  { id: 6, nombre: "Leche Gloria", detalle: "Lata · 400 g", precio: 4.5, stock: 4, categoria: "Lácteos", codigo: "775000000006", icono: Milk },

  { id: 7, nombre: "Atún Florida", detalle: "Lata · 170 g", precio: 6.5, stock: 24, categoria: "Abarrotes", codigo: "775000000007", icono: Fish },

  { id: 8, nombre: "Galletas Soda Field", detalle: "Paquete · 6 un.", precio: 3.8, stock: 30, categoria: "Abarrotes", codigo: "775000000008", icono: Cookie },

  { id: 9, nombre: "Detergente Bolívar", detalle: "Bolsa · 800 g", precio: 9.9, stock: 12, categoria: "Limpieza", codigo: "775000000009", icono: Sparkles },

];



const CATEGORIAS = ["Todos", "Abarrotes", "Bebidas", "Lácteos", "Limpieza"];

const PAGOS = [

  { id: "Efectivo", icono: Banknote },

  { id: "Tarjeta", icono: CreditCard },

  { id: "Yape", icono: Smartphone },

  { id: "Plin", icono: Smartphone },

];

const soles = (valor) => `S/ ${valor.toFixed(2)}`;

const redondear = (valor) => Math.round((valor + Number.EPSILON) * 100) / 100;



export default function PuntoVentaPage() {

  const [busqueda, setBusqueda] = useState("");

  const [categoria, setCategoria] = useState("Todos");

  const [carrito, setCarrito] = useState({ 1: 2, 2: 1, 4: 1 });

  const [pago, setPago] = useState("Efectivo");

  const [recibido, setRecibido] = useState("50.00");

  const [cliente, setCliente] = useState("Cliente general");

  const [enEspera, setEnEspera] = useState([]);

  const [mensaje, setMensaje] = useState("");

  const [mostrarEspera, setMostrarEspera] = useState(false);
  const [clienteAbierto, setClienteAbierto] = useState(false);
  const clienteRef = useRef(null);

  const buscadorRef = useRef(null);

  useEffect(() => {
    function cerrarSelector(evento) {
      if (clienteRef.current && !clienteRef.current.contains(evento.target)) {
        setClienteAbierto(false);
      }
    }
    document.addEventListener("pointerdown", cerrarSelector);
    return () => document.removeEventListener("pointerdown", cerrarSelector);
  }, []);



  const productosVisibles = useMemo(() => PRODUCTOS.filter((producto) => {

    const coincideCategoria = categoria === "Todos" || producto.categoria === categoria;

    const texto = busqueda.trim().toLowerCase();

    const coincideBusqueda = !texto || producto.nombre.toLowerCase().includes(texto) || producto.codigo.includes(texto);

    return coincideCategoria && coincideBusqueda;

  }), [busqueda, categoria]);



  const items = PRODUCTOS.filter((producto) => (carrito[producto.id] || 0) > 0);

  const unidades = items.reduce((suma, producto) => suma + carrito[producto.id], 0);

  const total = redondear(items.reduce((suma, producto) => suma + producto.precio * carrito[producto.id], 0));

  // Los precios del catálogo incluyen IGV; el desglose es referencial.

  const subtotal = redondear(total / 1.18);

  const igv = redondear(total - subtotal);

  const recibidoNumero = Number(recibido) || 0;

  const vuelto = redondear(Math.max(0, recibidoNumero - total));



  function cambiarCantidad(id, cambio) {

    const producto = PRODUCTOS.find((p) => p.id === id);

    if (!producto) return;

    setCarrito((actual) => {

      const cantidad = Math.max(0, Math.min(producto.stock, (actual[id] || 0) + cambio));

      const siguiente = { ...actual };

      if (cantidad === 0) delete siguiente[id];

      else siguiente[id] = cantidad;

      return siguiente;

    });

  }



  function ponerEnEspera() {

    if (!unidades) { setMensaje("Agrega productos antes de poner la venta en espera."); return; }

    setEnEspera((actual) => [...actual, { id: Date.now(), carrito: { ...carrito }, cliente }]);

    setCarrito({});

    setCliente("Cliente general");

    setRecibido("");

    setMensaje("Venta guardada en espera (solo en esta sesión).");

  }



  function recuperarVenta(venta) {

    if (unidades && !window.confirm("¿Reemplazar la venta actual por la venta en espera?")) return;

    setCarrito(venta.carrito);

    setCliente(venta.cliente);

    setEnEspera((actual) => actual.filter((v) => v.id !== venta.id));

    setMostrarEspera(false);

    setMensaje("Venta recuperada.");

  }



  function cobrar() {

    if (!unidades) { setMensaje("Agrega al menos un producto para cobrar."); return; }

    if (pago === "Efectivo" && recibidoNumero < total) {

      setMensaje("El efectivo recibido no alcanza para cubrir el total.");

      return;

    }

    setMensaje(`Cobro de ${soles(total)} con ${pago} simulado. Aún no se registró en la base de datos.`);

    setCarrito({});

    setRecibido("");

  }



  useEffect(() => {

    function atajos(evento) {

      const etiqueta = evento.target?.tagName;

      if (evento.key === "F2") { evento.preventDefault(); buscadorRef.current?.focus(); }

      if (evento.key === "F4") { evento.preventDefault(); document.getElementById("boton-cobrar")?.click(); }

      if (evento.key === "F8") { evento.preventDefault(); document.getElementById("boton-espera")?.click(); }

      if (evento.key === "Escape" && etiqueta !== "INPUT") { setMostrarEspera(false); setMensaje(""); }

    }

    window.addEventListener("keydown", atajos);

    return () => window.removeEventListener("keydown", atajos);

  }, []);



  return (

    <div className="space-y-4 pb-6 text-slate-700 dark:text-text-primary">

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div>

          <h1 className="text-2xl font-semibold text-slate-800 dark:text-text-primary">Punto de venta</h1>

          <p className="mt-1 text-xs text-slate-400 dark:text-text-secondary">Busca, escanea y vende. Todo sin perder el ritmo.</p>

        </div>

        <div className="flex items-center gap-2">

          <span className="rounded-md bg-emerald-50 dark:bg-emerald-950 px-3 py-2 text-[11px] text-emerald-600 dark:text-emerald-300">Caja 01 · Turno de Mariela</span>

          <button type="button" onClick={() => setMostrarEspera(true)} className="flex items-center gap-2 rounded-md border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-background">

            <Pause size={13} /> Ventas en espera ({enEspera.length})

          </button>

        </div>

      </div>



      {mensaje && (

        <div role="status" className="flex items-center justify-between gap-3 rounded-lg border border-indigo-100 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950 px-3 py-2 text-xs text-indigo-700 dark:text-indigo-200">

          <span className="flex items-center gap-2"><CircleAlert size={15} />{mensaje}</span>

          <button type="button" onClick={() => setMensaje("")} aria-label="Cerrar aviso"><X size={15} /></button>

        </div>

      )}



      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_330px] 2xl:grid-cols-[minmax(0,1fr)_370px]">

        <div className="min-w-0 space-y-3">

          <div className="flex items-center gap-2 rounded-lg border border-indigo-400 bg-surface px-3 py-2 shadow-sm focus-within:ring-2 focus-within:ring-indigo-100 dark:focus-within:ring-indigo-900">

            <Search size={17} className="shrink-0 text-indigo-500 dark:text-indigo-300" />

            <input ref={buscadorRef} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre o código de barras..." className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-slate-400 dark:placeholder:text-text-secondary" />

            {busqueda && <button type="button" onClick={() => setBusqueda("")} aria-label="Limpiar búsqueda"><X size={14} /></button>}

            <ScanBarcode size={17} className="text-slate-400 dark:text-text-secondary" />

          </div>



          <div className="flex flex-wrap gap-2">

            {CATEGORIAS.map((nombre) => (

              <button key={nombre} type="button" onClick={() => setCategoria(nombre)} className={`rounded-md px-3 py-2 text-[11px] transition ${categoria === nombre ? "bg-indigo-50 dark:bg-indigo-950 font-semibold text-indigo-600 dark:text-indigo-300" : "border border-slate-200 dark:border-border bg-surface text-slate-500 dark:text-text-secondary hover:border-indigo-200 dark:hover:border-indigo-700"}`}>

                {nombre}

              </button>

            ))}

          </div>



          <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-text-secondary">

            <span>Productos frecuentes</span>

            <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-300"><ScanBarcode size={13} /> Lector listo</span>

          </div>



          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">

            {productosVisibles.map((producto) => {

              const Icono = producto.icono;

              const agotado = producto.stock === 0;

              const seleccionado = (carrito[producto.id] || 0) > 0;

              return (

                <div key={producto.id} className={`flex min-h-[145px] flex-col justify-between rounded-xl border bg-surface p-3 transition ${agotado ? "border-slate-200 dark:border-border opacity-65" : seleccionado ? "border-indigo-400" : "border-slate-200 dark:border-border hover:border-indigo-300 dark:hover:border-indigo-600"}`}>

                  <div className="flex items-start justify-between gap-1">

                    <span className="rounded-md bg-slate-50 dark:bg-background p-1.5 text-slate-400 dark:text-text-secondary"><Icono size={15} /></span>

                    <span className={`text-right text-[10px] ${agotado ? "text-rose-500 dark:text-rose-300" : producto.stock <= 4 ? "text-amber-500 dark:text-amber-300" : "text-slate-400 dark:text-text-secondary"}`}>{agotado ? "Agotado" : `${producto.stock} disponibles`}</span>

                  </div>

                  <div className="mt-3">

                    <p className="text-xs font-medium text-slate-700 dark:text-text-primary">{producto.nombre}</p>

                    <p className="mt-0.5 text-[10px] text-slate-400 dark:text-text-secondary">{producto.detalle}</p>

                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">

                    <span className="text-sm font-medium text-slate-700 dark:text-text-primary">{soles(producto.precio)}</span>

                    <button type="button" disabled={agotado || (carrito[producto.id] || 0) >= producto.stock} onClick={() => cambiarCantidad(producto.id, 1)} aria-label={`Agregar ${producto.nombre}`} className={`flex h-6 w-6 items-center justify-center rounded ${agotado ? "cursor-not-allowed bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-text-secondary" : "bg-indigo-600 text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"}`}>

                      {agotado ? <Minus size={13} /> : <Plus size={14} />}

                    </button>

                  </div>

                </div>

              );

            })}

          </div>

          {!productosVisibles.length && <p className="rounded-lg border border-slate-200 dark:border-border bg-surface p-8 text-center text-sm text-slate-400 dark:text-text-secondary">No se encontraron productos.</p>}



          <div className="rounded-lg border border-slate-200 dark:border-border bg-surface p-3 text-[10px] text-slate-400 dark:text-text-secondary">

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">

              <span className="flex items-center gap-1"><Keyboard size={14} /> F2 Buscar</span>

              <span>F4 Cobrar</span>

              <span>F8 Poner en espera</span>

            </div>

            <p className="mt-2">Escanea un código para buscar el producto y agregarlo al carrito.</p>

          </div>

        </div>



        <aside className="rounded-xl border border-slate-200 dark:border-border bg-surface p-5 shadow-sm">

          <div className="flex items-start justify-between gap-2">

            <div>

              <h2 className="text-sm font-medium text-slate-700 dark:text-text-primary">Venta actual</h2>

              <p className="mt-1 text-[10px] text-slate-400 dark:text-text-secondary">B001-000129 · {unidades} unidades</p>

            </div>

            <button type="button" onClick={() => { if (unidades && window.confirm("¿Vaciar el carrito?")) setCarrito({}); }} title="Vaciar carrito" aria-label="Vaciar carrito" className="text-slate-400 dark:text-text-secondary hover:text-rose-500 dark:hover:text-rose-300"><Trash2 size={15} /></button>

          </div>



                      {/* Selector de cliente personalizado, consistente con BodegaCloud */}
            <div ref={clienteRef} className="relative mt-5">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={clienteAbierto}
                onClick={() => setClienteAbierto((abierto) => !abierto)}
                className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition focus:outline-none focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-900 ${clienteAbierto ? "border-indigo-400 bg-surface" : "border-slate-200 dark:border-border bg-slate-50 dark:bg-background hover:border-indigo-200 dark:hover:border-indigo-700"}`}
              >
                <UserRound size={17} className="shrink-0 text-slate-500 dark:text-text-secondary" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700 dark:text-text-primary">{cliente}</span>
                <ChevronDown size={16} className={`shrink-0 text-slate-400 dark:text-text-secondary transition-transform ${clienteAbierto ? "rotate-180" : ""}`} />
              </button>

              {clienteAbierto && (
                <div role="listbox" aria-label="Tipo de cliente" className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-slate-200 dark:border-border bg-surface p-1.5 shadow-lg">
                  {["Cliente general", "Cliente frecuente"].map((opcion) => (
                    <button
                      key={opcion}
                      type="button"
                      role="option"
                      aria-selected={cliente === opcion}
                      onClick={() => { setCliente(opcion); setClienteAbierto(false); }}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition ${cliente === opcion ? "bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-200" : "text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background"}`}
                    >
                      <UserRound size={16} className="shrink-0" />
                      <span className="min-w-0 flex-1 text-sm font-medium">{opcion}</span>
                      {cliente === opcion && <Check size={16} className="shrink-0 text-indigo-600 dark:text-indigo-300" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

<div className="mt-5 space-y-5">

            {items.map((producto) => (

              <div key={producto.id}>

                <div className="flex items-center justify-between gap-3 text-sm">

                  <span className="min-w-0 flex-1 truncate pr-2 font-medium text-slate-700 dark:text-text-primary">{producto.nombre} {producto.detalle.match(/\d+(?:\.\d+)?\s*(?:kg|L|g|ml)/i)?.[0] || ""}</span>

                  <span className="font-semibold text-slate-800 dark:text-text-primary">{soles(redondear(producto.precio * carrito[producto.id]))}</span>

                </div>

                <div className="mt-2 flex items-center justify-between gap-3">

                  <div className="flex items-center rounded-md border border-slate-200 dark:border-border text-sm">

                    <button type="button" onClick={() => cambiarCantidad(producto.id, -1)} aria-label={`Quitar una unidad de ${producto.nombre}`} className="flex h-8 w-8 items-center justify-center hover:bg-slate-50 dark:hover:bg-background"><Minus size={12} /></button>

                    <span className="min-w-5 text-center">{carrito[producto.id]}</span>

                    <button type="button" onClick={() => cambiarCantidad(producto.id, 1)} disabled={carrito[producto.id] >= producto.stock} aria-label={`Añadir una unidad de ${producto.nombre}`} className="flex h-8 w-8 items-center justify-center hover:bg-slate-50 dark:hover:bg-background disabled:opacity-30"><Plus size={12} /></button>

                  </div>

                  <span className="whitespace-nowrap text-xs text-slate-400 dark:text-text-secondary">{soles(producto.precio)} / un.</span>

                  <button type="button" onClick={() => setCarrito((actual) => { const siguiente = { ...actual }; delete siguiente[producto.id]; return siguiente; })} aria-label={`Eliminar ${producto.nombre}`} className="text-slate-400 dark:text-text-secondary hover:text-rose-500 dark:hover:text-rose-300"><X size={13} /></button>

                </div>

              </div>

            ))}

            {!items.length && <div className="flex flex-col items-center gap-2 py-8 text-center text-slate-400 dark:text-text-secondary"><ShoppingCart size={25} /><p className="text-xs">Tu carrito está vacío.</p></div>}

          </div>



          <div className="mt-4 space-y-2 border-t border-slate-100 dark:border-border pt-4 text-xs">

            <div className="flex justify-between text-slate-400 dark:text-text-secondary"><span>Subtotal</span><span>{soles(subtotal)}</span></div>

            <div className="flex justify-between text-slate-400 dark:text-text-secondary"><span>IGV (18%)</span><span>{soles(igv)}</span></div>

            <div className="flex items-center justify-between pt-1"><span className="font-semibold">Total</span><span className="text-2xl font-bold text-slate-800 dark:text-text-primary">{soles(total)}</span></div>

          </div>



          <div className="mt-5">

            <p className="mb-2 text-[11px] text-slate-500 dark:text-text-secondary">Medio de pago</p>

            <div className="grid grid-cols-4 gap-1">

              {PAGOS.map(({ id, icono: Icono }) => (

                <button
                 key={id}
                 type="button"
                 onClick={() => setPago(id)}
                 className={`flex min-w-0 h-[46px] flex-col items-center justify-center gap-1 rounded-md border px-1 py-1.5 transition-colors ${
                  pago === id
                   ? "border-indigo-400 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300"
                   : "border-slate-200 dark:border-border bg-surface text-slate-500 dark:text-text-secondary hover:border-indigo-300 dark:hover:border-indigo-600"
                }`}
             >
                <Icono size={13} className="shrink-0" strokeWidth={1.8} />
                <span className="block w-full truncate text-center text-[10px] font-medium leading-tight">
                    {id}
                    </span>
                </button>

              ))}

            </div>

          </div>



          {pago === "Efectivo" && (

            <div className="mt-3 grid grid-cols-2 gap-2">

              <label className="text-[10px] text-slate-400 dark:text-text-secondary">Recibido

                <input type="number" min="0" step="0.10" value={recibido} onChange={(e) => setRecibido(e.target.value)} placeholder="S/ 0.00" className="mt-1 w-full rounded-md border border-slate-200 dark:border-border bg-slate-50 dark:bg-background px-2 py-2 text-xs text-slate-700 dark:text-text-primary outline-none focus:border-indigo-400" />

              </label>

              <div className="text-[10px] text-slate-400 dark:text-text-secondary">Vuelto

                <div className="mt-1 rounded-md bg-emerald-50 dark:bg-emerald-950 px-2 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300">{soles(vuelto)}</div>

              </div>

            </div>

          )}



          <button id="boton-cobrar" type="button" onClick={cobrar} className="mt-4 flex w-full items-center justify-center gap-2 rounded-md bg-indigo-600 px-3 py-3 text-sm font-medium text-white transition hover:bg-indigo-700">

            <Check size={15} /> Cobrar {soles(total)} <span className="ml-1 text-indigo-200">F4</span>

          </button>

          <button id="boton-espera" type="button" onClick={ponerEnEspera} className="mt-2 flex w-full items-center justify-center gap-1 rounded-md border border-slate-200 dark:border-border py-2 text-[11px] text-slate-500 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background"><Pause size={13} /> Poner en espera · F8</button>

          <p className="mt-3 text-center text-[10px] text-slate-400 dark:text-text-secondary">El cobro es de demostración; no emite comprobantes reales.</p>

        </aside>

      </div>



      {mostrarEspera && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/60 p-4" onClick={() => setMostrarEspera(false)}>

          <div role="dialog" aria-modal="true" aria-label="Ventas en espera" onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-xl bg-surface p-5 shadow-xl">

            <div className="flex items-center justify-between"><h2 className="text-base font-semibold">Ventas en espera</h2><button type="button" onClick={() => setMostrarEspera(false)} aria-label="Cerrar"><X size={18} /></button></div>

            {!enEspera.length ? <p className="mt-5 text-sm text-slate-400 dark:text-text-secondary">No hay ventas en espera.</p> : (

              <div className="mt-4 space-y-2">{enEspera.map((venta, indice) => (

                <div key={venta.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-border p-3 text-xs">

                  <span>Venta en espera #{indice + 1} · {Object.values(venta.carrito).reduce((a, b) => a + b, 0)} unidades</span>

                  <button type="button" onClick={() => recuperarVenta(venta)} className="flex items-center gap-1 font-medium text-indigo-600 dark:text-indigo-300"><RotateCcw size={13} /> Recuperar</button>

                </div>

              ))}</div>

            )}

          </div>

        </div>

      )}

    </div>

  );

}
