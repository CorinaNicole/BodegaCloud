import { Router } from "express";

import {
  abrirCaja,
  obtenerCajaActual,
  registrarMovimientoCaja,
  cerrarCaja,
  listarMovimientosCaja,
  listarSesionesCaja,
  obtenerSesionPorId,
} from "../controllers/caja.controller.js";

import {
  verificarToken,
  autorizarRoles,
} from "../middlewares/auth.middleware.js";

const router = Router();

// Todas las rutas requieren autenticación
router.use(verificarToken);

// Abrir una nueva sesión de caja
router.post("/abrir", autorizarRoles("ADMINISTRADOR", "CAJERO"), abrirCaja);

// Consultar la sesión de caja abierta
router.get(
  "/actual",
  autorizarRoles("ADMINISTRADOR", "CAJERO"),
  obtenerCajaActual,
);

// Consultar movimientos de caja (sesión actual o por sesion_id)
router.get(
  "/movimientos",
  autorizarRoles("ADMINISTRADOR", "CAJERO"),
  listarMovimientosCaja,
);

// Registrar ingresos y retiros de efectivo
router.post(
  "/movimientos",
  autorizarRoles("ADMINISTRADOR", "CAJERO"),
  registrarMovimientoCaja,
);

// Cerrar la sesión de caja
router.post("/cerrar", autorizarRoles("ADMINISTRADOR", "CAJERO"), cerrarCaja);

// Historial de sesiones de caja
router.get(
  "/sesiones",
  autorizarRoles("ADMINISTRADOR", "CAJERO"),
  listarSesionesCaja,
);

// Detalle de una sesión específica
router.get(
  "/sesiones/:id",
  autorizarRoles("ADMINISTRADOR", "CAJERO"),
  obtenerSesionPorId,
);

export default router;
