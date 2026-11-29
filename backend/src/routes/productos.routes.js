import { Router } from "express";

import {
  listarProductos,
  crearProducto,
  registrarProductoCompleto,
  actualizarProducto,
  obtenerProductoPorId,
  desactivarProducto,
  reactivarProducto,
  buscarProductoPorCodigo,
  eliminarProducto,
  purgarProductosInactivos,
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

// Búsqueda por código de barras local (antes de :id)
router.get(
  "/codigo/:codigo",
  autorizarRoles("ADMINISTRADOR", "CAJERO"),
  buscarProductoPorCodigo,
);

// Registro atómico de producto base, presentación y stock inicial
router.post(
  "/completo",
  autorizarRoles("ADMINISTRADOR"),
  registrarProductoCompleto,
);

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

router.patch(
  "/:id/reactivar",
  autorizarRoles("ADMINISTRADOR"),
  reactivarProducto,
);

router.delete(
  "/inactivos/purgar",
  autorizarRoles("ADMINISTRADOR"),
  purgarProductosInactivos,
);

router.delete(
  "/:id",
  autorizarRoles("ADMINISTRADOR"),
  eliminarProducto,
);

export default router;
