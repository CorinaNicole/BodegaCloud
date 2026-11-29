import { apiRequest } from './api';

export const presentacionesService = {
  async listar() {
    const res = await apiRequest('/presentaciones');
    return res?.data || [];
  },

  async obtenerPorId(id) {
    const res = await apiRequest(`/presentaciones/${id}`);
    return res?.data;
  },

  async crear(datos) {
    const res = await apiRequest('/presentaciones', {
      method: 'POST',
      body: datos,
    });
    return res?.data;
  },

  async actualizar(id, datos) {
    const res = await apiRequest(`/presentaciones/${id}`, {
      method: 'PUT',
      body: datos,
    });
    return res?.data;
  },

  async desactivar(id) {
    const res = await apiRequest(`/presentaciones/${id}/desactivar`, {
      method: 'PATCH',
    });
    return res?.data;
  },
};
