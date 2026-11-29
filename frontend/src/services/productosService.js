import { apiRequest } from './api';

export const productosService = {
  async listar() {
    const res = await apiRequest('/productos');
    return res?.data || [];
  },

  async obtenerPorId(id) {
    const res = await apiRequest(`/productos/${id}`);
    return res?.data;
  },

  async crear(datos) {
    const res = await apiRequest('/productos', {
      method: 'POST',
      body: datos,
    });
    return res?.data;
  },

  async crearCompleto(datos) {
    const res = await apiRequest('/productos/completo', {
      method: 'POST',
      body: datos,
    });
    return res?.data;
  },

  async actualizar(id, datos) {
    const res = await apiRequest(`/productos/${id}`, {
      method: 'PUT',
      body: datos,
    });
    return res?.data;
  },

  async desactivar(id) {
    const res = await apiRequest(`/productos/${id}/desactivar`, {
      method: 'PATCH',
    });
    return res?.data;
  },

  async eliminar(id, definitivo = false) {
    const url = definitivo ? `/productos/${id}?definitivo=true` : `/productos/${id}`;
    const res = await apiRequest(url, {
      method: 'DELETE',
    });
    return res?.data || res;
  },

  async purgarInactivos() {
    const res = await apiRequest('/productos/inactivos/purgar', {
      method: 'DELETE',
    });
    return res;
  },
};
