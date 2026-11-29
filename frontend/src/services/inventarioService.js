import { apiRequest } from './api';

export const inventarioService = {
  async consultarStock() {
    const res = await apiRequest('/inventario/stock');
    return res?.data || [];
  },

  async listarMovimientos() {
    const res = await apiRequest('/inventario/movimientos');
    return res?.data || [];
  },

  async registrarMovimiento(datos) {
    const res = await apiRequest('/inventario/movimientos', {
      method: 'POST',
      body: datos,
    });
    return res?.data;
  },
};
