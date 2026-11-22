import { Router } from "express";

import {
  abrirCaja,
  obtenerCajaActual,
  registrarMovimientoCaja,
  cerrarCaja,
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

// Registrar ingresos y retiros de efectivo
router.post(
  "/movimientos",
  autorizarRoles("ADMINISTRADOR", "CAJERO"),
  registrarMovimientoCaja,
);

// Cerrar la sesión de caja
router.post("/cerrar", autorizarRoles("ADMINISTRADOR", "CAJERO"), cerrarCaja);

export default router;
