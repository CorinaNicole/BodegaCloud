import { Router } from "express";

import {
  consultarStock,
  listarMovimientos,
  registrarMovimiento,
} from "../controllers/inventario.controller.js";

import {
  verificarToken,
  autorizarRoles,
} from "../middlewares/auth.middleware.js";

const router = Router();

router.use(verificarToken);

router.get("/stock", autorizarRoles("ADMINISTRADOR", "CAJERO"), consultarStock);

router.get(
  "/movimientos",
  autorizarRoles("ADMINISTRADOR", "CAJERO"),
  listarMovimientos,
);

router.post(
  "/movimientos",
  autorizarRoles("ADMINISTRADOR"),
  registrarMovimiento,
);

export default router;
