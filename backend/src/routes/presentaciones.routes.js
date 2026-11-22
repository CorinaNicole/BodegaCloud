import { Router } from "express";

import {
  listarPresentaciones,
  obtenerPresentacionPorId,
  crearPresentacion,
  actualizarPresentacion,
  desactivarPresentacion,
} from "../controllers/presentaciones.controller.js";

import {
  verificarToken,
  autorizarRoles,
} from "../middlewares/auth.middleware.js";

const router = Router();

router.use(verificarToken);

router.get(
  "/",
  autorizarRoles("ADMINISTRADOR", "CAJERO"),
  listarPresentaciones,
);

router.get(
  "/:id",
  autorizarRoles("ADMINISTRADOR", "CAJERO"),
  obtenerPresentacionPorId,
);

router.post("/", autorizarRoles("ADMINISTRADOR"), crearPresentacion);

router.put("/:id", autorizarRoles("ADMINISTRADOR"), actualizarPresentacion);

router.patch(
  "/:id/desactivar",
  autorizarRoles("ADMINISTRADOR"),
  desactivarPresentacion,
);

export default router;
