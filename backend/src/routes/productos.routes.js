import { Router } from "express";

import {
  listarProductos,
  crearProducto,
  actualizarProducto,
  obtenerProductoPorId,
  desactivarProducto,
} from "../controllers/productos.controller.js";

import {
  verificarToken,
  autorizarRoles,
} from "../middlewares/auth.middleware.js";

const router = Router();

// Todas las rutas requieren iniciar sesión
router.use(verificarToken);

// Administrador y Cajero pueden consultar productos
router.get("/", autorizarRoles("ADMINISTRADOR", "CAJERO"), listarProductos);

router.get(
  "/:id",
  autorizarRoles("ADMINISTRADOR", "CAJERO"),
  obtenerProductoPorId,
);

// Solo el Administrador puede modificar productos
router.post("/", autorizarRoles("ADMINISTRADOR"), crearProducto);

router.put("/:id", autorizarRoles("ADMINISTRADOR"), actualizarProducto);

router.patch(
  "/:id/desactivar",
  autorizarRoles("ADMINISTRADOR"),
  desactivarProducto,
);

export default router;
