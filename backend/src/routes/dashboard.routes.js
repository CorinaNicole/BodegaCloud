import { Router } from "express";
import { obtenerResumenDashboard } from "../controllers/dashboard.controller.js";
import {
  verificarToken,
  autorizarRoles,
} from "../middlewares/auth.middleware.js";

const router = Router();

// Todas las rutas requieren autenticación
router.use(verificarToken);

// Consulta de resumen del Dashboard y métricas (Administrador y Cajero)
router.get(
  "/resumen",
  autorizarRoles("ADMINISTRADOR", "CAJERO"),
  obtenerResumenDashboard
);

export default router;
