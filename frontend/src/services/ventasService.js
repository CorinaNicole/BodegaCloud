import { apiRequest } from './api';

export const ventasService = {
  async listar() {
    const res = await apiRequest('/ventas');
    return res?.data || [];
  },

  async obtenerPorId(id) {
    const res = await apiRequest(`/ventas/${id}`);
    return res?.data;
  },

  async registrar(datos) {
    const res = await apiRequest('/ventas', {
      method: 'POST',
      body: datos,
    });
    return res?.data;
  },

  async anular(id, motivo = null) {
    const res = await apiRequest(`/ventas/${id}/anular`, {
      method: 'PATCH',
      body: { motivo: motivo?.trim() || null },
    });
    return res?.data;
  },
};
