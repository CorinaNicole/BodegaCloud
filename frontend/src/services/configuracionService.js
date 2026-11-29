import { apiRequest } from "./api";

export const configuracionService = {
  /**
   * Obtiene la configuración comercial oficial de la bodega.
   */
  async obtener() {
    const res = await apiRequest("/configuracion/negocio");
    return res?.data;
  },

  /**
   * Actualiza los datos comerciales de la bodega.
   */
  async actualizar(datos) {
    const res = await apiRequest("/configuracion/negocio", {
      method: "PUT",
      body: datos,
    });
    return res?.data;
  },
};
