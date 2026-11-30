import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  ScanBarcode,
  Plus,
  Minus,
  Trash2,
  UserRound,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Banknote,
  Smartphone,
  Check,
  Pause,
  RotateCcw,
  Wheat,
  Droplets,
  Package,
  Milk,
  BottleWine,
  Cookie,
  Sparkles,
  Fish,
  CircleAlert,
  CheckCircle2,
  X,
  ShoppingCart,
  AlertTriangle,
  ArrowRight,
  Loader2,
  ReceiptText,
  Info,
  Camera,
} from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import { cajaService } from "../../../services/cajaService";
import { presentacionesService } from "../../../services/presentacionesService";
import { categoriasService } from "../../../services/categoriasService";
import { productosService } from "../../../services/productosService";
import { ventasService } from "../../../services/ventasService";
import { catalogoExternoService } from "../../../services/catalogoExternoService";
import TicketVentaModal from "../components/TicketVentaModal";
import RegistrarProductoModal from "../../productos/components/RegistrarProductoModal";
import BarcodeScannerModal from "../../../components/shared/BarcodeScannerModal";

const soles = (valor) =>
  `S/ ${Number(valor || 0).toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const redondear = (valor) =>
  Math.round((Number(valor) + Number.EPSILON) * 100) / 100;

const PAGOS = [
  { id: "EFECTIVO", etiqueta: "Efectivo", icono: Banknote },
  { id: "YAPE", etiqueta: "Yape", icono: Smartphone },
  { id: "PLIN", etiqueta: "Plin", icono: Smartphone },
];

function obtenerIconoCategoria(nombreCategoria) {
  const c = String(nombreCategoria || "").toLowerCase();
  if (c.includes("abarrote") || c.includes("grano") || c.includes("arroz") || c.includes("azucar") || c.includes("azúcar")) return Wheat;
  if (c.includes("bebida") || c.includes("licor") || c.includes("gaseosa")) return BottleWine;
  if (c.includes("lácteo") || c.includes("lacteo") || c.includes("leche")) return Milk;
  if (c.includes("limpieza") || c.includes("aseo") || c.includes("detergente")) return Sparkles;
  if (c.includes("golosina") || c.includes("galleta") || c.includes("snack")) return Cookie;
  if (c.includes("aceite") || c.includes("agua")) return Droplets;
  if (c.includes("conserva") || c.includes("pescado") || c.includes("atún") || c.includes("atun")) return Fish;
  return Package;
}

export default function PuntoVentaPage() {
  const { user, isAdmin } = useAuth();

  // Estados de datos remotos
  const [cargando, setCargando] = useState(true);
  const [cajaActual, setCajaActual] = useState(null);
  const [catalogo, setCatalogo] = useState([]);
  const [categorias, setCategorias] = useState(["Todos"]);
  const [categoriasObj, setCategoriasObj] = useState([]);

  // Estados de venta y carrito
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("Todos");
  const [carrito, setCarrito] = useState({});
  const [pago, setPago] = useState("EFECTIVO");
  const [recibido, setRecibido] = useState("");
  const [referenciaPago, setReferenciaPago] = useState("");
  const [descuento, setDescuento] = useState(0);
  const [descuentoActivo, setDescuentoActivo] = useState(false);
  const [cliente, setCliente] = useState("Cliente general");
  const [enEspera, setEnEspera] = useState(() => {
    try {
      const guardadas = sessionStorage.getItem("bodegacloud_ventas_espera");
      return guardadas ? JSON.parse(guardadas) : [];
    } catch {
      return [];
    }
  });
  const [mostrarEspera, setMostrarEspera] = useState(false);
  const [clienteAbierto, setClienteAbierto] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [tipoMensaje, setTipoMensaje] = useState("info");
  const [procesandoCobro, setProcesandoCobro] = useState(false);

  // Detección de código de barras no registrado y modal de registro
  const [codigoNoRegistrado, setCodigoNoRegistrado] = useState(null);
  const [modalRegistroAbierto, setModalRegistroAbierto] = useState(false);
  const [escanerModalAbierto, setEscanerModalAbierto] = useState(false);

  // Estados para ticket de venta
  const [ticketModalAbierto, setTicketModalAbierto] = useState(false);
  const [ventaRegistrada, setVentaRegistrada] = useState(null);
  const [pagoInfoTicket, setPagoInfoTicket] = useState(null);

  const clienteRef = useRef(null);
  const buscadorRef = useRef(null);
  const categoriasScrollRef = useRef(null);

  const scrollCategorias = (offset) => {
    if (categoriasScrollRef.current) {
      categoriasScrollRef.current.scrollBy({ left: offset, behavior: "smooth" });
    }
  };

  // Guardar ventas en espera en sessionStorage
  useEffect(() => {
    try {
      sessionStorage.setItem("bodegacloud_ventas_espera", JSON.stringify(enEspera));
    } catch {
      // Ignorar error de cuota si ocurre
    }
  }, [enEspera]);

  // Cargar datos reales desde la API de PostgreSQL
  const cargarDatos = useCallback(async () => {
    try {
      const [resCaja, resPresentaciones, resProductos, resCategorias] =
        await Promise.allSettled([
          cajaService.obtenerCajaActual(),
          presentacionesService.listar(),
          productosService.listar(),
          categoriasService.listar(),
        ]);

      // Estado de caja
      if (resCaja.status === "fulfilled") {
        setCajaActual(resCaja.value);
      } else {
        setCajaActual(null);
      }

      // Mapa de productos para enriquecer presentaciones con categoría y datos base
      const productosMap = new Map();
      if (resProductos.status === "fulfilled" && Array.isArray(resProductos.value)) {
        resProductos.value.forEach((p) => {
          productosMap.set(String(p.id), p);
        });
      }

      let presentacionesActivas = [];

      // Presentaciones activas
      if (resPresentaciones.status === "fulfilled" && Array.isArray(resPresentaciones.value)) {
        presentacionesActivas = resPresentaciones.value
          .filter((pr) => pr.activo && pr.producto_activo !== false)
          .map((pr) => {
            const prod = productosMap.get(String(pr.producto_id));
            const factor = Number(pr.factor_conversion) || 1;
            const stockBase = Number(pr.stock_actual ?? prod?.stock_actual ?? 0);
            const stockDisponible = Math.floor(stockBase / factor);
            const nombreCat = prod?.categoria || "Abarrotes";

            return {
              id: Number(pr.id),
              producto_id: Number(pr.producto_id),
              nombre: pr.nombre,
              producto: pr.producto || prod?.nombre || "Producto",
              categoria: nombreCat,
              codigo_barras: pr.codigo_barras || "",
              factor_conversion: factor,
              precio: Number(pr.precio_venta || 0),
              stock: Math.max(0, stockDisponible),
              unidad_base: pr.unidad_base || prod?.unidad_base || "und",
              imagen_url: pr.imagen_url || prod?.imagen_url || null,
              icono: obtenerIconoCategoria(nombreCat),
            };
          });

        setCatalogo(presentacionesActivas);
      }

      // Lista de categorías
      if (resCategorias.status === "fulfilled" && Array.isArray(resCategorias.value)) {
        setCategoriasObj(resCategorias.value);
        const nombresCat = [
          "Todos",
          ...resCategorias.value
            .filter((c) => c.activo !== false)
            .map((c) => c.nombre),
        ];
        setCategorias(nombresCat);
      }

      return presentacionesActivas;
    } catch (err) {
      console.error("Error al cargar datos del punto de venta:", err);
      setMensaje("No se pudieron cargar todos los datos de la bodega.");
      setTipoMensaje("error");
      return [];
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // Enfocar lector
  const enfocarLector = () => {
    if (buscadorRef.current) {
      buscadorRef.current.focus();
      buscadorRef.current.select();
    }
  };

  // Cerrar selector de cliente al hacer clic afuera
  useEffect(() => {
    function cerrarSelector(evento) {
      if (clienteRef.current && !clienteRef.current.contains(evento.target)) {
        setClienteAbierto(false);
      }
    }
    document.addEventListener("pointerdown", cerrarSelector);
    return () => document.removeEventListener("pointerdown", cerrarSelector);
  }, []);

  // Filtrar catálogo por categoría y texto o código de barras
  const productosVisibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return catalogo.filter((pr) => {
      const coincideCat =
        categoria === "Todos" ||
        pr.categoria.toLowerCase() === categoria.toLowerCase();
      const coincideTexto =
        !texto ||
        pr.producto.toLowerCase().includes(texto) ||
        pr.nombre.toLowerCase().includes(texto) ||
        pr.codigo_barras.toLowerCase().includes(texto);
      return coincideCat && coincideTexto;
    });
  }, [catalogo, busqueda, categoria]);

  // Lista de items seleccionados en el carrito
  const items = useMemo(() => {
    return Object.entries(carrito)
      .map(([idStr, cantidad]) => {
        const item = catalogo.find((p) => String(p.id) === String(idStr));
        if (!item || cantidad <= 0) return null;
        return {
          ...item,
          cantidad,
          subtotal: redondear(item.precio * cantidad),
        };
      })
      .filter(Boolean);
  }, [carrito, catalogo]);

  const unidades = items.reduce((suma, i) => suma + i.cantidad, 0);
  const subtotalBruto = redondear(items.reduce((suma, i) => suma + i.subtotal, 0));
  const descuentoNumero = Math.min(subtotalBruto, Math.max(0, Number(descuento) || 0));
  const total = redondear(Math.max(0, subtotalBruto - descuentoNumero));

  const recibidoNumero = Number(recibido) || 0;
  const vuelto = redondear(Math.max(0, recibidoNumero - total));

  // Cambiar cantidad de un item en el carrito
  function cambiarCantidad(presentacionId, cambio, listaCatalogo = null) {
    const fuente = listaCatalogo || catalogo;
    const item = fuente.find((p) => String(p.id) === String(presentacionId));
    if (!item) return;

    setCarrito((actual) => {
      const key = String(item.id);
      const actualCant = Number(actual[key] || actual[Number(key)] || 0);
      const nuevaCant = Math.max(0, Math.min(item.stock, actualCant + cambio));
      const copia = { ...actual };
      delete copia[key];
      delete copia[Number(key)];
      if (nuevaCant > 0) {
        copia[key] = nuevaCant;
      }
      return copia;
    });
  }

  // Quitar un item del carrito
  function eliminarDelCarrito(presentacionId) {
    setCarrito((actual) => {
      const copia = { ...actual };
      delete copia[String(presentacionId)];
      delete copia[Number(presentacionId)];
      return copia;
    });
  }

  // Limpiar carrito completo
  function limpiarCarrito() {
    if (unidades === 0) return;
    if (window.confirm("¿Deseas vaciar todos los productos del carrito actual?")) {
      setCarrito({});
      setRecibido("");
      setReferenciaPago("");
      setDescuento(0);
      setDescuentoActivo(false);
    }
  }

  // Procesa un código de barras (desde lector óptico, teclado o cámara del celular)
  const procesarCodigoBarras = async (codigoRaw) => {
    const code = String(codigoRaw || "").trim();
    if (!code) return;

    // 1. Buscar en catálogo local de presentaciones activas
    const coincidencia = catalogo.find(
      (p) => p.codigo_barras && p.codigo_barras.toLowerCase() === code.toLowerCase()
    );

    if (coincidencia) {
      const actual = Number(carrito[String(coincidencia.id)] || carrito[coincidencia.id] || 0);
      if (coincidencia.stock > actual) {
        cambiarCantidad(coincidencia.id, 1);
        setBusqueda("");
        setCodigoNoRegistrado(null);
        setMensaje(`"${coincidencia.producto} (${coincidencia.nombre})" agregado al carrito.`);
        setTipoMensaje("success");
      } else {
        setMensaje(`Stock agotado o insuficiente para "${coincidencia.producto}".`);
        setTipoMensaje("error");
      }
      return;
    }

    // 2. Si no está en catálogo activo, consultar el backend para verificar si está desactivado o es externo
    try {
      const res = await catalogoExternoService.consultarCodigo(code);
      if (res && res.ya_registrado) {
        setMensaje(
          `El producto "${res.data?.nombre || code}" se encuentra desactivado en el inventario y no se puede vender.`
        );
        setTipoMensaje("error");
        setCodigoNoRegistrado(null);
      } else {
        // Código no registrado localmente
        setCodigoNoRegistrado(code);
        setMensaje("");
      }
    } catch {
      // Fallback si la API externa no responde
      setCodigoNoRegistrado(code);
      setMensaje("");
    }
  };

  // Escaneo o envío de búsqueda por teclado (Enter)
  function manejarBusquedaKeyDown(e) {
    if (e.key === "Enter") {
      e.preventDefault();
      procesarCodigoBarras(busqueda);
    }
  }

  // Callback cuando se registra exitosamente un producto desde el modal en Punto de Venta
  const handleProductoRegistrado = async (nuevoProd) => {
    setModalRegistroAbierto(false);
    const codigoRegistrado = codigoNoRegistrado;
    setCodigoNoRegistrado(null);

    // Recargar catálogo desde PostgreSQL
    const catalogoActualizado = await cargarDatos();

    // Buscar la nueva presentación registrada
    const itemEncontrado = catalogoActualizado.find(
      (p) =>
        (codigoRegistrado && p.codigo_barras && p.codigo_barras.toLowerCase() === codigoRegistrado.toLowerCase()) ||
        String(p.producto_id) === String(nuevoProd?.id)
    );

    if (itemEncontrado) {
      if (itemEncontrado.stock > 0) {
        cambiarCantidad(itemEncontrado.id, 1, catalogoActualizado);
        setMensaje(`"${itemEncontrado.producto}" registrado en la bodega y agregado al carrito.`);
        setTipoMensaje("success");
      } else {
        setMensaje(`"${itemEncontrado.producto}" registrado correctamente en el catálogo.`);
        setTipoMensaje("success");
      }
    } else {
      setMensaje(`"${nuevoProd.nombre}" registrado correctamente en el catálogo.`);
      setTipoMensaje("success");
    }
    setBusqueda("");
  };

  // Poner venta en espera (local en la sesión)
  function ponerEnEspera() {
    if (!unidades) {
      setMensaje("Agrega productos antes de poner la venta en espera.");
      setTipoMensaje("error");
      return;
    }

    setEnEspera((actual) => [
      ...actual,
      {
        id: Date.now(),
        carrito: { ...carrito },
        cliente,
        total,
        descuento: descuentoNumero,
        fecha: new Date().toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      },
    ]);

    setCarrito({});
    setCliente("Cliente general");
    setRecibido("");
    setReferenciaPago("");
    setDescuento(0);
    setDescuentoActivo(false);
    setMensaje("Venta guardada en espera de forma local para continuar atendiendo.");
    setTipoMensaje("info");
  }

  // Recuperar venta en espera
  function recuperarVenta(venta) {
    if (
      unidades &&
      !window.confirm("¿Reemplazar la venta actual por la venta en espera?")
    ) {
      return;
    }

    setCarrito(venta.carrito);
    setCliente(venta.cliente);
    setDescuento(venta.descuento || 0);
    setDescuentoActivo(Boolean(venta.descuento));
    setEnEspera((actual) => actual.filter((v) => v.id !== venta.id));
    setMostrarEspera(false);
    setMensaje("Venta recuperada.");
    setTipoMensaje("success");
  }

  // Registrar cobro real en el backend y emitir ticket
  async function cobrar() {
    if (procesandoCobro) return;

    if (!cajaActual) {
      setMensaje(
        "No tienes una sesión de caja abierta. Abre tu caja antes de registrar ventas."
      );
      setTipoMensaje("error");
      return;
    }

    if (!unidades || items.length === 0) {
      setMensaje("Agrega al menos un producto para cobrar.");
      setTipoMensaje("error");
      return;
    }

    if (total <= 0) {
      setMensaje("El total de la venta debe ser mayor a S/ 0.00.");
      setTipoMensaje("error");
      return;
    }

    if (pago === "EFECTIVO" && recibidoNumero < total) {
      setMensaje(
        `El monto recibido (${soles(recibidoNumero)}) es insuficiente para cubrir el total (${soles(total)}).`
      );
      setTipoMensaje("error");
      return;
    }

    setProcesandoCobro(true);
    setMensaje("");

    try {
      const payload = {
        detalles: items.map((item) => ({
          presentacion_id: item.id,
          cantidad: item.cantidad,
        })),
        pagos: [
          {
            metodo_pago: pago,
            monto: total, // La API recibe el monto real de la venta, sin inflar por el vuelto
            referencia:
              pago !== "EFECTIVO" ? referenciaPago.trim() || null : null,
          },
        ],
        descuento: descuentoNumero,
        observaciones: null,
      };

      const ventaGuardada = await ventasService.registrar(payload);

      // Enriquecer detalles para visualización e impresión instantánea del ticket
      const detallesEnriquecidos = (ventaGuardada.detalles || []).map((d) => {
        const itemOriginal = catalogo.find((p) => String(p.id) === String(d.presentacion_id));
        return {
          ...d,
          presentacion: itemOriginal
            ? `${itemOriginal.producto} - ${itemOriginal.nombre}`
            : `Presentación #${d.presentacion_id}`,
        };
      });

      setVentaRegistrada({
        ...ventaGuardada,
        usuario: user?.nombre || "Laura Marcelo",
        detalles: detallesEnriquecidos,
      });

      setPagoInfoTicket({
        recibido: pago === "EFECTIVO" ? recibidoNumero : total,
        vuelto: pago === "EFECTIVO" ? vuelto : 0,
        cliente: cliente,
      });

      // Mostrar modal de ticket interno de 80 mm
      setTicketModalAbierto(true);

      // Limpiar carrito ÚNICAMENTE tras confirmación exitosa del backend
      setCarrito({});
      setRecibido("");
      setReferenciaPago("");
      setDescuento(0);
      setDescuentoActivo(false);
      setMensaje(`Venta #${ventaGuardada.id} registrada correctamente.`);
      setTipoMensaje("success");

      // Actualizar stock y estado de caja
      await cargarDatos();
    } catch (err) {
      console.error("Error al registrar venta:", err);
      // Mantener el carrito intacto y mostrar el mensaje del servidor
      const errMsg =
        err?.message ||
        "Error de conexión con el servidor. No se realizó ningún reintento automático para evitar duplicar el cobro.";
      setMensaje(errMsg);
      setTipoMensaje("error");
    } finally {
      setProcesandoCobro(false);
    }
  }

  // Atajos de teclado (F2: Enfocar lector/Buscar, F4: Cobrar, F8: Poner en espera)
  useEffect(() => {
    function atajos(evento) {
      const etiqueta = evento.target?.tagName;
      if (evento.key === "F2") {
        evento.preventDefault();
        enfocarLector();
      }
      if (evento.key === "F4") {
        evento.preventDefault();
        document.getElementById("boton-cobrar")?.click();
      }
      if (evento.key === "F8") {
        evento.preventDefault();
        document.getElementById("boton-espera")?.click();
      }
      if (evento.key === "Escape" && etiqueta !== "INPUT") {
        setMostrarEspera(false);
        setMensaje("");
      }
    }

    window.addEventListener("keydown", atajos);
    return () => window.removeEventListener("keydown", atajos);
  }, []);

  return (
    <div className="space-y-4 pb-6 text-slate-800 dark:text-white min-h-[calc(100vh-80px)]">
      {/* BARRA SUPERIOR: TÍTULO Y ESTADO DE CAJA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Nueva venta
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Busca, escanea y vende. Registro en vivo conectado a caja.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {cajaActual ? (
            <Link
              to="/caja"
              className="flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-800/80 dark:bg-emerald-950/70 dark:text-emerald-400 dark:hover:bg-emerald-900/60 shadow-xs"
              title="Sesión de caja activa. Clic para ver arqueo."
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
              Caja #{cajaActual.id} · {user?.nombre || "Laura Marcelo"}
            </Link>
          ) : (
            <Link
              to="/caja"
              className="flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-medium text-amber-700 transition hover:bg-amber-100 dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-400 dark:hover:bg-amber-900/60 shadow-xs"
              title="No hay caja abierta. Clic para abrir."
            >
              <AlertTriangle size={13} className="text-amber-600 dark:text-amber-400" />
              Caja cerrada
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMostrarEspera(true)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-surface px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-[#2e3158] dark:bg-[#1e2040] dark:text-slate-300 dark:hover:bg-[#282b54] shadow-sm"
          >
            <Pause size={13} /> Ventas en espera ({enEspera.length})
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setCodigoNoRegistrado(null);
                setModalRegistroAbierto(true);
              }}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition active:scale-95"
              title="Registrar nuevo producto en PostgreSQL"
            >
              <Plus size={14} strokeWidth={2.5} />
              <span className="hidden sm:inline">Nuevo producto</span>
            </button>
          )}
        </div>
      </div>

      {/* ADVERTENCIA DE CAJA CERRADA */}
      {!cargando && !cajaActual && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 sm:flex-row sm:items-center shadow-sm dark:border-amber-800/80 dark:bg-amber-950/40 dark:text-amber-300">
          <div className="flex items-center gap-3">
            <AlertTriangle size={22} className="shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-semibold text-amber-900 dark:text-amber-200 text-sm">
                Caja cerrada — No tienes una sesión activa en este momento
              </p>
              <p className="text-[11px] text-amber-700 dark:text-amber-300/80 mt-0.5">
                Para poder cobrar y registrar ventas en el inventario, debes abrir tu caja con su saldo inicial.
              </p>
            </div>
          </div>
          <Link
            to="/caja"
            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-amber-500 shadow-md"
          >
            Abrir sesión de caja
            <ArrowRight size={14} />
          </Link>
        </div>
      )}

      {/* ALERTA DE CÓDIGO DE BARRAS NO REGISTRADO */}
      {codigoNoRegistrado && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 shadow-md dark:border-amber-700/80 dark:bg-amber-950/60 dark:text-amber-200 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400">
              <ScanBarcode size={22} />
            </div>
            <div>
              <p className="font-bold text-amber-900 dark:text-amber-100 text-sm">
                Producto no registrado con código: <span className="font-mono underline tracking-wide text-slate-900 dark:text-white">{codigoNoRegistrado}</span>
              </p>
              <p className="text-[11.5px] text-amber-800 dark:text-amber-300/80 mt-0.5">
                Este código no figura en la bodega. Puedes buscarlo automáticamente en Open Food Facts para registrarlo.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            {isAdmin ? (
              <button
                type="button"
                onClick={() => setModalRegistroAbierto(true)}
                className="flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-bold text-white shadow-md shadow-indigo-600/30 transition active:scale-95"
              >
                <Plus size={15} strokeWidth={2.5} />
                <span>Registrar producto con este código</span>
              </button>
            ) : (
              <span className="text-[11px] italic text-amber-800 bg-amber-100 px-3 py-1.5 rounded-lg border border-amber-200 dark:text-amber-400/90 dark:bg-amber-900/40 dark:border-amber-800/60">
                Pide a la administradora registrar este código
              </span>
            )}
            <button
              type="button"
              onClick={() => setCodigoNoRegistrado(null)}
              className="text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white p-1 rounded-lg hover:bg-slate-200/50 dark:hover:bg-white/10"
              title="Descartar aviso"
              aria-label="Descartar"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* MENSAJES Y ALERTAS */}
      {mensaje && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs transition shadow-sm ${
            tipoMensaje === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/70 dark:text-rose-300"
              : tipoMensaje === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
              : "border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300"
          }`}
        >
          <span className="flex items-center gap-2 font-medium">
            {tipoMensaje === "error" ? (
              <CircleAlert size={16} className="text-rose-600 dark:text-rose-400 shrink-0" />
            ) : tipoMensaje === "success" ? (
              <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <CircleAlert size={16} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
            )}
            {mensaje}
          </span>
          <button
            type="button"
            onClick={() => setMensaje("")}
            aria-label="Cerrar aviso"
            className="text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* CUERPO PRINCIPAL: CATÁLOGO (IZQUIERDA) Y CARRITO (DERECHA) */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_370px]">
        {/* ZONA IZQUIERDA: BUSCADOR, CATEGORÍAS Y GRILLA DE PRODUCTOS */}
        <div className="min-w-0 space-y-3.5">
          {/* BUSCADOR Y BOTÓN ENFOCAR LECTOR */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search
                size={18}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                ref={buscadorRef}
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                onKeyDown={manejarBusquedaKeyDown}
                placeholder="Buscar por producto, presentación o código de barras (Enter para escanear)..."
                className="w-full rounded-xl border border-slate-200 bg-surface pl-10 pr-10 py-3 text-xs text-slate-800 placeholder:text-slate-400 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-[#2e3158] dark:bg-[#181a33] dark:text-white dark:placeholder:text-slate-400"
              />
              {busqueda ? (
                <button
                  type="button"
                  onClick={() => setBusqueda("")}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white"
                >
                  <X size={14} />
                </button>
              ) : (
                <ScanBarcode
                  size={18}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none"
                />
              )}
            </div>

            <button
              type="button"
              onClick={() => setEscanerModalAbierto(true)}
              className="flex shrink-0 items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-3.5 sm:px-4 py-3 text-xs font-semibold text-white shadow-sm transition active:scale-95"
              title="Abrir cámara del celular para escanear código de barras"
            >
              <Camera size={16} />
              <span className="hidden sm:inline">Escanear con cámara</span>
              <span className="sm:hidden">Escanear</span>
            </button>

            <button
              type="button"
              onClick={enfocarLector}
              className="flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-surface px-4 py-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-[#2e3158] dark:bg-[#1e2040] dark:text-slate-200 dark:hover:bg-[#282b54] active:scale-95"
              title="Enfocar buscador para lector óptico de mano o teclado (F2)"
            >
              <ScanBarcode size={16} />
              <span className="hidden md:inline">Enfocar lector</span>
            </button>
          </div>

          {/* BARRA DE CATEGORÍAS EN UNA SOLA LÍNEA CON FLECHAS */}
          <div className="relative flex items-center gap-1.5 py-0.5">
            <button
              type="button"
              onClick={() => scrollCategorias(-240)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-surface text-slate-600 shadow-xs transition hover:bg-slate-100 hover:text-slate-900 active:scale-95 dark:border-[#282b4a] dark:bg-[#181a33] dark:text-slate-300 dark:hover:bg-[#202242] dark:hover:text-white"
              title="Desplazar a la izquierda"
              aria-label="Ver categorías anteriores"
            >
              <ChevronLeft size={16} />
            </button>

            <div
              ref={categoriasScrollRef}
              className="flex flex-1 items-center gap-2 overflow-x-auto scroll-smooth py-1 px-0.5"
              style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
            >
              {categorias
                .filter(
                  (nombre) =>
                    !nombre.toLowerCase().includes("prueba") &&
                    !nombre.toLowerCase().includes("jwt")
                )
                .map((nombre) => {
                  const seleccionado =
                    categoria.toLowerCase() === nombre.toLowerCase();
                  return (
                    <button
                      key={nombre}
                      type="button"
                      onClick={() => setCategoria(nombre)}
                      className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium transition active:scale-95 whitespace-nowrap ${
                        seleccionado
                          ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30 font-semibold"
                          : "border border-slate-200 bg-surface text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-[#282b4a] dark:bg-[#181a33] dark:text-slate-300 dark:hover:bg-[#202242] dark:hover:text-white"
                      }`}
                    >
                      {nombre}
                    </button>
                  );
                })}
            </div>

            <button
              type="button"
              onClick={() => scrollCategorias(240)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-surface text-slate-600 shadow-xs transition hover:bg-slate-100 hover:text-slate-900 active:scale-95 dark:border-[#282b4a] dark:bg-[#181a33] dark:text-slate-300 dark:hover:bg-[#202242] dark:hover:text-white"
              title="Desplazar a la derecha"
              aria-label="Ver más categorías"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* CONTEO Y ESTADO DE LECTOR */}
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-medium">
              {productosVisibles.length}{" "}
              {productosVisibles.length === 1
                ? "producto encontrado"
                : "productos encontrados"}
            </span>
            <span className="flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
              <ScanBarcode size={14} /> Lector listo (F2 para buscar)
            </span>
          </div>

          {/* GRILLA DE TARJETAS DE PRODUCTOS */}
          {cargando ? (
            <div className="flex min-h-64 items-center justify-center rounded-2xl border border-slate-200 bg-surface p-8 text-center text-xs text-slate-500 dark:border-[#272948] dark:bg-[#181a33] dark:text-slate-400 shadow-sm">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600 dark:text-indigo-500" />
              Cargando catálogo comercial desde PostgreSQL...
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {productosVisibles.map((pr) => {
                const Icono = pr.icono;
                const agotado = pr.stock <= 0;
                const cantidadEnCarrito = Number(carrito[String(pr.id)] || carrito[pr.id] || 0);

                return (
                  <div
                    key={pr.id}
                    onClick={() => {
                      if (agotado) {
                        setMensaje(`⚠️ "${pr.producto}" tiene stock 0. Registra stock en Inventario para venderlo.`);
                        setTipoMensaje("error");
                        return;
                      }
                      if (cantidadEnCarrito >= pr.stock) {
                        setMensaje(`Stock disponible completado (${pr.stock} und) para "${pr.producto}".`);
                        setTipoMensaje("error");
                        return;
                      }
                      cambiarCantidad(pr.id, 1);
                      setMensaje(`"${pr.producto}" agregado al carrito.`);
                      setTipoMensaje("success");
                    }}
                    className={`relative flex gap-2.5 sm:gap-3.5 rounded-2xl border border-slate-200 bg-surface p-2.5 sm:p-3.5 shadow-sm transition-all hover:border-indigo-400 hover:shadow-md cursor-pointer select-none active:scale-[0.99] dark:border-[#272948] dark:bg-[#181a33] dark:hover:border-indigo-500/40 group ${
                      agotado ? "opacity-60 cursor-not-allowed" : ""
                    } ${
                      cantidadEnCarrito > 0
                        ? "border-indigo-400/90 ring-1 ring-indigo-400/40 dark:border-indigo-500/60 dark:ring-indigo-500/30"
                        : ""
                    }`}
                  >
                    {/* Contenedor de miniatura/ícono de producto */}
                    <div className="relative flex h-24 w-20 sm:h-28 sm:w-24 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 p-1.5 sm:p-2 overflow-hidden dark:border-white/[0.05] dark:bg-white/[0.03]">
                      {pr.imagen_url ? (
                        <img
                          src={pr.imagen_url}
                          alt={pr.producto}
                          className="h-full w-full object-contain transition group-hover:scale-105"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                            if (e.currentTarget.nextElementSibling) {
                              e.currentTarget.nextElementSibling.classList.remove('hidden');
                            }
                          }}
                        />
                      ) : null}
                      <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition group-hover:scale-105 dark:bg-indigo-500/10 dark:text-indigo-400 ${pr.imagen_url ? 'hidden' : ''}`}>
                        <Icono size={28} strokeWidth={1.8} />
                      </div>
                    </div>

                    {/* Información y controles del producto */}
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        {/* Categoría en morado/magenta */}
                        <div className="flex items-start justify-between gap-1 pr-14">
                          <span className="truncate text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-purple-400">
                            {pr.categoria}
                          </span>
                        </div>

                        {/* Badge de stock en la esquina superior derecha */}
                        <span
                          className={`absolute top-3 right-3 rounded-md px-2 py-0.5 text-[10.5px] font-semibold ${
                            agotado
                              ? "border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/80 dark:bg-rose-950/70 dark:text-rose-400"
                              : pr.stock <= 5
                              ? "border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-400"
                              : "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/80 dark:bg-emerald-950/70 dark:text-emerald-400"
                          }`}
                        >
                          {agotado ? "Agotado" : `${pr.stock} ${pr.unidad_base?.toLowerCase() || "und"}`}
                        </span>

                        {/* Nombre del producto */}
                        <h3
                          className="mt-1 truncate text-xs sm:text-sm font-semibold text-slate-900 dark:text-white"
                          title={pr.producto}
                        >
                          {pr.producto}
                        </h3>

                        {/* Presentación */}
                        <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {pr.nombre}
                        </p>

                        {/* Código de barras */}
                        {pr.codigo_barras && (
                          <p className="mt-0.5 truncate font-mono text-[9.5px] text-slate-400 dark:text-slate-500">
                            {pr.codigo_barras}
                          </p>
                        )}
                      </div>

                      {/* Precio, estado en carrito y Botón Agregar */}
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex flex-col">
                          <span className="font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                            {soles(pr.precio)}
                          </span>
                          {cantidadEnCarrito > 0 && (
                            <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                              ✓ {cantidadEnCarrito} en carrito
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={agotado || cantidadEnCarrito >= pr.stock}
                          onClick={(e) => {
                            e.stopPropagation();
                            cambiarCantidad(pr.id, 1);
                            setMensaje(`"${pr.producto}" agregado al carrito.`);
                            setTipoMensaje("success");
                          }}
                          aria-label={`Agregar ${pr.producto}`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm transition hover:bg-indigo-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus size={15} strokeWidth={2.5} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!cargando && !productosVisibles.length && (
            <div className="rounded-2xl border border-slate-200 bg-surface p-10 text-center text-sm text-slate-500 shadow-sm dark:border-[#272948] dark:bg-[#181a33] dark:text-slate-400">
              <Package size={32} className="mx-auto text-slate-400 dark:text-slate-500 mb-2" />
              <p className="font-medium text-slate-700 dark:text-slate-300">No se encontraron productos activos</p>
              <p className="text-xs text-slate-500 mt-1">
                Intenta con otro término de búsqueda o selecciona la pestaña «Todos».
              </p>
            </div>
          )}
        </div>

        {/* ZONA DERECHA: CARRITO Y COBRO («VENTA ACTUAL») */}
        <aside
          id="carrito-seccion"
          className="sticky top-4 flex flex-col justify-between rounded-2xl border border-slate-200 bg-surface p-4 sm:p-5 text-slate-800 shadow-lg dark:border-[#272948] dark:bg-[#181a33] dark:text-white dark:shadow-xl scroll-mt-20"
        >
          <div>
            {/* ENCABEZADO DEL CARRITO */}
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Venta actual</h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {unidades} {unidades === 1 ? "producto" : "productos"}
                </p>
              </div>

              {unidades > 0 && (
                <button
                  type="button"
                  onClick={limpiarCarrito}
                  className="flex items-center gap-1.5 text-xs text-slate-500 transition hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
                  title="Vaciar todo el carrito"
                >
                  <Trash2 size={14} />
                  Limpiar
                </button>
              )}
            </div>

            {/* LISTA DE ITEMS EN EL CARRITO */}
            <div className="my-3 max-h-[350px] space-y-2.5 overflow-y-auto pr-1">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 transition dark:border-white/[0.04] dark:bg-[#1e2040]/50"
                >
                  {/* Ícono o imagen de miniatura */}
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-surface p-1 overflow-hidden dark:border-white/[0.06] dark:bg-white/[0.03]">
                    {item.imagen_url ? (
                      <img
                        src={item.imagen_url}
                        alt={item.producto}
                        className="h-full w-full object-contain"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                          if (e.currentTarget.nextElementSibling) {
                            e.currentTarget.nextElementSibling.classList.remove('hidden');
                          }
                        }}
                      />
                    ) : null}
                    <item.icono size={20} className={`text-indigo-600 dark:text-indigo-400 ${item.imagen_url ? 'hidden' : ''}`} />
                  </div>

                  {/* Nombre y Stepper */}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-800 dark:text-white">
                      {item.producto}
                    </p>
                    <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                      {soles(item.precio)} c/u
                    </p>

                    <div className="mt-1.5 inline-flex items-center rounded-lg border border-slate-200 bg-surface dark:border-[#2e3158] dark:bg-[#15162c]">
                      <button
                        type="button"
                        onClick={() => cambiarCantidad(item.id, -1)}
                        className="px-2 py-0.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                        aria-label="Disminuir"
                      >
                        <Minus size={11} />
                      </button>
                      <span className="min-w-6 text-center text-xs font-semibold text-slate-800 dark:text-white">
                        {item.cantidad}
                      </span>
                      <button
                        type="button"
                        disabled={item.cantidad >= item.stock}
                        onClick={() => cambiarCantidad(item.id, 1)}
                        className="px-2 py-0.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white disabled:opacity-30"
                        aria-label="Aumentar"
                      >
                        <Plus size={11} />
                      </button>
                    </div>
                  </div>

                  {/* Eliminar y Subtotal de línea */}
                  <div className="flex flex-col items-end justify-between self-stretch">
                    <button
                      type="button"
                      onClick={() => eliminarDelCarrito(item.id)}
                      className="text-slate-400 hover:text-rose-500 dark:text-slate-400 dark:hover:text-rose-400 transition"
                      title="Quitar producto"
                    >
                      <Trash2 size={13} />
                    </button>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {soles(item.subtotal)}
                    </span>
                  </div>
                </div>
              ))}

              {!items.length && (
                <div className="flex flex-col items-center justify-center py-8 text-center text-slate-400 dark:text-slate-500">
                  <ShoppingCart size={28} className="text-slate-400 dark:text-slate-500 mb-2" />
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">El carrito está vacío</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Haz clic en «+» o escanea un código para agregar productos
                  </p>
                </div>
              )}
            </div>

            {/* DESGLOSE Y TOTALES */}
            <div className="border-t border-slate-200 dark:border-[#272948] pt-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Subtotal</span>
                <span className="font-medium text-slate-800 dark:text-slate-200">{soles(subtotalBruto)}</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Descuento</span>
                {descuentoActivo ? (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">S/</span>
                    <input
                      type="number"
                      min="0"
                      max={subtotalBruto}
                      step="0.5"
                      value={descuento || ""}
                      onChange={(e) => setDescuento(e.target.value)}
                      placeholder="0.00"
                      className="w-16 rounded-md border border-slate-200 bg-surface px-2 py-0.5 text-right font-mono text-xs text-slate-800 focus:outline-none focus:border-indigo-500 dark:border-[#2e3158] dark:bg-[#141529] dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setDescuento(0);
                        setDescuentoActivo(false);
                      }}
                      className="text-slate-400 hover:text-rose-500 dark:hover:text-rose-400"
                      title="Quitar descuento"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDescuentoActivo(true)}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
                  >
                    {Number(descuento) > 0 ? `- ${soles(descuento)}` : "Agregar"}
                  </button>
                )}
              </div>

              <div className="flex items-baseline justify-between pt-2 border-t border-dashed border-slate-200 dark:border-[#2e3158]">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  Total a pagar
                </span>
                <span className="text-2xl font-bold text-slate-900 dark:text-white">
                  {soles(total)}
                </span>
              </div>
            </div>

            {/* MÉTODOS DE PAGO (ÚNICAMENTE EFECTIVO, YAPE Y PLIN - SIN TARJETA) */}
            <div className="mt-4">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                Método de pago
              </p>
              <div className="grid grid-cols-3 gap-2">
                {PAGOS.map(({ id, etiqueta, icono: Icono }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPago(id)}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 px-1 text-xs transition ${
                      pago === id
                        ? "border-2 border-indigo-600 bg-indigo-50 text-indigo-700 font-bold shadow-sm dark:border-indigo-500 dark:bg-[#24225a] dark:text-white dark:shadow-indigo-600/20"
                        : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 dark:border-[#2e3158] dark:bg-[#1e2040] dark:text-slate-400 dark:hover:border-slate-500 dark:hover:text-slate-200"
                    }`}
                  >
                    <Icono size={15} />
                    <span>{etiqueta}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* CAMPOS ESPECÍFICOS SEGÚN FORMA DE PAGO */}
            {pago === "EFECTIVO" ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10.5px] text-slate-600 dark:text-slate-400 block mb-1">
                    Monto recibido
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={recibido}
                    onChange={(e) => setRecibido(e.target.value)}
                    placeholder={total > 0 ? total.toFixed(2) : "0.00"}
                    className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:border-indigo-500 dark:border-[#2e3158] dark:bg-[#141529] dark:text-white"
                  />
                </div>
                <div>
                  <span className="text-[10.5px] text-slate-600 dark:text-slate-400 block mb-1">
                    Vuelto
                  </span>
                  <div className="flex h-[38px] items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 font-mono text-sm font-bold text-emerald-800 dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-400">
                    {soles(vuelto)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-3">
                <label className="text-[10.5px] text-slate-600 dark:text-slate-400 block mb-1">
                  N° de Operación / Referencia {pago} (opcional)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={referenciaPago}
                  onChange={(e) => setReferenciaPago(e.target.value)}
                  placeholder="Ej: Op. 846291"
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 dark:border-[#2e3158] dark:bg-[#141529] dark:text-white dark:placeholder:text-slate-500"
                />
              </div>
            )}

            {/* BOTÓN PRINCIPAL «COBRAR E IMPRIMIR» */}
            <button
              id="boton-cobrar"
              type="button"
              disabled={
                !cajaActual ||
                !items.length ||
                procesandoCobro ||
                (pago === "EFECTIVO" && recibidoNumero < total)
              }
              onClick={cobrar}
              className="mt-4 flex w-full items-center justify-between rounded-xl bg-gradient-to-r from-indigo-500 via-indigo-600 to-purple-600 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/30 transition hover:from-indigo-600 hover:to-purple-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <div className="flex items-center gap-2">
                {procesandoCobro ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ReceiptText size={17} />
                )}
                <span>{procesandoCobro ? "Procesando cobro..." : "Cobrar e imprimir"}</span>
              </div>
              <span className="font-mono text-base">{soles(total)}</span>
            </button>

            <p className="mt-2 text-center text-[10.5px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1">
              <Info size={12} className="text-slate-500 dark:text-slate-400 shrink-0" />
              Al confirmar, se genera e imprime el ticket interno.
            </p>
          </div>

          {/* ACCIONES INFERIORES: PONER EN ESPERA Y CANCELAR VENTA */}
          <div className="mt-3 flex items-center gap-2">
            <button
              id="boton-espera"
              type="button"
              disabled={!items.length}
              onClick={ponerEnEspera}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2.5 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-[#2e3158] dark:bg-[#1e2040] dark:text-slate-300 dark:hover:bg-[#262852] disabled:opacity-40 shadow-sm"
            >
              <Pause size={13} />
              Poner en espera
            </button>
            <button
              type="button"
              disabled={!items.length}
              onClick={limpiarCarrito}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 py-2.5 px-3 text-xs font-semibold text-rose-600 transition hover:bg-rose-100 hover:text-rose-700 dark:border-transparent dark:bg-transparent dark:text-rose-400 dark:hover:bg-rose-950/20 dark:hover:text-rose-300 disabled:opacity-40"
            >
              Cancelar venta
            </button>
          </div>
        </aside>
      </div>

      {/* BARRA FLOTANTE MÓVIL DE ACCESO RÁPIDO AL CARRITO */}
      {unidades > 0 && (
        <div className="fixed bottom-3 inset-x-3 z-40 xl:hidden">
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-indigo-700 via-indigo-600 to-purple-700 p-3 sm:p-3.5 text-white shadow-2xl shadow-indigo-950/60 border border-indigo-400/30 backdrop-blur-md">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <ShoppingCart size={18} />
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold">
                  {unidades}
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-[10px] uppercase font-bold tracking-wider text-indigo-200">
                  {unidades} {unidades === 1 ? "artículo" : "artículos"}
                </p>
                <p className="text-sm sm:text-base font-extrabold truncate">{soles(total)}</p>
              </div>
            </div>
            <a
              href="#carrito-seccion"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById("carrito-seccion")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-50 shadow-sm active:scale-95 shrink-0"
            >
              <span>Ver carrito</span>
              <ArrowRight size={14} />
            </a>
          </div>
        </div>
      )}

      {/* MODAL DE VENTAS EN ESPERA */}
      {mostrarEspera && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={() => setMostrarEspera(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Ventas en espera"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-surface p-5 text-slate-800 shadow-2xl dark:border-[#2e3158] dark:bg-[#181a33] dark:text-white"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#2e3158] pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">Ventas en espera</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Guardadas temporalmente en esta sesión de trabajo
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMostrarEspera(false)}
                aria-label="Cerrar"
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {!enEspera.length ? (
              <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No hay ventas guardadas en espera.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {enEspera.map((v, indice) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-[#2e3158] dark:bg-[#1e2040]"
                  >
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        Ticket en espera #{indice + 1} ({v.cliente})
                      </p>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {v.fecha} · {Object.values(v.carrito).reduce((a, b) => a + b, 0)} unidades · {soles(v.total)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => recuperarVenta(v)}
                      className="flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 transition"
                    >
                      <RotateCcw size={13} /> Recuperar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL DE TICKET DE VENTA INTERNO DE 80 MM */}
      {ticketModalAbierto && ventaRegistrada && (
        <TicketVentaModal
          isOpen={ticketModalAbierto}
          onClose={() => setTicketModalAbierto(false)}
          venta={ventaRegistrada}
          pagoInfo={pagoInfoTicket}
          onNuevaVenta={() => {
            setTicketModalAbierto(false);
            setBusqueda("");
            enfocarLector();
          }}
        />
      )}
      {/* MODAL DE REGISTRO RÁPIDO DE PRODUCTO (OPEN FOOD FACTS / NUEVO) */}
      <RegistrarProductoModal
        isOpen={modalRegistroAbierto}
        onClose={() => setModalRegistroAbierto(false)}
        onSuccess={handleProductoRegistrado}
        codigoInicial={codigoNoRegistrado || ""}
        categorias={categoriasObj}
      />

      {/* MODAL DE ESCÁNER DE CÓDIGOS DE BARRAS CON CÁMARA */}
      <BarcodeScannerModal
        isOpen={escanerModalAbierto}
        onClose={() => setEscanerModalAbierto(false)}
        onScan={procesarCodigoBarras}
        titulo="Escanear producto para la venta"
      />
    </div>
  );
}
