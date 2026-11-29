import { apiRequest } from './api';

export const proveedoresService = {
  async listar() {
    const res = await apiRequest('/proveedores');
    return res?.data || [];
  },

  async obtenerPorId(id) {
    const res = await apiRequest(`/proveedores/${id}`);
    return res?.data;
  },

  async crear(datos) {
    const res = await apiRequest('/proveedores', {
      method: 'POST',
      body: datos,
    });
    return res?.data;
  },

  async actualizar(id, datos) {
    const res = await apiRequest(`/proveedores/${id}`, {
      method: 'PUT',
      body: datos,
    });
    return res?.data;
  },

  async desactivar(id) {
    const res = await apiRequest(`/proveedores/${id}/desactivar`, {
      method: 'PATCH',
    });
    return res?.data;
  },

  async activar(id) {
    const res = await apiRequest(`/proveedores/${id}/activar`, {
      method: 'PATCH',
    });
    return res?.data;
  },
};
