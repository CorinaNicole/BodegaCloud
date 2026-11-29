import {
  X,
  Package,
  ArrowRight,
  Tags,
  Layers,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePagination } from '../../../hooks/usePagination';
import TablePagination from '../../../components/shared/TablePagination';

const soles = (valor) =>
  `S/ ${Number(valor || 0).toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function VerProductosCategoriaModal({
  isOpen,
  onClose,
  categoria,
  productos = [],
}) {
  const navigate = useNavigate();

  const paginationProductos = usePagination({
    items: productos,
    storageKey: 'modal_categoria_productos',
    initialPageSize: 5,
  });

  if (!isOpen || !categoria) return null;

  const handleIrACatalogo = () => {
    onClose();
    navigate(`/productos?categoria=${categoria.id}`);
  };

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative flex flex-col w-full max-w-xl max-h-[85vh] rounded-3xl border border-slate-200 dark:border-[#2e3158] bg-white dark:bg-[#181a33] text-slate-800 dark:text-white shadow-2xl transition overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ENCABEZADO */}
        <div className="shrink-0 flex items-start justify-between border-b border-slate-100 dark:border-[#272948] p-5 sm:p-6 bg-white dark:bg-[#181a33]">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
              <span className="inline-block h-1 w-4 rounded-full bg-indigo-600 dark:bg-indigo-400" />
              <span>PRODUCTOS POR CATEGORÍA</span>
            </div>
            <div className="flex items-center gap-2.5">
              <h3 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                {categoria.nombre}
              </h3>
              <span className="inline-flex items-center rounded-lg bg-indigo-50 dark:bg-indigo-950/70 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                {productos.length} {productos.length === 1 ? 'producto' : 'productos'}
              </span>
            </div>
            {categoria.descripcion && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {categoria.descripcion}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#202240] dark:hover:text-white transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* LISTADO DE PRODUCTOS CON SCROLL */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-3">
          {productos.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-slate-400 dark:text-slate-500">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800/60 mb-3">
                <Package size={28} className="opacity-40" />
              </div>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Esta categoría no tiene productos registrados
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-xs">
                Puedes asociar nuevos artículos a «{categoria.nombre}» desde la sección de Inventario o Catálogo.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {paginationProductos.paginatedItems.map((prod) => (
                <div
                  key={prod.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 dark:border-[#272948] bg-slate-50/60 dark:bg-[#141529]/60 p-3.5 transition hover:border-indigo-200 dark:hover:border-indigo-900/50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white p-1 overflow-hidden shadow-2xs dark:border-[#272948] dark:bg-[#181a33]">
                      {prod.imagen_url ? (
                        <img
                          src={prod.imagen_url}
                          alt={prod.nombre}
                          className="h-full w-full object-contain"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <Package size={20} className="text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        {prod.nombre}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>Unidad: <strong className="font-mono">{prod.unidad_base || 'UND'}</strong></span>
                        <span>•</span>
                        <span>Stock: <strong className="font-semibold text-slate-700 dark:text-slate-300">{prod.stock_actual ?? 0}</strong></span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <span className="inline-flex items-center rounded-full bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                      {prod.activo !== false ? 'Activo' : 'Inactivo'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {productos.length > 0 && (
            <TablePagination
              page={paginationProductos.page}
              totalPages={paginationProductos.totalPages}
              totalItems={paginationProductos.totalItems}
              pageSize={paginationProductos.pageSize}
              onPageChange={paginationProductos.setPage}
              onPageSizeChange={paginationProductos.setPageSize}
              startIndex={paginationProductos.startIndex}
              endIndex={paginationProductos.endIndex}
              itemName="productos"
            />
          )}
        </div>

        {/* PIE CON ACCIÓN DIRECTA AL CATÁLOGO */}
        <div className="shrink-0 flex items-center justify-between border-t border-slate-100 dark:border-[#272948] px-5 py-4 bg-white dark:bg-[#181a33]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 dark:border-[#2e3158] bg-white dark:bg-[#141529] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#202240] transition"
          >
            Cerrar
          </button>

          <button
            type="button"
            onClick={handleIrACatalogo}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-md hover:bg-indigo-700 transition active:scale-95"
          >
            <span>Ver en Catálogo de Productos</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
