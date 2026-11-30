import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PAGE_SIZE_OPTIONS } from '../../hooks/usePagination';

/**
 * Genera el arreglo de números de página con puntos suspensivos cuando hay muchas páginas.
 */
function generarNumerosPagina(actual, total) {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  if (actual <= 3) {
    return [1, 2, 3, 4, '...', total];
  }

  if (actual >= total - 2) {
    return [1, '...', total - 3, total - 2, total - 1, total];
  }

  return [1, '...', actual - 1, actual, actual + 1, '...', total];
}

/**
 * Componente unificado de paginación para tablas de BodegaCloud.
 *
 * @param {number} page - Página actual (1-based).
 * @param {number} totalPages - Total de páginas disponibles.
 * @param {number} totalItems - Cantidad total de registros filtrados.
 * @param {number} pageSize - Filas por página actuales (5, 10, 15, 20).
 * @param {Array<number>} pageSizeOptions - Opciones disponibles (predeterminado: [5, 10, 15, 20]).
 * @param {function} onPageChange - Callback al cambiar de página.
 * @param {function} onPageSizeChange - Callback al cambiar el tamaño de filas por página.
 * @param {string} itemName - Nombre descriptivo de los elementos (ej. "registros", "productos", "ventas").
 * @param {number} startIndex - Índice inicial (1-based).
 * @param {number} endIndex - Índice final (1-based).
 * @param {boolean} disabled - Si los controles están deshabilitados.
 */
export default function TablePagination({
  page = 1,
  totalPages = 1,
  totalItems = 0,
  pageSize = 10,
  pageSizeOptions = PAGE_SIZE_OPTIONS,
  onPageChange,
  onPageSizeChange,
  itemName = 'registros',
  startIndex = 0,
  endIndex = 0,
  disabled = false,
}) {
  const paginas = generarNumerosPagina(page, totalPages);

  return (
    <div className="flex flex-col gap-3 border-t border-slate-200 dark:border-[#272948] bg-slate-50/70 dark:bg-white/[0.015] px-4 py-3 sm:flex-row sm:items-center sm:justify-between text-xs text-slate-500 dark:text-slate-400">
      {/* Lado izquierdo: Resumen de registros */}
      <div className="text-center sm:text-left font-medium">
        {totalItems === 0 ? (
          <span>Mostrando 0 de 0 {itemName}</span>
        ) : (
          <span>
            Mostrando <strong className="text-slate-700 dark:text-slate-200">{startIndex}–{endIndex}</strong> de{' '}
            <strong className="text-slate-700 dark:text-slate-200">{totalItems}</strong> {itemName}
          </span>
        )}
      </div>

      {/* Lado derecho: Selector de filas y controles de navegación */}
      <div className="flex flex-wrap items-center justify-center sm:justify-end gap-3 sm:gap-4">
        {/* Selector de filas por página */}
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
            Filas por página:
          </span>
          <select
            value={pageSize}
            disabled={disabled}
            onChange={(e) => onPageSizeChange?.(Number(e.target.value))}
            className="rounded-lg border border-slate-200 dark:border-[#272948] bg-white dark:bg-[#141529] px-2 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-2xs outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 transition cursor-pointer disabled:opacity-50"
            aria-label="Filas por página"
          >
            {pageSizeOptions.map((opt) => (
              <option
                key={opt}
                value={opt}
                className="bg-white dark:bg-[#181a33] text-slate-800 dark:text-slate-100"
              >
                {opt}
              </option>
            ))}
          </select>
        </div>

        {/* Botones de navegación de página */}
        <div className="flex items-center gap-1">
          {/* Botón Anterior */}
          <button
            type="button"
            disabled={disabled || page <= 1}
            onClick={() => onPageChange?.(page - 1)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-[#272948] bg-white dark:bg-[#181a33] text-slate-600 dark:text-slate-300 transition hover:bg-slate-50 dark:hover:bg-white/[0.04] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            aria-label="Página anterior"
          >
            <ChevronLeft size={15} />
          </button>

          {/* Indicador compacto en móviles */}
          <span className="sm:hidden px-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            {page} / {totalPages || 1}
          </span>

          {/* Botones numéricos de página en pantallas sm en adelante */}
          <div className="hidden sm:flex items-center gap-1">
            {paginas.map((p, idx) => {
              if (p === '...') {
                return (
                  <span
                    key={`dots-${idx}`}
                    className="px-1 text-xs text-slate-400 dark:text-slate-500 select-none"
                  >
                    ...
                  </span>
                );
              }

              const esActiva = p === page;
              return (
                <button
                  key={p}
                  type="button"
                  disabled={disabled}
                  onClick={() => onPageChange?.(p)}
                  className={`flex h-8 min-w-[32px] items-center justify-center rounded-lg px-2 text-xs font-semibold transition cursor-pointer ${
                    esActiva
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'border border-slate-200 dark:border-[#272948] bg-white dark:bg-[#181a33] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                  }`}
                  aria-current={esActiva ? 'page' : undefined}
                  aria-label={`Página ${p}`}
                >
                  {p}
                </button>
              );
            })}
          </div>

          {/* Botón Siguiente */}
          <button
            type="button"
            disabled={disabled || page >= totalPages}
            onClick={() => onPageChange?.(page + 1)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-[#272948] bg-white dark:bg-[#181a33] text-slate-600 dark:text-slate-300 transition hover:bg-slate-50 dark:hover:bg-white/[0.04] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            aria-label="Página siguiente"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
