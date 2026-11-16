import { useEffect, useMemo, useRef, useState } from "react";

import {

  Package, Boxes, Wallet, TriangleAlert, Plus, Upload, Download,

  Search, ScanBarcode, ChevronDown, SlidersHorizontal, MoreHorizontal,

  Info, ArrowRight, X, Pencil, Trash2, Check, ChevronLeft, ChevronRight,

} from "lucide-react";



const INICIALES = [

  { id: 1, nombre: "Arroz Costeño", detalle: "1 kg", codigo: "7750182001045", categoria: "Abarrotes", precio: 5.5, stock: 36, minimo: 5 },

  { id: 2, nombre: "Aceite Primor", detalle: "1 L", codigo: "7750243051221", categoria: "Abarrotes", precio: 10.9, stock: 3, minimo: 5 },

  { id: 3, nombre: "Azúcar rubia", detalle: "1 kg", codigo: "7750218001148", categoria: "Abarrotes", precio: 4.2, stock: 0, minimo: 5 },

  { id: 4, nombre: "Inca Kola", detalle: "1.5 L", codigo: "7750106001250", categoria: "Bebidas", precio: 8, stock: 18, minimo: 5 },

  { id: 5, nombre: "Agua San Luis", detalle: "625 ml", codigo: "7750106001526", categoria: "Bebidas", precio: 2, stock: 48, minimo: 5 },

  { id: 6, nombre: "Leche Gloria", detalle: "400 g", codigo: "7751271000038", categoria: "Lácteos", precio: 4.5, stock: 4, minimo: 5 },

  { id: 7, nombre: "Atún Florida", detalle: "170 g", codigo: "7750163000258", categoria: "Conservas", precio: 6.5, stock: 24, minimo: 5 },

  { id: 8, nombre: "Galletas Soda Field", detalle: "6 un.", codigo: "7750885012344", categoria: "Galletas", precio: 3.8, stock: 30, minimo: 5 },

];

