import { useState, useEffect, useRef, useMemo } from 'react';
import {
  FolderPlus,
  X,
  Loader2,
  AlertCircle,
  Wheat,
  Droplets,
  Package,
  Milk,
  BottleWine,
  Cookie,
  Candy,
  Sparkles,
  Fish,
  UtensilsCrossed,
  Dog,
  Coffee,
  HeartPulse,
  Folder,
} from 'lucide-react';
import { categoriasService } from '../../../services/categoriasService';

/**
 * Retorna el ícono y paleta para la previsualización dinámica
 */
function getIconoPrevia(nombre) {
  const c = String(nombre || '').toLowerCase().trim();
  if (c.includes('fideo') || c.includes('pasta')) {
    return { icono: UtensilsCrossed, bg: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300', etiqueta: 'Fideos y pastas' };
  }
  if (c.includes('aceite') || c.includes('condimento') || c.includes('vinagre') || c.includes('aderezo')) {
    return { icono: Droplets, bg: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-950/60 dark:text-yellow-300', etiqueta: 'Aceites y condimentos' };
  }
  if (c.includes('conserva') || c.includes('enlatado') || c.includes('atun') || c.includes('atún') || c.includes('pescado')) {
    return { icono: Fish, bg: 'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300', etiqueta: 'Conservas y enlatados' };
  }
  if (c.includes('bebida') || c.includes('gaseosa') || c.includes('agua') || c.includes('jugo') || c.includes('licor')) {
    return { icono: BottleWine, bg: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300', etiqueta: 'Bebidas' };
  }
  if (c.includes('lácteo') || c.includes('lacteo') || c.includes('leche') || c.includes('yogur') || c.includes('queso')) {
    return { icono: Milk, bg: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300', etiqueta: 'Lácteos' };
  }
  if (c.includes('galleta') || c.includes('snack') || c.includes('piqueo') || c.includes('papas')) {
    return { icono: Cookie, bg: 'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300', etiqueta: 'Galletas y snacks' };
  }
  if (c.includes('golosina') || c.includes('chocolate') || c.includes('dulce') || c.includes('caramelo')) {
    return { icono: Candy, bg: 'bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300', etiqueta: 'Golosinas y chocolates' };
  }
  if (c.includes('pan') || c.includes('panadería') || c.includes('panaderia') || c.includes('tostada')) {
    return { icono: Wheat, bg: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200', etiqueta: 'Panadería' };
  }
  if (c.includes('cereal') || c.includes('desayuno') || c.includes('avena') || c.includes('cafe') || c.includes('café')) {
    return { icono: Coffee, bg: 'bg-stone-100 text-stone-700 dark:bg-stone-900 dark:text-stone-300', etiqueta: 'Cereales y desayunos' };
  }
  if (c.includes('embutido') || c.includes('refrigerado') || c.includes('jamon') || c.includes('jamón') || c.includes('salchicha')) {
    return { icono: Package, bg: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300', etiqueta: 'Embutidos y refrigerados' };
  }
  if (c.includes('limpieza') || c.includes('detergente') || c.includes('lejia') || c.includes('lejía')) {
    return { icono: Sparkles, bg: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300', etiqueta: 'Limpieza del hogar' };
  }
  if (c.includes('higiene') || c.includes('personal') || c.includes('shampoo') || c.includes('jabon') || c.includes('jabón')) {
    return { icono: HeartPulse, bg: 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300', etiqueta: 'Higiene personal' };
  }
  if (c.includes('mascota') || c.includes('perro') || c.includes('gato') || c.includes('pet')) {
    return { icono: Dog, bg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300', etiqueta: 'Mascotas' };
  }
  if (c.includes('abarrote') || c.includes('arroz') || c.includes('azucar') || c.includes('azúcar') || c.includes('menestra')) {
    return { icono: Wheat, bg: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300', etiqueta: 'Abarrotes' };
  }

  return { icono: Folder, bg: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400', etiqueta: 'General' };
}

export default function CrearCategoriaModal({
  isOpen,
  onClose,
  onSuccess,
  onCategoriaCreada,
  nombreInicial = '',
  categoriasExistentes = [],
}) {
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const inputNombreRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setNombre(nombreInicial);
      setDescripcion('');
      setError('');
      setTimeout(() => {
        inputNombreRef.current?.focus();
        inputNombreRef.current?.select();
      }, 100);
    }
  }, [isOpen, nombreInicial]);

  const previaIcono = useMemo(() => getIconoPrevia(nombre), [nombre]);
  const IconoComponente = previaIcono.icono;

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nombreLimpio = nombre.trim();

    if (!nombreLimpio) {
      setError('El nombre de la categoría es obligatorio.');
      inputNombreRef.current?.focus();
      return;
    }

    // Validación preventiva de duplicados en frontend
    if (
      Array.isArray(categoriasExistentes) &&
      categoriasExistentes.some(
        (c) => c.nombre?.toLowerCase().trim() === nombreLimpio.toLowerCase()
      )
    ) {
      setError(`Ya existe una categoría registrada con el nombre "${nombreLimpio}".`);
      inputNombreRef.current?.focus();
      return;
    }

    setGuardando(true);
    setError('');

    try {
      const nuevaCategoria = await categoriasService.crear(nombreLimpio, descripcion.trim());
      if (onSuccess) onSuccess(nuevaCategoria);
      if (onCategoriaCreada) onCategoriaCreada(nuevaCategoria);
      onClose();
    } catch (err) {
      console.error('Error al registrar categoría:', err);
      // El formulario conserva los valores de nombre y descripción intactos
      setError(err.message || 'No se pudo crear la categoría. Intenta nuevamente.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-3xl border border-slate-200 dark:border-[#2e3158] bg-white dark:bg-[#181a33] p-4 sm:p-6 text-slate-800 dark:text-white shadow-2xl transition max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ENCABEZADO */}
        <div className="flex items-start justify-between border-b border-slate-100 dark:border-[#272948] pb-4">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
              <span className="inline-block h-1 w-4 rounded-full bg-indigo-600 dark:bg-indigo-400" />
              <span>NUEVA CATEGORÍA</span>
            </div>
            <h3 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Nueva categoría
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Organiza tus productos para un mejor control y búsqueda.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#202240] dark:hover:text-white transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* ALERTA DE ERROR */}
        {error && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
            <span className="flex-1 font-semibold leading-relaxed">{error}</span>
          </div>
        )}

        {/* FORMULARIO */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* CAMPO NOMBRE */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Nombre de la categoría *
            </label>
            <input
              ref={inputNombreRef}
              type="text"
              required
              maxLength={100}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Fideos y pastas, Lácteos, Abarrotes..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950/50 dark:border-[#2e3158] dark:bg-[#141529] dark:text-white shadow-2xs transition"
            />
          </div>

          {/* VISTA PREVIA DEL ÍCONO REPRESENTATIVO */}
          <div className="rounded-2xl border border-slate-100 dark:border-[#272948] bg-slate-50/70 dark:bg-[#141529]/60 p-3.5 flex items-center gap-3">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-2xs ${previaIcono.bg}`}>
              <IconoComponente size={22} strokeWidth={2} />
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Vista previa del ícono
              </span>
              <p className="truncate text-xs font-bold text-slate-800 dark:text-white">
                {nombre.trim() || 'Ícono según el tipo de categoría'}
              </p>
            </div>
          </div>

          {/* CAMPO DESCRIPCIÓN */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Descripción (opcional)
            </label>
            <textarea
              rows={2}
              maxLength={150}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Detalle o familia de artículos que agrupa esta categoría..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950/50 dark:border-[#2e3158] dark:bg-[#141529] dark:text-white shadow-2xs transition resize-none"
            />
          </div>

          {/* BOTONES DE ACCIÓN */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-[#272948]">
            <button
              type="button"
              disabled={guardando}
              onClick={onClose}
              className="rounded-xl border border-slate-200 dark:border-[#2e3158] bg-white dark:bg-[#141529] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#202240] transition disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white shadow-md hover:bg-indigo-700 disabled:opacity-50 transition active:scale-95"
            >
              {guardando ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <FolderPlus size={14} />
                  <span>Guardar categoría</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
