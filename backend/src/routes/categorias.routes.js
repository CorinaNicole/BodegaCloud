import { Router } from "express";

import {
  listarCategorias,
  crearCategoria,
} from "../controllers/categorias.controller.js";

import {
  verificarToken,
  autorizarRoles,
} from "../middlewares/auth.middleware.js";

const router = Router();

// Todas las rutas requieren autenticación
router.use(verificarToken);

// Administrador y Cajero pueden consultar categorías
router.get("/", autorizarRoles("ADMINISTRADOR", "CAJERO"), listarCategorias);

// Solo el Administrador puede crear categorías
router.post("/", autorizarRoles("ADMINISTRADOR"), crearCategoria);

export default router;
