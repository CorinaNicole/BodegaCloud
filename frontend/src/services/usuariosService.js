import { apiRequest } from "./api";

export const usuariosService = {
  /**
   * Lista usuarios reales con filtros opcionales (busqueda, rol, estado).
   */
  async listar(filtros = {}) {
    const params = new URLSearchParams();
    if (filtros.busqueda) params.append("busqueda", filtros.busqueda);
    if (filtros.rol && filtros.rol !== "TODOS") params.append("rol", filtros.rol);
    if (filtros.estado && filtros.estado !== "TODOS") params.append("estado", filtros.estado);

    const queryString = params.toString() ? `?${params.toString()}` : "";
    const res = await apiRequest(`/usuarios${queryString}`);
    return res?.data || [];
  },

  /**
   * Registra un nuevo usuario en PostgreSQL.
   */
  async crear({ nombre, email, password, rol }) {
    const res = await apiRequest("/usuarios", {
      method: "POST",
      body: { nombre, email, password, rol },
    });
    return res?.data;
  },

  /**
   * Actualiza los datos de un usuario existente.
   */
  async actualizar(id, { nombre, email, rol, password }) {
    const res = await apiRequest(`/usuarios/${id}`, {
      method: "PUT",
      body: { nombre, email, rol, password },
    });
    return res?.data;
  },

  /**
   * Cambia el estado (activo/inactivo) de un usuario.
   */
  async cambiarEstado(id, activo) {
    const res = await apiRequest(`/usuarios/${id}/estado`, {
      method: "PATCH",
      body: { activo },
    });
    return res?.data;
  },
};
