import { Router } from "express";
import {
  obtenerConfiguracion,
  actualizarConfiguracion,
} from "../controllers/configuracion.controller.js";
import {
  verificarToken,
  autorizarRoles,
} from "../middlewares/auth.middleware.js";

const router = Router();

router.use(verificarToken);

// Consulta disponible para administradores y cajeros
router.get(
  "/negocio",
  autorizarRoles("ADMINISTRADOR", "CAJERO"),
  obtenerConfiguracion
);

// Modificación permitida solo a administradores
router.put(
  "/negocio",
  autorizarRoles("ADMINISTRADOR"),
  actualizarConfiguracion
);

export default router;
