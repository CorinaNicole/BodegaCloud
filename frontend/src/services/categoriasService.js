import { apiRequest } from './api';

export const categoriasService = {
  async listar() {
    const res = await apiRequest('/categorias');
    return res?.data || [];
  },

  async crear(nombre, descripcion = null) {
    const res = await apiRequest('/categorias', {
      method: 'POST',
      body: {
        nombre: nombre.trim(),
        descripcion: descripcion?.trim() || null,
      },
    });
    return res?.data;
  },

  async actualizar(id, { nombre, descripcion = null, activo = true }) {
    const res = await apiRequest(`/categorias/${id}`, {
      method: 'PUT',
      body: {
        nombre: nombre.trim(),
        descripcion: descripcion !== null && descripcion !== undefined ? descripcion.trim() : null,
        activo: Boolean(activo),
      },
    });
    return res?.data;
  },
};
