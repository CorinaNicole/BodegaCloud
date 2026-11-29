import { Router } from "express";

import {
  listarProveedores,
  obtenerProveedorPorId,
  crearProveedor,
  actualizarProveedor,
  desactivarProveedor,
  activarProveedor,
} from "../controllers/proveedores.controller.js";

import {
  verificarToken,
  autorizarRoles,
} from "../middlewares/auth.middleware.js";

const router = Router();

// Todas las rutas requieren iniciar sesión
router.use(verificarToken);

// Administrador y Cajero pueden consultar proveedores
router.get("/", autorizarRoles("ADMINISTRADOR", "CAJERO"), listarProveedores);

router.get(
  "/:id",
  autorizarRoles("ADMINISTRADOR", "CAJERO"),
  obtenerProveedorPorId,
);

// Solo el Administrador puede modificar proveedores
router.post("/", autorizarRoles("ADMINISTRADOR"), crearProveedor);

router.put("/:id", autorizarRoles("ADMINISTRADOR"), actualizarProveedor);

router.patch(
  "/:id/desactivar",
  autorizarRoles("ADMINISTRADOR"),
  desactivarProveedor,
);

router.patch(
  "/:id/activar",
  autorizarRoles("ADMINISTRADOR"),
  activarProveedor,
);

export default router;
