import { useState, useEffect, useRef, useMemo } from 'react';
import {
  ScanBarcode,
  Package,
  CheckCircle2,
  AlertTriangle,
  X,
  Loader2,
  Plus,
  ChevronDown,
  Check,
  UploadCloud,
  Image as ImageIcon,
  Search,
  Link2,
  Camera,
  Upload,
} from 'lucide-react';
import { catalogoExternoService } from '../../../services/catalogoExternoService';
import { productosService } from '../../../services/productosService';
import { categoriasService } from '../../../services/categoriasService';
import { proveedoresService } from '../../../services/proveedoresService';
import { useAuth } from '../../../hooks/useAuth';
import CrearCategoriaModal from '../../categorias/components/CrearCategoriaModal';
import BarcodeScannerModal from '../../../components/shared/BarcodeScannerModal';

/**
 * Función de inferencia inteligente de categoría para bodegas peruanas.
 */
function inferirCategoriaBodega(nombre, categoriaExterna, categoriasDisponibles = []) {
  if (!Array.isArray(categoriasDisponibles) || categoriasDisponibles.length === 0) {
    return null;
  }

  const texto = `${nombre || ''} ${categoriaExterna || ''}`.toLowerCase();

  const reglas = [
    {
      cat: 'Conservas y enlatados',
      keywords: ['atun', 'atún', 'conserva', 'enlatado', 'sardina', 'durazno al jugo', 'grano de elote', 'alverjita', 'filete de', 'lomito', 'trozos de atun', 'canned tuna', 'canned fish', 'fish'],
    },
    {
      cat: 'Fideos y pastas',
      keywords: ['fideo', 'fideos', 'pasta', 'linguini', 'tallarin', 'tallarines', 'spaghetti', 'espagueti', 'macarron', 'tornillo', 'canuto', 'lasagna', 'pastas'],
    },
    {
      cat: 'Aceites y condimentos',
      keywords: ['aceite', 'vinagre', 'sillon', 'sillao', 'siyau', 'soya', 'kikko', 'tuco', 'mayonesa', 'mostaza', 'ketchup', 'ajinomoto', 'comino', 'pimienta', 'oregano', 'sal de mesa', 'condimento', 'aderezo', 'salsa', 'sauce'],
    },
    {
      cat: 'Lácteos',
      keywords: ['leche', 'yogurt', 'yogur', 'queso', 'mantequilla', 'margarina', 'crema de leche', 'manjar', 'dairy', 'milk'],
    },
    {
      cat: 'Galletas y snacks',
      keywords: ['galleta', 'galletas', 'snack', 'snacks', 'doritos', 'papas', 'lays', 'chifles', 'piqueo', 'tortees', 'cheetos', 'chips', 'biscuits'],
    },
    {
      cat: 'Golosinas y chocolates',
      keywords: ['chocolate', 'chocolates', 'caramelo', 'caramelos', 'chupetin', 'chupetines', 'turron', 'turrón', 'bombom', 'sublime', 'triangulo', 'wafer', 'chicle', 'candy'],
    },
    {
      cat: 'Bebidas',
      keywords: ['gaseosa', 'inka kola', 'coca cola', 'agua mineral', 'agua de mesa', 'cielo', 'san luis', 'san mateo', 'jugo', 'rehidratante', 'sporade', 'gatorade', 'frugos', 'volt', 'cifrut', 'cerveza', 'vino', 'ron', 'pisco', 'soda'],
    },
    {
      cat: 'Panadería',
      keywords: ['pan ', 'panes', 'tostada', 'tostadas', 'paneton', 'panetón', 'bizcocho', 'keke', 'bread'],
    },
    {
      cat: 'Cereales y desayunos',
      keywords: ['cereal', 'cereales', 'avena', 'quaker', 'quinua', 'maca', 'chocapic', 'corn flakes', 'milo', 'nesquik', 'cereals'],
    },
    {
      cat: 'Embutidos y refrigerados',
      keywords: ['jamon', 'jamón', 'hot dog', 'salchicha', 'jamonada', 'tocino', 'mortadela', 'chorizo'],
    },
    {
      cat: 'Limpieza del hogar',
      keywords: ['detergente', 'lejia', 'lejía', 'suavizante', 'lavavajilla', 'ayudin', 'ayudín', 'sapolio', 'poett', 'clorox', 'limpiatodo', 'jabon de lavar', 'bolivar', 'ariel', 'cleaning'],
    },
    {
      cat: 'Higiene personal',
      keywords: ['shampoo', 'champu', 'acondicionador', 'desodorante', 'crema dental', 'dentifrico', 'colgate', 'cepillo', 'jabon de tocador', 'toalla higienica', 'afeitadora', 'prestobarba', 'talco'],
    },
    {
      cat: 'Papel y descartables',
      keywords: ['papel higienico', 'papel toalla', 'servilleta', 'servilletas', 'plato descartable', 'vaso descartable'],
    },
    {
      cat: 'Mascotas',
      keywords: ['ricocan', 'ricocat', 'mimaskot', 'dog chow', 'cat chow', 'comida para perro', 'comida para gato', 'pet food'],
    },
    {
      cat: 'Abarrotes',
      keywords: ['arroz', 'azucar', 'azúcar', 'menestra', 'lenteja', 'frijol', 'harina', 'groceries'],
    },
  ];

  for (const regla of reglas) {
    if (regla.keywords.some((kw) => texto.includes(kw))) {
      const encontrada = categoriasDisponibles.find(
        (c) => c.nombre.toLowerCase() === regla.cat.toLowerCase()
      );
      if (encontrada) return encontrada;
    }
  }

  if (categoriaExterna) {
    const ext = categoriaExterna.trim().toLowerCase();
    const exacta = categoriasDisponibles.find(
      (c) => c.nombre.toLowerCase() === ext
    );
    if (exacta) return exacta;
  }

  return null;
}