const MONEDA = (valor) => `S/ ${Number(valor).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const VACIO = { nombre: "", detalle: "", codigo: "", categoria: "Abarrotes", precio: "", stock: "", minimo: "5" };



function estadoDe(producto) {

  if (producto.stock === 0) return "Agotado";

  if (producto.stock <= producto.minimo) return "Stock bajo";

  return "Disponible";

}



function Tarjeta({ titulo, valor, detalle, icono: Icono, aviso = false }) {

  return (

    <div className="min-w-0 rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">

      <div className="flex items-start justify-between gap-2 text-xs text-slate-400 dark:text-text-secondary">

        <span>{titulo}</span><Icono size={16} className="shrink-0" />

      </div>

      <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-800 dark:text-text-primary">{valor}</p>

      <p className={`mt-1 text-[11px] ${aviso ? "text-amber-600 dark:text-amber-300" : "text-slate-400 dark:text-text-secondary"}`}>{detalle}</p>

    </div>

  );

}



function FiltroDesplegable({ etiqueta, icono: Icono, opciones, valor, onChange, abierto, onToggle, referencia }) {
  return (
    <div ref={referencia} className="relative min-w-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={abierto}
        onClick={onToggle}
        className={`flex h-full min-h-[38px] w-full items-center gap-2 rounded-lg border bg-surface px-3 py-2.5 text-left text-xs transition-colors ${
          abierto ? "border-indigo-400 text-indigo-600 dark:text-indigo-300" : "border-slate-200 dark:border-border text-slate-600 dark:text-text-secondary hover:border-indigo-300 dark:hover:border-indigo-600"
        }`}
      >
        <Icono size={15} className="shrink-0 text-slate-500 dark:text-text-secondary" />
        <span className="min-w-0 flex-1 truncate">{etiqueta}</span>
        <ChevronDown size={14} className={`shrink-0 text-slate-400 dark:text-text-secondary transition-transform ${abierto ? "rotate-180" : ""}`} />
      </button>
      {abierto && (
        <div role="listbox" aria-label={etiqueta} className="absolute left-0 top-full z-40 mt-1 max-h-64 min-w-full overflow-y-auto rounded-lg border border-slate-200 dark:border-border bg-surface p-1 shadow-lg">
          {opciones.map((opcion) => (
            <button
              key={opcion.valor}
              type="button"
              role="option"
              aria-selected={valor === opcion.valor}
              onClick={() => onChange(opcion.valor)}
              className={`flex w-full items-center justify-between gap-3 whitespace-nowrap rounded-md px-3 py-2 text-left text-xs transition-colors ${
                valor === opcion.valor ? "bg-indigo-50 dark:bg-indigo-950 font-medium text-indigo-600 dark:text-indigo-300" : "text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background"
              }`}
            >
              <span>{opcion.texto}</span>
              {valor === opcion.valor && <Check size={14} className="shrink-0" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function InventarioPage() {

  const [productos, setProductos] = useState(INICIALES);

  const [busqueda, setBusqueda] = useState("");

  const [categoria, setCategoria] = useState("Todas las categorías");

  const [estado, setEstado] = useState("Todos");

  const [pestana, setPestana] = useState("Todos");

  const [pagina, setPagina] = useState(1);

  const [modal, setModal] = useState(false);

  const [editando, setEditando] = useState(null);

  const [formulario, setFormulario] = useState(VACIO);

  const [menuId, setMenuId] = useState(null);
  const [filtroAbierto, setFiltroAbierto] = useState(null);
  const categoriaRef = useRef(null);
  const estadoRef = useRef(null);

  useEffect(() => {
    function cerrarFuera(evento) {
      if (!categoriaRef.current?.contains(evento.target) && !estadoRef.current?.contains(evento.target)) {
        setFiltroAbierto(null);
      }
    }
    function cerrarEscape(evento) {
      if (evento.key === "Escape") setFiltroAbierto(null);
    }
    document.addEventListener("pointerdown", cerrarFuera);
    document.addEventListener("keydown", cerrarEscape);
    return () => {
      document.removeEventListener("pointerdown", cerrarFuera);
      document.removeEventListener("keydown", cerrarEscape);
    };
  }, []);

  const [mensaje, setMensaje] = useState("");



  const categorias = useMemo(() => [...new Set(productos.map((p) => p.categoria))].sort(), [productos]);

  const bajos = productos.filter((p) => estadoDe(p) === "Stock bajo").length;

  const agotados = productos.filter((p) => estadoDe(p) === "Agotado").length;

  const reposicion = bajos + agotados;

  const unidades = productos.reduce((s, p) => s + p.stock, 0);

  const valorInventario = productos.reduce((s, p) => s + p.stock * p.precio, 0);



  const filtrados = useMemo(() => productos.filter((p) => {

    const texto = busqueda.trim().toLowerCase();

    const coincide = !texto || `${p.nombre} ${p.detalle} ${p.codigo}`.toLowerCase().includes(texto);

    const coincideCategoria = categoria === "Todas las categorías" || p.categoria === categoria;

    const e = estadoDe(p);

    return coincide && coincideCategoria && (estado === "Todos" || e === estado) && (pestana === "Todos" || e === pestana);

  }), [productos, busqueda, categoria, estado, pestana]);

  const porPagina = 8;

  const paginas = Math.max(1, Math.ceil(filtrados.length / porPagina));

  const paginaActual = Math.min(pagina, paginas);

  const visibles = filtrados.slice((paginaActual - 1) * porPagina, paginaActual * porPagina);

  function cambiarFiltros(fn) { fn(); setPagina(1); }

  function abrirNuevo() { setEditando(null); setFormulario(VACIO); setModal(true); setMenuId(null); }

  function abrirEditar(producto) {

    setEditando(producto.id);

    setFormulario({ ...producto, precio: String(producto.precio), stock: String(producto.stock), minimo: String(producto.minimo) });

    setModal(true); setMenuId(null);

  }

  function guardar(evento) {

    evento.preventDefault();

    const nombre = formulario.nombre.trim();

    const codigo = formulario.codigo.trim();

    if (!nombre || !codigo) return;

    if (productos.some((p) => p.codigo === codigo && p.id !== editando)) {

      setMensaje("Ese código de barras ya existe en el inventario."); return;

    }

    const nuevo = {

      id: editando ?? Date.now(), nombre, detalle: formulario.detalle.trim(), codigo,

      categoria: formulario.categoria.trim() || "Otros", precio: Number(formulario.precio),

      stock: Number(formulario.stock), minimo: Number(formulario.minimo),

    };

    setProductos((actual) => editando ? actual.map((p) => p.id === editando ? nuevo : p) : [...actual, nuevo]);

    setMensaje(editando ? "Producto actualizado (demostración)." : "Producto agregado (demostración).");

    setModal(false);

  }

  function eliminar(producto) {

    if (!window.confirm(`¿Eliminar ${producto.nombre} del inventario de demostración?`)) return;

    setProductos((actual) => actual.filter((p) => p.id !== producto.id));

    setMenuId(null); setMensaje("Producto eliminado (demostración).");

  }

  function exportar() {

    const cabeceras = ["Producto", "Presentación", "Código de barras", "Categoría", "Precio venta", "Existencias", "Estado"];

    const filas = filtrados.map((p) => [p.nombre, p.detalle, p.codigo, p.categoria, p.precio, p.stock, estadoDe(p)]);

    const csv = [cabeceras, ...filas].map((fila) => fila.map((valor) => `"${String(valor).replaceAll('"', '""')}"`).join(",")).join("\r\n");

    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" }));

    const enlace = document.createElement("a"); enlace.href = url; enlace.download = "bodegacloud_inventario.csv"; enlace.click();

    URL.revokeObjectURL(url);

  }



  return (

    <div className="space-y-4 pb-6 text-slate-700 dark:text-text-primary">

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div>

          <h1 className="text-2xl font-semibold text-slate-800 dark:text-text-primary">Inventario</h1>

          <p className="mt-1 text-xs text-slate-400 dark:text-text-secondary">Productos, precios y existencias siempre bajo control.</p>

        </div>

        <div className="flex flex-wrap gap-2">

          <button type="button" onClick={() => setMensaje("La importación masiva estará disponible al conectar el backend.")} className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-border bg-surface px-3 py-2.5 text-xs text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background"><Upload size={15} /> Importar</button>

          <button type="button" onClick={abrirNuevo} className="flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2.5 text-xs font-medium text-white hover:bg-indigo-700"><Plus size={16} /> Nuevo producto</button>

        </div>

      </div>



      {mensaje && <div role="status" className="flex items-center justify-between gap-3 rounded-lg border border-indigo-100 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950 px-3 py-2 text-xs text-indigo-700 dark:text-indigo-200"><span>{mensaje}</span><button type="button" onClick={() => setMensaje("")} aria-label="Cerrar aviso"><X size={15}/></button></div>}



      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

        <Tarjeta titulo="Productos registrados" valor={productos.length} detalle={`En ${categorias.length} categorías`} icono={Package}/>

        <Tarjeta titulo="Unidades en stock" valor={unidades.toLocaleString("es-PE")} detalle="Inventario disponible" icono={Boxes}/>

        <Tarjeta titulo="Valor del inventario" valor={MONEDA(valorInventario)} detalle="Valorizado al costo de catálogo*" icono={Wallet}/>

        <Tarjeta titulo="Necesitan reposición" valor={`${reposicion} productos`} detalle={`${bajos} con stock bajo · ${agotados} agotados`} icono={TriangleAlert} aviso/>

      </div>



      <div className="flex flex-wrap gap-2">

        <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-lg border border-slate-200 dark:border-border bg-surface px-3 py-2.5 focus-within:border-indigo-400">

          <Search size={16} className="text-slate-400 dark:text-text-secondary"/>

          <input value={busqueda} onChange={(e) => cambiarFiltros(() => setBusqueda(e.target.value))} placeholder="Buscar por producto, SKU o código de barras" className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-slate-400 dark:placeholder:text-text-secondary" />

          {busqueda ? <button type="button" onClick={() => cambiarFiltros(() => setBusqueda(""))} aria-label="Limpiar búsqueda"><X size={14}/></button> : <ScanBarcode size={17} className="text-slate-400 dark:text-text-secondary"/>}

        </div>

          <FiltroDesplegable
            referencia={categoriaRef}
            etiqueta={categoria}
            icono={ChevronDown}
            opciones={[{ valor: "Todas las categorías", texto: "Todas las categorías" }, ...categorias.map((c) => ({ valor: c, texto: c }))]}
            valor={categoria}
            abierto={filtroAbierto === "categoria"}
            onToggle={() => setFiltroAbierto((actual) => actual === "categoria" ? null : "categoria")}
            onChange={(valor) => {
              cambiarFiltros(() => setCategoria(valor));
              setFiltroAbierto(null);
            }}
          />
          <FiltroDesplegable
            referencia={estadoRef}
            etiqueta={estado === "Todos" ? "Estado: todos" : estado}
            icono={SlidersHorizontal}
            opciones={[
              { valor: "Todos", texto: "Estado: todos" },
              { valor: "Disponible", texto: "Disponible" },
              { valor: "Stock bajo", texto: "Stock bajo" },
              { valor: "Agotado", texto: "Agotado" },
            ]}
            valor={estado}
            abierto={filtroAbierto === "estado"}
            onToggle={() => setFiltroAbierto((actual) => actual === "estado" ? null : "estado")}
            onChange={(valor) => {
              cambiarFiltros(() => setEstado(valor));
              setFiltroAbierto(null);
            }}
          />
        <button type="button" onClick={exportar} className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-border bg-surface px-3 py-2.5 text-xs text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background"><Download size={15}/> Exportar</button>

      </div>



      <section className="overflow-hidden rounded-xl border border-slate-200 dark:border-border bg-surface shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-4">

          <div className="flex flex-wrap gap-4 text-[11px] sm:gap-5">

            {[{id:"Todos", texto:`Todos los productos (${productos.length})`},{id:"Stock bajo",texto:`Stock bajo (${bajos})`},{id:"Agotado",texto:`Agotados (${agotados})`}].map((tab) => (

              <button type="button" key={tab.id} onClick={() => cambiarFiltros(() => setPestana(tab.id))} className={`pb-1 transition ${pestana === tab.id ? "font-semibold text-indigo-600 dark:text-indigo-300" : "text-slate-400 dark:text-text-secondary hover:text-indigo-500 dark:hover:text-indigo-300"}`}>{tab.texto}</button>

            ))}

          </div>

          <span className="text-[10px] text-slate-400 dark:text-text-secondary">Datos de demostración</span>

        </div>

        <div className="overflow-x-auto">

          <table className="w-full min-w-[790px] text-left text-xs">

            <thead className="bg-slate-50 dark:bg-background text-[11px] text-slate-400 dark:text-text-secondary"><tr>

              <th className="px-4 py-3 font-medium">Producto</th><th className="px-4 py-3 font-medium">Código de barras</th><th className="px-4 py-3 font-medium">Categoría</th><th className="px-4 py-3 font-medium">Precio venta</th><th className="px-4 py-3 font-medium">Existencias</th><th className="px-4 py-3 font-medium">Estado</th><th className="px-4 py-3 font-medium"></th>

            </tr></thead>

            <tbody>

              {visibles.map((p) => {

                const e = estadoDe(p);

                return <tr key={p.id} className="border-t border-slate-100 dark:border-border hover:bg-slate-50/50 dark:hover:bg-background/50">

                  <td className="px-4 py-3 font-medium text-slate-700 dark:text-text-primary">{p.nombre} · {p.detalle}</td>

                  <td className="px-4 py-3 text-slate-500 dark:text-text-secondary">{p.codigo}</td><td className="px-4 py-3 text-slate-500 dark:text-text-secondary">{p.categoria}</td>

                  <td className="px-4 py-3 text-slate-600 dark:text-text-secondary">{MONEDA(p.precio)}</td><td className="px-4 py-3 text-slate-600 dark:text-text-secondary">{p.stock} un.</td>

                  <td className="px-4 py-3"><span className={`rounded-md px-2 py-1 text-[10px] ${e === "Disponible" ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-300" : e === "Stock bajo" ? "bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-300" : "bg-rose-50 dark:bg-rose-950 text-rose-500 dark:text-rose-300"}`}>{e}</span></td>

                  <td className="relative px-4 py-3 text-right"><button type="button" aria-label={`Opciones de ${p.nombre}`} onClick={() => setMenuId(menuId === p.id ? null : p.id)} className="rounded p-1 text-slate-400 dark:text-text-secondary hover:bg-slate-100 dark:hover:bg-slate-800"><MoreHorizontal size={17}/></button>

                    {menuId === p.id && <div className="absolute right-3 top-9 z-20 w-36 rounded-lg border border-slate-200 dark:border-border bg-surface p-1 text-left shadow-lg"><button type="button" onClick={() => abrirEditar(p)} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-background"><Pencil size={13}/> Editar</button><button type="button" onClick={() => eliminar(p)} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950"><Trash2 size={13}/> Eliminar</button></div>}

                  </td>

                </tr>;

              })}

              {!visibles.length && <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400 dark:text-text-secondary">No hay productos con los filtros seleccionados.</td></tr>}

            </tbody>

          </table>

        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-border px-4 py-3">

          <span className="text-[11px] text-slate-400 dark:text-text-secondary">Mostrando {filtrados.length ? (paginaActual - 1) * porPagina + 1 : 0}–{Math.min(paginaActual * porPagina, filtrados.length)} de {filtrados.length} productos</span>

          <div className="flex items-center gap-1.5 text-xs">

            <button type="button" disabled={paginaActual === 1} onClick={() => setPagina((p) => p - 1)} className="rounded-md border border-slate-200 dark:border-border px-3 py-2 disabled:opacity-40">Anterior</button>

            <span className="rounded-md bg-indigo-50 dark:bg-indigo-950 px-3 py-2 font-medium text-indigo-600 dark:text-indigo-300">{paginaActual}</span>

            <button type="button" disabled={paginaActual === paginas} onClick={() => setPagina((p) => p + 1)} className="rounded-md border border-slate-200 dark:border-border px-3 py-2 disabled:opacity-40">Siguiente</button>

          </div>

        </div>

      </section>



      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 dark:bg-amber-950 px-4 py-3 text-[11px] text-amber-700 dark:text-amber-300">

        <span className="flex items-center gap-2"><Info size={15}/> El stock bajo se calcula según el mínimo de cada producto. Revisa los {reposicion} productos que necesitan reposición.</span>

        <button type="button" onClick={() => { setPestana("Todos"); setEstado("Todos"); setCategoria("Todas las categorías"); setBusqueda(""); setPagina(1); setMensaje("Usa las pestañas Stock bajo y Agotados para revisar las alertas."); }} className="flex items-center gap-1 font-medium hover:underline">Ver alertas <ArrowRight size={14}/></button>

      </div>

      <p className="text-[10px] text-slate-400 dark:text-text-secondary">*El valor mostrado utiliza el precio de venta de los productos, porque todavía no se ha integrado el costo de compra.</p>



      {modal && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/60 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(false); }}>

        <div role="dialog" aria-modal="true" aria-label={editando ? "Editar producto" : "Nuevo producto"} className="w-full max-w-lg rounded-xl bg-surface p-5 shadow-xl">

          <div className="flex items-center justify-between"><h2 className="text-lg font-semibold text-slate-800 dark:text-text-primary">{editando ? "Editar producto" : "Nuevo producto"}</h2><button type="button" onClick={() => setModal(false)} aria-label="Cerrar"><X size={18}/></button></div>

          <p className="mt-1 text-xs text-slate-400 dark:text-text-secondary">Los cambios son de demostración y no se guardan en la base de datos.</p>

          <form onSubmit={guardar} className="mt-5 grid grid-cols-2 gap-3">

            {[{campo:"nombre",etiqueta:"Nombre del producto",tipo:"text",span:true},{campo:"detalle",etiqueta:"Presentación (ej. 1 kg)",tipo:"text"},{campo:"codigo",etiqueta:"Código de barras",tipo:"text"},{campo:"categoria",etiqueta:"Categoría",tipo:"text"},{campo:"precio",etiqueta:"Precio de venta (S/)",tipo:"number"},{campo:"stock",etiqueta:"Existencias",tipo:"number"},{campo:"minimo",etiqueta:"Stock mínimo",tipo:"number"}].map((campo) => (

              <label key={campo.campo} className={`text-xs text-slate-600 dark:text-text-secondary ${campo.span ? "col-span-2" : ""}`}>{campo.etiqueta}

                <input required={campo.campo !== "detalle"} type={campo.tipo} min={campo.tipo === "number" ? "0" : undefined} step={campo.campo === "precio" ? "0.01" : campo.tipo === "number" ? "1" : undefined} value={formulario[campo.campo]} onChange={(e) => setFormulario((f) => ({...f, [campo.campo]: e.target.value}))} className="mt-1 w-full rounded-lg border border-slate-200 dark:border-border px-3 py-2.5 text-sm outline-none focus:border-indigo-400" />

              </label>

            ))}

            <div className="col-span-2 mt-2 flex justify-end gap-2"><button type="button" onClick={() => setModal(false)} className="rounded-lg border border-slate-200 dark:border-border px-4 py-2.5 text-xs">Cancelar</button><button type="submit" className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white"><Check size={15}/> Guardar producto</button></div>

          </form>

        </div>

      </div>}

    </div>

  );

}
