import { Router } from "express";

import {
  registrarVenta,
  listarVentas,
  obtenerVentaPorId,
  anularVenta,
} from "../controllers/ventas.controller.js";

import {
  verificarToken,
  autorizarRoles,
} from "../middlewares/auth.middleware.js";

const router = Router();

// Todas las rutas requieren autenticación
router.use(verificarToken);

// Listar todas las ventas
router.get("/", autorizarRoles("ADMINISTRADOR", "CAJERO"), listarVentas);

// Consultar una venta por ID
router.get(
  "/:id",
  autorizarRoles("ADMINISTRADOR", "CAJERO"),
  obtenerVentaPorId,
);

// Registrar una nueva venta
router.post("/", autorizarRoles("ADMINISTRADOR", "CAJERO"), registrarVenta);

// Anular una venta y devolver el stock
router.patch("/:id/anular", autorizarRoles("ADMINISTRADOR"), anularVenta);

export default router;