const UNIDADES_MEDIDA = [
  { id: 'UND', etiqueta: 'Unidad (und)' },
  { id: 'KG', etiqueta: 'Kilogramo (kg)' },
  { id: 'L', etiqueta: 'Litro (L)' },
];

export default function RegistrarProductoModal({
  isOpen,
  onClose,
  onSuccess,
  codigoInicial = '',
  categorias = [],
}) {
  const { isAdmin } = useAuth();

  // Estados del formulario según diseño exacto
  const [nombre, setNombre] = useState('');
  const [codigoBarras, setCodigoBarras] = useState(codigoInicial);
  const [categoriaId, setCategoriaId] = useState('');
  const [precioVenta, setPrecioVenta] = useState('');
  const [costoUnitario, setCostoUnitario] = useState('');
  const [stockInicial, setStockInicial] = useState('0');
  const [stockMinimo, setStockMinimo] = useState('8');
  const [unidadMedida, setUnidadMedida] = useState('UND');
  const [proveedorId, setProveedorId] = useState('');
  const [imagenUrl, setImagenUrl] = useState('');
  const [presentacionNombre, setPresentacionNombre] = useState('Unidad');

  // Listados cargados desde backend
  const [categoriasLocales, setCategoriasLocales] = useState(categorias);
  const [proveedores, setProveedores] = useState([]);

  // Estados de control
  const [buscando, setBuscando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [notificacion, setNotificacion] = useState(null);
  const [codigoYaRegistrado, setCodigoYaRegistrado] = useState(false);
  const [productoDuplicado, setProductoDuplicado] = useState(null);

  // Dropdowns bonitos
  const [dropdownCatAbierto, setDropdownCatAbierto] = useState(false);
  const [busquedaCat, setBusquedaCat] = useState('');
  const [dropdownUnidadAbierto, setDropdownUnidadAbierto] = useState(false);
  const [dropdownProvAbierto, setDropdownProvAbierto] = useState(false);

  // Modal para agregar nueva categoría y escáner de cámara
  const [modalCatAbierto, setModalCatAbierto] = useState(false);
  const [escanerModalAbierto, setEscanerModalAbierto] = useState(false);

  // Input file refs para galería y cámara
  const fileInputRef = useRef(null);
  const inputGaleriaRef = useRef(null);
  const inputCamaraRef = useRef(null);
  const codigoInputRef = useRef(null);
  const nombreInputRef = useRef(null);
  const precioInputRef = useRef(null);
  const catMenuRef = useRef(null);
  const unidadMenuRef = useRef(null);
  const provMenuRef = useRef(null);

  // Cargar categorías y proveedores
  const cargarDatosReferenciales = async () => {
    try {
      const [catsRes, provsRes] = await Promise.all([
        categoriasService.listar(),
        proveedoresService.listar().catch(() => []),
      ]);
      if (Array.isArray(catsRes)) setCategoriasLocales(catsRes);
      if (Array.isArray(provsRes)) setProveedores(provsRes);
      return catsRes;
    } catch (err) {
      console.error('Error al cargar datos referenciales:', err);
    }
    return [];
  };

  useEffect(() => {
    if (isOpen) {
      setError('');
      setNotificacion(null);
      setCodigoYaRegistrado(false);
      setProductoDuplicado(null);
      setDropdownCatAbierto(false);
      setDropdownUnidadAbierto(false);
      setDropdownProvAbierto(false);
      setBusquedaCat('');

      cargarDatosReferenciales().then((cats) => {
        if (codigoInicial) {
          setCodigoBarras(codigoInicial);
          ejecutarBusqueda(codigoInicial, cats);
        }
      });

      if (!codigoInicial) {
        setNombre('');
        setCodigoBarras('');
        setCategoriaId('');
        setPrecioVenta('');
        setCostoUnitario('');
        setStockInicial('0');
        setStockMinimo('8');
        setUnidadMedida('UND');
        setProveedorId('');
        setImagenUrl('');
        setPresentacionNombre('Unidad');
      }

      setTimeout(() => {
        if (codigoInicial) {
          nombreInputRef.current?.focus();
        } else {
          codigoInputRef.current?.focus();
        }
      }, 150);
    }
  }, [isOpen, codigoInicial]);

  // Cerrar popovers al hacer click afuera
  useEffect(() => {
    function clickAfuera(e) {
      if (catMenuRef.current && !catMenuRef.current.contains(e.target)) {
        setDropdownCatAbierto(false);
      }
      if (unidadMenuRef.current && !unidadMenuRef.current.contains(e.target)) {
        setDropdownUnidadAbierto(false);
      }
      if (provMenuRef.current && !provMenuRef.current.contains(e.target)) {
        setDropdownProvAbierto(false);
      }
    }
    document.addEventListener('pointerdown', clickAfuera);
    return () => document.removeEventListener('pointerdown', clickAfuera);
  }, []);

  // Búsqueda inteligente de código de barras
  const ejecutarBusqueda = async (codigoABuscar, listaCats = null) => {
    const code = (codigoABuscar || codigoBarras).trim();
    if (!code) {
      setError('Ingresa un código de barras para buscar.');
      return;
    }

    const catsActuales = listaCats || categoriasLocales;

    setBuscando(true);
    setError('');
    setNotificacion(null);
    setCodigoYaRegistrado(false);
    setProductoDuplicado(null);

    try {
      const res = await catalogoExternoService.consultarCodigo(code);

      if (res.ya_registrado) {
        setCodigoYaRegistrado(true);
        setProductoDuplicado(res.data);
        setError(`El código de barras ya pertenece a "${res.data.nombre}" en tu inventario.`);
      } else if (res.encontrado && res.data) {
        setNotificacion('✓ Producto encontrado en catálogo. Se completaron datos sugeridos.');
        if (res.data.nombre) setNombre(res.data.nombre);
        if (res.data.presentacion) setPresentacionNombre(res.data.presentacion);
        if (res.data.imagen_url) setImagenUrl(res.data.imagen_url);

        const catInferida = inferirCategoriaBodega(
          res.data.nombre,
          res.data.categoria_sugerida,
          catsActuales
        );
        if (catInferida) {
          setCategoriaId(String(catInferida.id));
        }
      } else {
        setNotificacion('Código no encontrado en catálogo externo. Puedes ingresar el nombre y precio manualmente.');
      }
    } catch (err) {
      setError(err.message || 'No se pudo consultar el catálogo externo. Puedes ingresar los datos manualmente.');
    } finally {
      setBuscando(false);
    }
  };

  // Manejar lectura del escáner de cámara
  const handleCodigoEscaneado = (code) => {
    if (!code) return;
    setCodigoBarras(code);
    ejecutarBusqueda(code);
  };

  // Manejar subida de imagen local (FileReader a base64 / PNG o JPG máx 2 MB)
  const handleSeleccionarArchivo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setError('La imagen supera el límite permitido de 2 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setImagenUrl(reader.result);
      setError('');
    };
    reader.readAsDataURL(file);
  };

  // Filtrado de categorías para el buscador del dropdown
  const categoriasFiltradas = useMemo(() => {
    if (!busquedaCat.trim()) return categoriasLocales;
    const q = busquedaCat.toLowerCase();
    return categoriasLocales.filter((c) => c.nombre.toLowerCase().includes(q));
  }, [categoriasLocales, busquedaCat]);

  const categoriaSeleccionada = useMemo(() => {
    return categoriasLocales.find((c) => String(c.id) === String(categoriaId));
  }, [categoriasLocales, categoriaId]);

  const unidadSeleccionada = useMemo(() => {
    return UNIDADES_MEDIDA.find((u) => u.id === unidadMedida) || UNIDADES_MEDIDA[0];
  }, [unidadMedida]);

  const proveedorSeleccionado = useMemo(() => {
    return proveedores.find((p) => String(p.id) === String(proveedorId));
  }, [proveedores, proveedorId]);

  // Manejo de creación de categoría desde el sub-modal
  const handleCategoriaCreada = async (nuevaCat) => {
    const actualizadas = await cargarDatosReferenciales();
    if (nuevaCat?.id) {
      setCategoriaId(String(nuevaCat.id));
    }
  };

  // Guardar producto
  const handleGuardar = async (e) => {
    e.preventDefault();
    setError('');

    if (codigoYaRegistrado) {
      setError('No puedes registrar un producto con un código de barras duplicado.');
      return;
    }

    if (!nombre.trim()) {
      setError('El nombre del producto es obligatorio.');
      nombreInputRef.current?.focus();
      return;
    }

    if (!categoriaId) {
      setError('Por favor selecciona una categoría.');
      return;
    }

    const precioNum = Number(precioVenta);
    if (!precioVenta || isNaN(precioNum) || precioNum < 0) {
      setError('Indica un precio de venta válido.');
      precioInputRef.current?.focus();
      return;
    }

    const stockIniNum = Number(stockInicial);
    if (isNaN(stockIniNum) || stockIniNum < 0) {
      setError('El stock inicial no puede ser negativo.');
      return;
    }

    const stockMinNum = Number(stockMinimo) || 0;
    const costoNum = costoUnitario ? Number(costoUnitario) : null;

    setGuardando(true);
    try {
      const payload = {
        categoria_id: Number(categoriaId),
        nombre: nombre.trim(),
        descripcion: null,
        unidad_base: unidadMedida,
        stock_minimo: stockMinNum,
        imagen_url: imagenUrl.trim() || null,
        presentacion: {
          nombre: presentacionNombre.trim() || 'Unidad',
          codigo_barras: codigoBarras.trim() || null,
          factor_conversion: 1,
          precio_venta: precioNum,
          costo_unitario: costoNum,
          imagen_url: imagenUrl.trim() || null,
        },
        stock_inicial: stockIniNum,
        costo_unitario: costoNum,
        proveedor_id: proveedorId ? Number(proveedorId) : null,
      };

      const respuesta = await productosService.crearCompleto(payload);

      if (onSuccess) {
        onSuccess(respuesta);
      }
      onClose();
    } catch (err) {
      console.error('Error al guardar producto:', err);
      setError(err.message || 'Error al guardar el producto en la base de datos.');
    } finally {
      setGuardando(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 md:p-6 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative flex flex-col w-full max-w-[800px] max-h-[92vh] rounded-3xl border border-slate-200 bg-white text-slate-800 shadow-2xl transition dark:border-[#272948] dark:bg-[#181a33] dark:text-white overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. ENCABEZADO EXACTO SEGÚN DISEÑO */}
        <div className="shrink-0 flex items-start justify-between border-b border-slate-100 px-4 sm:px-7 pt-5 sm:pt-6 pb-3 sm:pb-4 dark:border-[#272948] bg-white dark:bg-[#181a33]">
          <div>
            {/* LÍNEA DECORATIVA MORADA SUPERIOR Y TEXTO NUEVO REGISTRO */}
            <div className="flex flex-col mb-1.5">
              <span className="h-0.5 w-10 rounded-full bg-indigo-600 dark:bg-indigo-400 mb-1.5" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                NUEVO REGISTRO
              </span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Agregar producto
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Completa los datos para habilitarlo en ventas.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#202240] dark:hover:text-white transition"
            title="Cerrar ventana (Esc)"
          >
            <X size={20} />
          </button>
        </div>

        {/* 2. CUERPO DEL MODAL CON SCROLL */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-7 py-4 sm:py-6 space-y-5">
          {/* MENSAJES DE ALERTA O NOTIFICACIÓN */}
          {error && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertTriangle size={16} className="shrink-0 text-rose-600 dark:text-rose-400" />
              <span className="flex-1 font-semibold">{error}</span>
            </div>
          )}

          {notificacion && (
            <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span className="font-medium">{notificacion}</span>
              </div>
              <button
                type="button"
                onClick={() => setNotificacion(null)}
                className="text-emerald-700 hover:text-emerald-900 dark:text-emerald-300"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* FORMULARIO PRINCIPAL EN GRID 2 COLUMNAS */}
          <form id="form-agregar-producto" onSubmit={handleGuardar} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-stretch">
              {/* COLUMNA IZQUIERDA: ENLACE DE IMAGEN EN LÍNEA Y PREVISUALIZACIÓN */}
              <div className="sm:col-span-4 flex flex-col justify-between space-y-3">
                {/* Inputs de archivo ocultos para galería y cámara */}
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

                {/* Recuadro de previsualización */}
                <div className="relative flex flex-col items-center justify-center rounded-2xl border border-slate-200 dark:border-indigo-800/60 bg-slate-50/60 dark:bg-indigo-950/20 p-4 text-center min-h-[175px] flex-1 overflow-hidden transition">
                  {imagenUrl ? (
                    <div className="relative h-full w-full flex flex-col items-center justify-center">
                      <img
                        src={imagenUrl}
                        alt="Vista previa"
                        className="max-h-36 w-full object-contain rounded-xl"
                        onError={() => setError('No se pudo cargar la imagen desde el enlace web proporcionado.')}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setImagenUrl('');
                          setError('');
                        }}
                        className="absolute -top-1 -right-1 rounded-full bg-slate-900/80 p-1.5 text-white hover:bg-rose-600 shadow-md transition"
                        title="Quitar imagen"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-4 text-slate-400 dark:text-slate-500">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-indigo-600 shadow-xs border border-indigo-100 dark:bg-[#1f2142] dark:text-indigo-400 dark:border-indigo-900/40 mb-2">
                        <ImageIcon size={24} strokeWidth={1.8} />
                      </div>
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Vista previa de fotografía
                      </span>
                      <span className="mt-0.5 text-[10px] text-slate-400 text-center max-w-[150px]">
                        Sube una foto o pega un enlace
                      </span>
                    </div>
                  )}
                </div>

                {/* Botones de acción rápida: Galería y Foto con cámara */}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => inputGaleriaRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-indigo-900/50 bg-white dark:bg-[#1a1c38] px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#25284f] transition shadow-2xs active:scale-95"
                    title="Cargar foto del envase desde la galería del celular o PC"
                  >
                    <Upload size={13} />
                    <span>Galería</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => inputCamaraRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-indigo-900/50 bg-white dark:bg-[#1a1c38] px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#25284f] transition shadow-2xs active:scale-95"
                    title="Tomar fotografía con la cámara del celular"
                  >
                    <Camera size={13} />
                    <span>Tomar foto</span>
                  </button>
                </div>

                {/* Campo de entrada para el enlace de imagen en línea */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    O enlace de imagen en línea (URL)
                  </label>
                  <div className="relative flex items-center">
                    <div className="pointer-events-none absolute left-3 flex items-center text-slate-400">
                      <Link2 size={14} />
                    </div>
                    <input
                      type="url"
                      value={imagenUrl}
                      onChange={(e) => {
                        setImagenUrl(e.target.value);
                        setError('');
                      }}
                      placeholder="https://ejemplo.com/producto.jpg"
                      className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-7 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-[#2e3158] dark:bg-[#141529] dark:text-white dark:focus:ring-indigo-950/60 transition shadow-2xs font-mono"
                    />
                    {imagenUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setImagenUrl('');
                          setError('');
                        }}
                        className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
                        title="Limpiar enlace"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                  <span className="mt-1 block text-[10px] text-slate-400 dark:text-slate-500">
                    Pega el enlace web (HTTPS) de la fotografía
                  </span>
                </div>
              </div>

              {/* COLUMNA DERECHA: CAMPOS DE ENTRADA ORGANIZADOS */}
              <div className="sm:col-span-8 space-y-4">
                {/* 1. NOMBRE DEL PRODUCTO (ANCHO COMPLETO) */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Nombre del producto
                  </label>
                  <input
                    ref={nombreInputRef}
                    type="text"
                    required
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej. Leche evaporada Gloria"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-[#2e3158] dark:bg-[#141529] dark:text-white dark:focus:ring-indigo-950/60 transition shadow-2xs"
                  />
                </div>

                {/* 2. CÓDIGO DE BARRAS & CATEGORÍA */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Código de barras con botón de búsqueda por API */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Código de barras
                      </label>
                      <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium">
                        API catálogo externo
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="relative flex-1 flex items-center">
                        <div className="pointer-events-none absolute left-3 flex items-center text-slate-400">
                          <ScanBarcode size={17} />
                        </div>
                        <input
                          ref={codigoInputRef}
                          type="text"
                          value={codigoBarras}
                          onChange={(e) => {
                            setCodigoBarras(e.target.value);
                            setCodigoYaRegistrado(false);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              ejecutarBusqueda(codigoBarras);
                            }
                          }}
                          placeholder="Escanear o ingresar código"
                          className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-20 text-xs sm:text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-[#2e3158] dark:bg-[#141529] dark:text-white dark:focus:ring-indigo-950/60 transition shadow-2xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => ejecutarBusqueda(codigoBarras)}
                          disabled={buscando || !codigoBarras.trim()}
                          className="absolute right-1.5 flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 active:scale-95 disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-400 disabled:cursor-not-allowed text-white px-2 py-1 text-xs font-semibold shadow-xs transition"
                          title="Buscar producto por código de barras en API externa"
                        >
                          {buscando ? (
                            <>
                              <Loader2 size={13} className="animate-spin" />
                              <span className="text-[11px] hidden sm:inline">Buscando</span>
                            </>
                          ) : (
                            <>
                              <Search size={13} />
                              <span className="text-[11px] hidden sm:inline">Buscar</span>
                            </>
                          )}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setEscanerModalAbierto(true)}
                        className="flex shrink-0 items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 px-3 py-2 text-xs font-semibold text-indigo-700 dark:border-indigo-800/80 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/50 shadow-2xs transition active:scale-95"
                        title="Escanear con cámara del celular"
                      >
                        <Camera size={15} />
                        <span className="hidden sm:inline">Cámara</span>
                      </button>
                    </div>
                  </div>

                  {/* Selector de Categoría */}
                  <div className="relative" ref={catMenuRef}>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Categoría
                    </label>
                    <button
                      type="button"
                      onClick={() => setDropdownCatAbierto((prev) => !prev)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm outline-none transition shadow-2xs ${
                        dropdownCatAbierto
                          ? 'border-indigo-500 ring-2 ring-indigo-100 dark:ring-indigo-950/60'
                          : 'border-slate-200 dark:border-[#2e3158]'
                      } ${
                        categoriaSeleccionada
                          ? 'bg-white text-slate-900 dark:bg-[#141529] dark:text-white font-medium'
                          : 'bg-white text-slate-400 dark:bg-[#141529] dark:text-slate-500'
                      }`}
                    >
                      <span className="truncate">
                        {categoriaSeleccionada ? categoriaSeleccionada.nombre : 'Seleccionar categoría'}
                      </span>
                      <ChevronDown
                        size={16}
                        className={`shrink-0 text-slate-400 transition-transform duration-200 ${
                          dropdownCatAbierto ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {/* Popover con buscador de categorías y botón + Nueva categoría */}
                    {dropdownCatAbierto && (
                      <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-60 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#2e3158] dark:bg-[#181a33]">
                        <div className="border-b border-slate-100 p-2 dark:border-[#272948]">
                          <input
                            type="text"
                            value={busquedaCat}
                            onChange={(e) => setBusquedaCat(e.target.value)}
                            placeholder="Buscar categoría..."
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-[#2e3158] dark:bg-[#141529] dark:text-white"
                            autoFocus
                          />
                        </div>

                        <div className="max-h-36 overflow-y-auto p-1 space-y-0.5">
                          {categoriasFiltradas.length > 0 ? (
                            categoriasFiltradas.map((cat) => {
                              const esSel = String(cat.id) === String(categoriaId);
                              return (
                                <button
                                  key={cat.id}
                                  type="button"
                                  onClick={() => {
                                    setCategoriaId(String(cat.id));
                                    setDropdownCatAbierto(false);
                                  }}
                                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
                                    esSel
                                      ? 'bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                                      : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/[0.04]'
                                  }`}
                                >
                                  <span>{cat.nombre}</span>
                                  {esSel && <Check size={13} className="text-indigo-600 dark:text-indigo-400" />}
                                </button>
                              );
                            })
                          ) : (
                            <div className="p-2.5 text-center text-xs text-slate-400">
                              Sin coincidencias
                            </div>
                          )}
                        </div>

                        {isAdmin && (
                          <div className="border-t border-slate-100 p-2 dark:border-[#272948]">
                            <button
                              type="button"
                              onClick={() => {
                                setDropdownCatAbierto(false);
                                setModalCatAbierto(true);
                              }}
                              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-50 py-1.5 text-xs font-bold text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 transition"
                            >
                              <Plus size={13} strokeWidth={2.5} />
                              <span>+ Nueva categoría</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. PRECIO DE VENTA & COSTO UNITARIO */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Precio de venta
                    </label>
                    <div className="relative flex items-center">
                      <span className="pointer-events-none absolute left-3.5 text-xs font-semibold text-slate-400">
                        S/
                      </span>
                      <input
                        ref={precioInputRef}
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={precioVenta}
                        onChange={(e) => setPrecioVenta(e.target.value)}
                        placeholder="0.00"
                        className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-8 pr-3.5 text-xs sm:text-sm font-medium text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-[#2e3158] dark:bg-[#141529] dark:text-white dark:focus:ring-indigo-950/60 transition shadow-2xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Costo unitario
                    </label>
                    <div className="relative flex items-center">
                      <span className="pointer-events-none absolute left-3.5 text-xs font-semibold text-slate-400">
                        S/
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={costoUnitario}
                        onChange={(e) => setCostoUnitario(e.target.value)}
                        placeholder="0.00"
                        className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-8 pr-3.5 text-xs sm:text-sm font-medium text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-[#2e3158] dark:bg-[#141529] dark:text-white dark:focus:ring-indigo-950/60 transition shadow-2xs"
                      />
                    </div>
                  </div>
                </div>

                {/* 4. STOCK INICIAL & STOCK MÍNIMO */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Stock inicial
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={stockInicial}
                      onChange={(e) => setStockInicial(e.target.value)}
                      placeholder="0"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-[#2e3158] dark:bg-[#141529] dark:text-white dark:focus:ring-indigo-950/60 transition shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Stock mínimo
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={stockMinimo}
                      onChange={(e) => setStockMinimo(e.target.value)}
                      placeholder="Ej. 8"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-[#2e3158] dark:bg-[#141529] dark:text-white dark:focus:ring-indigo-950/60 transition shadow-2xs"
                    />
                  </div>
                </div>

                {/* 5. UNIDAD DE MEDIDA & PROVEEDOR */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Selector de Unidad de Medida */}
                  <div className="relative" ref={unidadMenuRef}>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Unidad de medida
                    </label>
                    <button
                      type="button"
                      onClick={() => setDropdownUnidadAbierto((prev) => !prev)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm outline-none transition shadow-2xs ${
                        dropdownUnidadAbierto
                          ? 'border-indigo-500 ring-2 ring-indigo-100 dark:ring-indigo-950/60'
                          : 'border-slate-200 dark:border-[#2e3158]'
                      } bg-white text-slate-900 dark:bg-[#141529] dark:text-white font-medium`}
                    >
                      <span className="truncate">{unidadSeleccionada.etiqueta}</span>
                      <ChevronDown
                        size={16}
                        className={`shrink-0 text-slate-400 transition-transform duration-200 ${
                          dropdownUnidadAbierto ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {dropdownUnidadAbierto && (
                      <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1 shadow-2xl dark:border-[#2e3158] dark:bg-[#181a33]">
                        {UNIDADES_MEDIDA.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => {
                              setUnidadMedida(u.id);
                              setDropdownUnidadAbierto(false);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
                              unidadMedida === u.id
                                ? 'bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                                : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/[0.04]'
                            }`}
                          >
                            <span>{u.etiqueta}</span>
                            {unidadMedida === u.id && <Check size={13} className="text-indigo-600 dark:text-indigo-400" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Selector de Proveedor */}
                  <div className="relative" ref={provMenuRef}>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Proveedor
                    </label>
                    <button
                      type="button"
                      onClick={() => setDropdownProvAbierto((prev) => !prev)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm outline-none transition shadow-2xs ${
                        dropdownProvAbierto
                          ? 'border-indigo-500 ring-2 ring-indigo-100 dark:ring-indigo-950/60'
                          : 'border-slate-200 dark:border-[#2e3158]'
                      } bg-white dark:bg-[#141529] font-medium ${
                        proveedorSeleccionado
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span className="truncate">
                        {proveedorSeleccionado ? proveedorSeleccionado.nombre : 'Sin proveedor'}
                      </span>
                      <ChevronDown
                        size={16}
                        className={`shrink-0 text-slate-400 transition-transform duration-200 ${
                          dropdownProvAbierto ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {dropdownProvAbierto && (
                      <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-48 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1 shadow-2xl dark:border-[#2e3158] dark:bg-[#181a33]">
                        <button
                          type="button"
                          onClick={() => {
                            setProveedorId('');
                            setDropdownProvAbierto(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
                            !proveedorId
                              ? 'bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                              : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/[0.04]'
                          }`}
                        >
                          <span>Sin proveedor</span>
                          {!proveedorId && <Check size={13} className="text-indigo-600 dark:text-indigo-400" />}
                        </button>

                        {proveedores.map((p) => {
                          const esSel = String(p.id) === String(proveedorId);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                setProveedorId(String(p.id));
                                setDropdownProvAbierto(false);
                              }}
                              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
                                esSel
                                  ? 'bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                                  : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/[0.04]'
                              }`}
                            >
                              <span className="truncate">{p.nombre}</span>
                              {esSel && <Check size={13} className="text-indigo-600 dark:text-indigo-400" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 6. BANNER DE AVISO EXACTO SEGÚN DISEÑO */}
            <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle size={16} className="shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                El producto se guardará como <strong>activo</strong> y estará disponible inmediatamente en el punto de venta.
              </span>
            </div>
          </form>
        </div>

        {/* 3. FOOTER CON BOTONES EXACTOS */}
        <div className="shrink-0 flex flex-col gap-2.5 border-t border-slate-100 px-4 sm:px-7 py-3 sm:py-4 dark:border-[#272948] bg-white dark:bg-[#181a33]">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertTriangle size={15} className="shrink-0 text-rose-600 dark:text-rose-400" />
              <span className="font-semibold">{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={guardando}
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#2e3158] dark:bg-[#141529] dark:text-slate-300 dark:hover:bg-[#1c1e38] transition disabled:opacity-50"
            >
              Cancelar
            </button>

            <button
              type="submit"
              form="form-agregar-producto"
              disabled={guardando || codigoYaRegistrado}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md hover:bg-indigo-700 active:scale-95 transition disabled:opacity-50"
            >
              {guardando ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <Package size={15} />
                  <span>Guardar producto</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* SUB-MODAL PARA REGISTRAR NUEVA CATEGORÍA */}
      {modalCatAbierto && (
        <CrearCategoriaModal
          isOpen={modalCatAbierto}
          onClose={() => setModalCatAbierto(false)}
          onSuccess={handleCategoriaCreada}
          nombreInicial={busquedaCat || ''}
        />
      )}

      {/* MODAL DE ESCÁNER DE CÓDIGOS DE BARRAS */}
      <BarcodeScannerModal
        isOpen={escanerModalAbierto}
        onClose={() => setEscanerModalAbierto(false)}
        onScan={handleCodigoEscaneado}
        titulo="Escanear código para nuevo producto"
      />
    </div>
  );
}
