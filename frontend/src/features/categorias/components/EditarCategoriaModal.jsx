import { useState, useEffect } from 'react';
import {
  X,
  Pencil,
  AlertCircle,
  Layers,
  CheckCircle2,
  Loader2,
  Save,
} from 'lucide-react';
import { categoriasService } from '../../../services/categoriasService';

export default function EditarCategoriaModal({
  isOpen,
  onClose,
  onSuccess,
  categoria,
  cantidadProductos = 0,
  categoriasExistentes = [],
}) {
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [activo, setActivo] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (categoria) {
      setNombre(categoria.nombre || '');
      setDescripcion(categoria.descripcion || '');
      setActivo(categoria.activo !== false);
      setError('');
    }
  }, [categoria, isOpen]);

  if (!isOpen || !categoria) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const nombreLimpio = nombre.trim();
    if (!nombreLimpio || nombreLimpio.length < 2) {
      setError('El nombre de la categoría es obligatorio (mínimo 2 caracteres).');
      return;
    }

    // Comprobación de duplicados en el cliente
    const existeDuplicado = categoriasExistentes.some(
      (c) =>
        String(c.id) !== String(categoria.id) &&
        c.nombre?.trim().toLowerCase() === nombreLimpio.toLowerCase()
    );
    if (existeDuplicado) {
      setError('Ya existe otra categoría registrada con ese mismo nombre.');
      return;
    }

    // Validación de desactivación con productos asociados
    if (categoria.activo && !activo && cantidadProductos > 0) {
      setError(
        `No es posible desactivar esta categoría porque tiene ${cantidadProductos} producto(s) asociado(s). Reasigna los productos primero.`
      );
      return;
    }

    setGuardando(true);
    try {
      const actualizada = await categoriasService.actualizar(categoria.id, {
        nombre: nombreLimpio,
        descripcion: descripcion.trim() || null,
        activo,
      });

      if (onSuccess) {
        onSuccess(actualizada || { ...categoria, nombre: nombreLimpio, descripcion, activo });
      }
      onClose();
    } catch (err) {
      console.error('Error al actualizar categoría:', err);
      setError(err.message || 'No se pudo actualizar la categoría. Intente nuevamente.');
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
        className="relative w-full max-w-lg rounded-3xl border border-slate-200 dark:border-[#2e3158] bg-white dark:bg-[#181a33] p-4 sm:p-6 text-slate-800 dark:text-white shadow-2xl transition max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ENCABEZADO */}
        <div className="flex items-start justify-between border-b border-slate-100 dark:border-[#272948] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400">
              <Pencil size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Editar categoría
                </h3>
                <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                  ID: #{categoria.id}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Modifica el nombre, descripción y estado en PostgreSQL.
              </p>
            </div>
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
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
            <span className="font-medium leading-relaxed">{error}</span>
          </div>
        )}

        {/* FORMULARIO */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* NOMBRE DE LA CATEGORÍA */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              Nombre de la categoría <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Bebidas y Licores"
              className="w-full rounded-xl border border-slate-200 dark:border-[#2e3158] bg-white dark:bg-[#141529] px-3.5 py-2.5 text-xs text-slate-800 dark:text-white placeholder-slate-400 focus:border-indigo-600 focus:outline-hidden focus:ring-1 focus:ring-indigo-600 transition"
            />
          </div>

          {/* DESCRIPCIÓN */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              Descripción <span className="text-slate-400 font-normal">(Opcional)</span>
            </label>
            <textarea
              rows={3}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Detalle o alcance de los productos incluidos en esta categoría..."
              className="w-full rounded-xl border border-slate-200 dark:border-[#2e3158] bg-white dark:bg-[#141529] px-3.5 py-2.5 text-xs text-slate-800 dark:text-white placeholder-slate-400 focus:border-indigo-600 focus:outline-hidden focus:ring-1 focus:ring-indigo-600 transition resize-none"
            />
          </div>

          {/* INFORMACIÓN DE RELACIONES Y ESTADO */}
          <div className="rounded-2xl border border-slate-100 dark:border-[#272948] bg-slate-50/70 dark:bg-[#141529]/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers size={16} className="text-indigo-600 dark:text-indigo-400" />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Productos asociados
                </span>
              </div>
              <span className="rounded-lg bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-1 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                {cantidadProductos} artículo{cantidadProductos === 1 ? '' : 's'}
              </span>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-[#272948]">
              <div>
                <span className="block text-xs font-semibold text-slate-800 dark:text-white">
                  Estado de la categoría
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {activo ? 'Visible para clasificar productos' : 'Oculta en nuevos registros'}
                </span>
              </div>
              <label className="relative inline-flex cursor-pointer items-center">
                <input
                  type="checkbox"
                  checked={activo}
                  onChange={(e) => setActivo(e.target.checked)}
                  className="peer sr-only"
                />
                <div className="peer h-6 w-11 rounded-full bg-slate-200 peer-checked:bg-indigo-600 peer-focus:outline-hidden dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-slate-600"></div>
              </label>
            </div>
          </div>

          {/* BOTONES */}
          <div className="mt-6 flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-[#272948]">
            <button
              type="button"
              onClick={onClose}
              disabled={guardando}
              className="rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-5 py-2 text-xs font-semibold text-white shadow-sm transition disabled:opacity-50 active:scale-95"
            >
              {guardando ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Guardando...</span>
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
