import { apiRequest } from './api';

export const cajaService = {
  // Consultar la caja abierta del usuario actual
  async obtenerCajaActual() {
    try {
      const res = await apiRequest('/caja/actual');
      return res?.data || null;
    } catch (err) {
      if (err.status === 404) {
        return null; // No hay sesión abierta
      }
      throw err;
    }
  },

  // Abrir una nueva sesión de caja
  async abrirCaja(montoInicial) {
    const res = await apiRequest('/caja/abrir', {
      method: 'POST',
      body: { monto_inicial: Number(montoInicial) },
    });
    return res?.data;
  },

  // Registrar ingreso o retiro de efectivo
  async registrarMovimiento(tipoMovimiento, monto, motivo) {
    const res = await apiRequest('/caja/movimientos', {
      method: 'POST',
      body: {
        tipo_movimiento: tipoMovimiento, // 'INGRESO' o 'RETIRO'
        monto: Number(monto),
        motivo: motivo.trim(),
      },
    });
    return res?.data;
  },

  // Cerrar y cuadrar caja
  async cerrarCaja(montoEfectivoCierre, observaciones = null) {
    const res = await apiRequest('/caja/cerrar', {
      method: 'POST',
      body: {
        efectivo_contado: Number(montoEfectivoCierre),
        monto_efectivo_cierre: Number(montoEfectivoCierre),
        observaciones: observaciones?.trim() || null,
      },
    });
    return res?.data;
  },

  // Consultar movimientos de efectivo de una sesión
  async listarMovimientos(sesionId = null) {
    try {
      const url = sesionId ? `/caja/movimientos?sesion_id=${sesionId}` : '/caja/movimientos';
      const res = await apiRequest(url);
      return res?.data || [];
    } catch {
      return [];
    }
  },

  // Listar historial de sesiones de caja
  async listarSesiones() {
    try {
      const res = await apiRequest('/caja/sesiones');
      return res?.data || [];
    } catch {
      return [];
    }
  },

  // Obtener detalle de una sesión de caja
  async obtenerSesionPorId(id) {
    const res = await apiRequest(`/caja/sesiones/${id}`);
    return res?.data;
  },
};
