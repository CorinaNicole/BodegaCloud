import { useState, useEffect, useRef } from "react";
import {
  X,
  Package,
  Layers,
  Save,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  Barcode,
  Tag,
  DollarSign,
  Image as ImageIcon,
  ChevronDown,
  Check,
  Upload,
  Camera,
} from "lucide-react";
import { productosService } from "../../../services/productosService";
import { presentacionesService } from "../../../services/presentacionesService";

export default function EditarProductoModal({
  isOpen,
  onClose,
  producto,
  presentaciones = [],
  categorias = [],
  onGuardado,
}) {
  const [nombre, setNombre] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [unidadBase, setUnidadBase] = useState("UND");
  const [costoUnitario, setCostoUnitario] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [imagenUrl, setImagenUrl] = useState("");
  const [activo, setActivo] = useState(true);

  // Presentaciones del producto
  const [listaPresentaciones, setListaPresentaciones] = useState([]);

  // Estados de control
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");

  // Control de selects bonitos
  const [catOpen, setCatOpen] = useState(false);
  const [unidadOpen, setUnidadOpen] = useState(false);
  const catRef = useRef(null);
  const unidadRef = useRef(null);

  // Referencias para carga de imágenes (galería y cámara móvil)
  const inputGaleriaRef = useRef(null);
  const inputCamaraRef = useRef(null);

  const handleSeleccionarArchivo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setError("La imagen supera el límite permitido de 2 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setImagenUrl(reader.result);
      setError("");
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    function handleClickAfuera(e) {
      if (catRef.current && !catRef.current.contains(e.target)) {
        setCatOpen(false);
      }
      if (unidadRef.current && !unidadRef.current.contains(e.target)) {
        setUnidadOpen(false);
      }
    }
    document.addEventListener("pointerdown", handleClickAfuera);
    return () => document.removeEventListener("pointerdown", handleClickAfuera);
  }, []);

  useEffect(() => {
    if (producto && isOpen) {
      setNombre(producto.nombre || "");
      setCategoriaId(producto.categoria_id ? String(producto.categoria_id) : "");
      setUnidadBase(producto.unidad_base || "UND");
      setCostoUnitario(
        producto.costo_unitario != null && Number(producto.costo_unitario) >= 0
          ? Number(producto.costo_unitario).toFixed(2)
          : ""
      );
      setDescripcion(producto.descripcion || "");
      setImagenUrl(producto.imagen_url || "");
      setActivo(producto.activo !== false);

      // Filtrar presentaciones que pertenecen a este producto
      const relacionadas = presentaciones
        .filter((pr) => pr.producto_id === producto.id)
        .map((pr) => ({
          id: pr.id,
          nombre: pr.nombre || "Unidad",
          codigo_barras: pr.codigo_barras || "",
          factor_conversion: Number(pr.factor_conversion || 1),
          precio_venta: Number(pr.precio_venta || 0).toFixed(2),
          activo: pr.activo !== false,
        }));

      setListaPresentaciones(relacionadas);
      setError("");
      setExito("");
      setCatOpen(false);
      setUnidadOpen(false);
    }
  }, [producto, presentaciones, isOpen]);

  if (!isOpen || !producto) return null;

  const categoriaSeleccionada = categorias.find(
    (c) => String(c.id) === String(categoriaId)
  );

  const handlePresentacionChange = (index, campo, valor) => {
    setListaPresentaciones((prev) => {
      const copia = [...prev];
      copia[index] = { ...copia[index], [campo]: valor };
      return copia;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setExito("");

    if (!nombre.trim()) {
      setError("El nombre del producto es obligatorio.");
      return;
    }

    if (!categoriaId) {
      setError("Debes seleccionar una categoría válida.");
      return;
    }

    setGuardando(true);
    try {
      // 1. Actualizar producto base
      await productosService.actualizar(producto.id, {
        categoria_id: Number(categoriaId),
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || null,
        unidad_base: unidadBase,
        stock_minimo: Number(producto.stock_minimo || 0),
        imagen_url: imagenUrl.trim() || null,
        costo_unitario: costoUnitario !== "" ? Number(costoUnitario) : null,
      });

      // 2. Actualizar cada presentación
      for (const pres of listaPresentaciones) {
        if (pres.id) {
          const precioNum = Number(pres.precio_venta);
          if (!Number.isFinite(precioNum) || precioNum < 0) {
            throw new Error(`El precio de «${pres.nombre}» debe ser un número positivo.`);
          }

          await presentacionesService.actualizar(pres.id, {
            producto_id: producto.id,
            nombre: pres.nombre.trim(),
            codigo_barras: pres.codigo_barras?.trim() || null,
            factor_conversion: Number(pres.factor_conversion) || 1,
            precio_venta: precioNum,
            imagen_url: imagenUrl.trim() || null,
          });
        }
      }

      setExito("Producto y presentaciones actualizados correctamente.");
      if (onGuardado) {
        onGuardado();
      }
      setTimeout(() => {
        onClose();
      }, 900);
    } catch (err) {
      console.error("Error al actualizar producto:", err);
      setError(err.message || "Ocurrió un error al actualizar el producto.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs dark:bg-black/70"
      onClick={onClose}
    >
      <div
        className="relative my-8 flex w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl transition dark:bg-slate-900 border border-slate-200 dark:border-border"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ENCABEZADO */}
        <div className="flex items-center justify-between border-b border-slate-100 px-4 sm:px-6 py-3.5 sm:py-4 dark:border-border">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
              <Package size={20} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Editar Producto del Catálogo
              </h2>
              <p className="text-xs text-slate-500 dark:text-text-secondary">
                Modifica información comercial, precios y presentaciones de venta.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label="Cerrar modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* CONTENIDO FORMULARIO */}
        <form onSubmit={handleSubmit} className="flex flex-col">
          <div className="max-h-[75vh] space-y-5 overflow-y-auto p-4 sm:p-6 text-xs">
            {/* ALERTAS */}
            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                <AlertTriangle size={16} className="shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {exito && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
                <span>{exito}</span>
              </div>
            )}

            {/* SECCIÓN 1: DATOS GENERALES DEL PRODUCTO */}
            <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-border dark:bg-slate-800/30">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Información del Producto Base
              </h3>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {/* Nombre */}
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-text-primary">
                    Nombre del producto *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={150}
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej. Leche Gloria evaporada entera 400g"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-border dark:bg-slate-900 dark:text-white"
                  />
                </div>

                {/* Categoría con Selector Bonito */}
                <div className="relative" ref={catRef}>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-text-primary">
                    Categoría comercial *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setCatOpen((prev) => !prev);
                      setUnidadOpen(false);
                    }}
                    className={`flex h-10 w-full items-center justify-between rounded-xl border bg-white px-3.5 text-xs outline-none transition shadow-2xs dark:bg-slate-900 ${
                      catOpen
                        ? "border-indigo-500 ring-2 ring-indigo-500/10 dark:border-indigo-400"
                        : "border-slate-200 text-slate-800 dark:border-border dark:text-white"
                    }`}
                  >
                    <span className={categoriaSeleccionada ? "font-medium" : "text-slate-400"}>
                      {categoriaSeleccionada ? categoriaSeleccionada.nombre : "— Seleccionar categoría —"}
                    </span>
                    <ChevronDown
                      size={15}
                      className={`text-slate-400 transition-transform ${catOpen ? "rotate-180" : ""}`}
                    />
                  </button>

                  {catOpen && (
                    <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-border dark:bg-slate-900">
                      {categorias.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setCategoriaId(String(cat.id));
                            setCatOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition ${
                            String(categoriaId) === String(cat.id)
                              ? "bg-indigo-50 font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                              : "text-slate-700 hover:bg-slate-50 dark:text-text-secondary dark:hover:bg-slate-800/60"
                          }`}
                        >
                          <span>{cat.nombre}</span>
                          {String(categoriaId) === String(cat.id) && (
                            <Check size={14} className="text-indigo-600 dark:text-indigo-400" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Unidad base con Selector Bonito */}
                <div className="relative" ref={unidadRef}>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-text-primary">
                    Unidad de medida base *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setUnidadOpen((prev) => !prev);
                      setCatOpen(false);
                    }}
                    className={`flex h-10 w-full items-center justify-between rounded-xl border bg-white px-3.5 text-xs outline-none transition shadow-2xs dark:bg-slate-900 ${
                      unidadOpen
                        ? "border-indigo-500 ring-2 ring-indigo-500/10 dark:border-indigo-400"
                        : "border-slate-200 text-slate-800 dark:border-border dark:text-white"
                    }`}
                  >
                    <span className="font-medium">
                      {unidadBase === "UND"
                        ? "Unidades (UND)"
                        : unidadBase === "KG"
                        ? "Kilogramos (KG)"
                        : "Litros (L)"}
                    </span>
                    <ChevronDown
                      size={15}
                      className={`text-slate-400 transition-transform ${unidadOpen ? "rotate-180" : ""}`}
                    />
                  </button>

                  {unidadOpen && (
                    <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-border dark:bg-slate-900">
                      {[
                        { valor: "UND", etiqueta: "Unidades (UND)" },
                        { valor: "KG", etiqueta: "Kilogramos (KG)" },
                        { valor: "L", etiqueta: "Litros (L)" },
                      ].map((op) => (
                        <button
                          key={op.valor}
                          type="button"
                          onClick={() => {
                            setUnidadBase(op.valor);
                            setUnidadOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition ${
                            unidadBase === op.valor
                              ? "bg-indigo-50 font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                              : "text-slate-700 hover:bg-slate-50 dark:text-text-secondary dark:hover:bg-slate-800/60"
                          }`}
                        >
                          <span>{op.etiqueta}</span>
                          {unidadBase === op.valor && (
                            <Check size={14} className="text-indigo-600 dark:text-indigo-400" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Costo unitario de compra */}
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-text-primary">
                    Costo unitario de compra (S/) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 dark:text-text-secondary">
                      S/
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={costoUnitario}
                      onChange={(e) => setCostoUnitario(e.target.value)}
                      placeholder="0.00"
                      className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3.5 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-border dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400 dark:text-text-secondary">
                    Costo base de compra al proveedor por unidad.
                  </p>
                </div>

                {/* Fotografía del envase con previsualización, galería, cámara y enlace web */}
                <div className="sm:col-span-2 space-y-2.5">
                  {/* Inputs ocultos para selección de archivo o captura de cámara */}
                  <input
                    type="file"
                    accept="image/*"
                    ref={inputGaleriaRef}
                    onChange={handleSeleccionarArchivo}
                    className="hidden"
                  />
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    ref={inputCamaraRef}
                    onChange={handleSeleccionarArchivo}
                    className="hidden"
                  />

                  <label className="block font-semibold text-slate-700 dark:text-text-primary">
                    Fotografía del producto
                  </label>

                  {/* Recuadro con borde punteado según diseño */}
                  <div className="relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-indigo-200 dark:border-indigo-800/60 bg-indigo-50/20 dark:bg-indigo-950/20 p-4 text-center min-h-[160px] overflow-hidden transition">
                    {imagenUrl ? (
                      <div className="relative flex flex-col items-center justify-center w-full">
                        <img
                          src={imagenUrl}
                          alt="Vista previa"
                          className="max-h-36 w-auto object-contain rounded-xl"
                          onError={() => setError("No se pudo cargar la imagen desde el enlace web proporcionado.")}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setImagenUrl("");
                            setError("");
                          }}
                          className="absolute -top-2 right-0 rounded-full bg-slate-900/80 p-1.5 text-white hover:bg-rose-600 shadow-md transition"
                          title="Quitar fotografía"
                        >
                          <X size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => inputGaleriaRef.current?.click()}
                          className="mt-2.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 hover:underline transition"
                        >
                          Cambiar imagen
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-2 text-slate-400 dark:text-slate-500">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-indigo-600 shadow-xs border border-indigo-100 dark:bg-[#1f2142] dark:text-indigo-400 dark:border-indigo-900/40 mb-2">
                          <ImageIcon size={24} strokeWidth={1.8} />
                        </div>
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          Sin fotografía asignada
                        </span>
                        <span className="mt-0.5 text-[11px] text-slate-400">
                          Sube una foto desde la galería, tómala con la cámara o ingresa un enlace
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Botones de acción rápida: Galería, Cámara y enlace en línea */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => inputGaleriaRef.current?.click()}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-indigo-900/50 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition shadow-2xs active:scale-95"
                      >
                        <Upload size={14} />
                        <span>Galería</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => inputCamaraRef.current?.click()}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-indigo-900/50 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition shadow-2xs active:scale-95"
                      >
                        <Camera size={14} />
                        <span>Tomar foto</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="url"
                        value={imagenUrl}
                        onChange={(e) => setImagenUrl(e.target.value)}
                        placeholder="O ingresa URL en línea (https://...)"
                        className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-border dark:bg-slate-900 dark:text-white"
                      />
                      {imagenUrl && (
                        <button
                          type="button"
                          onClick={() => setImagenUrl("")}
                          className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-white"
                          title="Limpiar URL"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Indicador de Margen Comercial Estimado */}
                {costoUnitario && Number(costoUnitario) > 0 && listaPresentaciones.length > 0 && Number(listaPresentaciones[0].precio_venta) > 0 && (
                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-indigo-50/70 px-3.5 py-2.5 text-xs dark:border-indigo-900/60 dark:bg-indigo-950/40">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-indigo-900 dark:text-indigo-200">
                        Margen comercial estimado:
                      </span>
                      <span className="rounded-lg bg-indigo-600 px-2 py-0.5 text-[11px] font-bold text-white shadow-2xs">
                        {(
                          ((Number(listaPresentaciones[0].precio_venta) - Number(costoUnitario)) /
                            Number(listaPresentaciones[0].precio_venta)) *
                          100
                        ).toFixed(1)}%
                      </span>
                    </div>
                    <div className="text-[11px] text-indigo-700 dark:text-indigo-300">
                      Ganancia aprox: <span className="font-bold">S/ {(Number(listaPresentaciones[0].precio_venta) - Number(costoUnitario)).toFixed(2)}</span> por unidad
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* SECCIÓN 2: PRESENTACIONES Y PRECIOS DE VENTA */}
            <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-border dark:bg-slate-800/30">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    Presentaciones Comerciales y Precios de Venta
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-text-secondary">
                    Configura el código de barras y el precio en soles al que se vende en caja.
                  </p>
                </div>
              </div>

              {listaPresentaciones.length === 0 ? (
                <p className="text-slate-400 italic">No hay presentaciones registradas para este producto.</p>
              ) : (
                <div className="space-y-3">
                  {listaPresentaciones.map((pres, idx) => (
                    <div
                      key={pres.id || idx}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs dark:border-border dark:bg-slate-900"
                    >
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        {/* Nombre de presentación */}
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-text-primary">
                            Presentación
                          </label>
                          <input
                            type="text"
                            required
                            value={pres.nombre}
                            onChange={(e) => handlePresentacionChange(idx, "nombre", e.target.value)}
                            placeholder="Ej. Botella 500 ml"
                            className="w-full rounded-lg border border-slate-200 bg-surface px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-border dark:text-white"
                          />
                        </div>

                        {/* Código de barras */}
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-text-primary">
                            Código de barras
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              value={pres.codigo_barras || ""}
                              onChange={(e) => handlePresentacionChange(idx, "codigo_barras", e.target.value)}
                              placeholder="Ej. 775123456789"
                              className="w-full rounded-lg border border-slate-200 bg-surface px-2.5 py-1.5 font-mono text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-border dark:text-white"
                            />
                          </div>
                        </div>

                        {/* Precio de venta */}
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-text-primary">
                            Precio de venta (S/) *
                          </label>
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-semibold text-slate-400">
                              S/
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              required
                              value={pres.precio_venta}
                              onChange={(e) => handlePresentacionChange(idx, "precio_venta", e.target.value)}
                              className="w-full rounded-lg border border-slate-200 bg-surface py-1.5 pl-7 pr-2.5 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500 dark:border-border dark:text-white"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* AVISO IMPORTANTE SOBRE STOCK */}
            <p className="text-[11px] text-slate-400 dark:text-text-secondary leading-relaxed">
              * Nota: El stock físico y los movimientos de inventario se gestionan exclusivamente desde la pantalla de <strong>Inventario</strong> para mantener la consistencia del Kardex y evitar discrepancias de caja.
            </p>
          </div>

          {/* BOTONES DE PIE */}
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-4 sm:px-6 py-3 sm:py-4 dark:border-border dark:bg-slate-900">
            <button
              type="button"
              disabled={guardando}
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-border dark:text-text-secondary dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              {guardando ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Guardando cambios...</span>
                </>
              ) : (
                <>
                  <Save size={14} />
                  <span>Guardar cambios</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
