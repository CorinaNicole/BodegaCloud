import { Router } from "express";
import { consultarCodigoBarras } from "../controllers/catalogo-externo.controller.js";
import {
  verificarToken,
  autorizarRoles,
} from "../middlewares/auth.middleware.js";

const router = Router();

// Todas las consultas requieren autenticación JWT
router.use(verificarToken);

// Administrador y Cajero pueden consultar el catálogo externo
router.get(
  "/:codigo",
  autorizarRoles("ADMINISTRADOR", "CAJERO"),
  consultarCodigoBarras,
);

export default router;
