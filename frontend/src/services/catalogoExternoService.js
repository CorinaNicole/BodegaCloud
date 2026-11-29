import { apiRequest } from './api';

export const catalogoExternoService = {
  /**
   * Consulta un código de barras en el backend de BodegaCloud.
   * El backend verifica primero en PostgreSQL (presentaciones.codigo_barras)
   * y, si no existe localmente, consulta Open Food Facts de forma segura.
   *
   * @param {string} codigo Código de barras original
   * @returns {Promise<{ success: boolean, encontrado: boolean, ya_registrado: boolean, message?: string, data?: object }>}
   */
  async consultarCodigo(codigo) {
    if (!codigo || typeof codigo !== 'string') {
      throw new Error('Debes ingresar un código de barras válido');
    }
    const codigoLimpio = codigo.trim();
    if (!codigoLimpio) {
      throw new Error('El código de barras no puede estar vacío');
    }

    const res = await apiRequest(`/catalogo-externo/${encodeURIComponent(codigoLimpio)}`);
    return res;
  },
};
