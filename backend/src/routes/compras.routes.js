import { Router } from "express";

import {
  registrarCompra,
  listarCompras,
  obtenerCompraPorId,
  anularCompra,
} from "../controllers/compras.controller.js";

import {
  verificarToken,
  autorizarRoles,
} from "../middlewares/auth.middleware.js";

const router = Router();

// Todas las rutas requieren autenticación
router.use(verificarToken);

// Consultar compras: Administrador y Cajero
router.get("/", autorizarRoles("ADMINISTRADOR", "CAJERO"), listarCompras);

// Consultar una compra por ID
router.get(
  "/:id",
  autorizarRoles("ADMINISTRADOR", "CAJERO"),
  obtenerCompraPorId,
);

// Registrar compras: solo Administrador
router.post("/", autorizarRoles("ADMINISTRADOR"), registrarCompra);

// Anular compra y revertir stock en Kardex de forma segura: solo Administrador
router.patch("/:id/anular", autorizarRoles("ADMINISTRADOR"), anularCompra);

export default router;
