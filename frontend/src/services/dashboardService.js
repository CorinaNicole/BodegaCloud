import { apiRequest } from './api';

export const dashboardService = {
  /**
   * Obtiene el resumen estadístico consolidado calculado directamente en PostgreSQL.
   * @param {Object} params - { periodo: 'HOY'|'AYER'|'7DIAS'|'MES'|'CUSTOM'|'TODO', fecha_inicio, fecha_fin }
   */
  async obtenerResumen(params = {}) {
    const searchParams = new URLSearchParams();
    if (params.periodo) searchParams.set('periodo', params.periodo);
    if (params.fecha_inicio) searchParams.set('fecha_inicio', params.fecha_inicio);
    if (params.fecha_fin) searchParams.set('fecha_fin', params.fecha_fin);

    const queryStr = searchParams.toString();
    const endpoint = `/dashboard/resumen${queryStr ? `?${queryStr}` : ''}`;
    const res = await apiRequest(endpoint);
    return res?.data;
  },
};
