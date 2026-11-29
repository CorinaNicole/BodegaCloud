import { useState, useMemo, useEffect } from 'react';

export const PAGE_SIZE_OPTIONS = [5, 10, 15, 20];
export const DEFAULT_PAGE_SIZE = 10;

/**
 * Hook para manejar la paginación con selector de filas (5, 10, 15, 20),
 * persistencia en localStorage opcional y reseteo automático de página.
 *
 * @param {Array} items - Arreglo completo de datos a paginar (tras búsqueda, filtros y orden).
 * @param {string|null} storageKey - Clave única para recordar el tamaño de página elegido por el usuario.
 * @param {number} initialPageSize - Filas iniciales por página (predeterminado: 10).
 */
export function usePagination({
  items = [],
  storageKey = null,
  initialPageSize = DEFAULT_PAGE_SIZE,
} = {}) {
  // Cargar tamaño de página persistido en localStorage si existe
  const [pageSize, setPageSizeState] = useState(() => {
    if (storageKey && typeof window !== 'undefined') {
      try {
        const guardado = localStorage.getItem(`bodegacloud_pagesize_${storageKey}`);
        const parsed = parseInt(guardado, 10);
        if (PAGE_SIZE_OPTIONS.includes(parsed)) {
          return parsed;
        }
      } catch {
        // Manejar modo incógnito o storage deshabilitado
      }
    }
    return PAGE_SIZE_OPTIONS.includes(initialPageSize) ? initialPageSize : DEFAULT_PAGE_SIZE;
  });

  const [page, setPage] = useState(1);

  const totalItems = Array.isArray(items) ? items.length : 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  // Si la página actual supera el nuevo total de páginas (ej. tras filtrar o reducir registros), reajustar
  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  // Cambiar tamaño de página: persiste en localStorage y vuelve a la página 1
  const setPageSize = (newSize) => {
    const sizeNumber = Number(newSize);
    if (!PAGE_SIZE_OPTIONS.includes(sizeNumber)) return;
    setPageSizeState(sizeNumber);
    setPage(1);

    if (storageKey && typeof window !== 'undefined') {
      try {
        localStorage.setItem(`bodegacloud_pagesize_${storageKey}`, String(sizeNumber));
      } catch {
        // Ignorar
      }
    }
  };

  // Helper para resetear a la primera página cuando cambien filtros o búsquedas
  const resetPage = () => {
    setPage(1);
  };

  const startIndex = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(page * pageSize, totalItems);

  const paginatedItems = useMemo(() => {
    if (!Array.isArray(items) || items.length === 0) return [];
    const inicio = (page - 1) * pageSize;
    return items.slice(inicio, inicio + pageSize);
  }, [items, page, pageSize]);

  return {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems,
    startIndex,
    endIndex,
    resetPage,
    pageSizeOptions: PAGE_SIZE_OPTIONS,
  };
}
