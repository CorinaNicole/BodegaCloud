import { apiRequest } from './api';

export const comprasService = {
  async listar() {
    const res = await apiRequest('/compras');
    return res?.data || [];
  },

  async obtenerPorId(id) {
    const res = await apiRequest(`/compras/${id}`);
    return res?.data;
  },

  async registrar(datos) {
    const res = await apiRequest('/compras', {
      method: 'POST',
      body: datos,
    });
    return res?.data;
  },

  async anular(id) {
    const res = await apiRequest(`/compras/${id}/anular`, {
      method: 'PATCH',
    });
    return res?.data;
  },
};
