import { Router } from "express";
import {
  listarUsuarios,
  crearUsuario,
  actualizarUsuario,
  cambiarEstadoUsuario,
} from "../controllers/usuarios.controller.js";
import {
  verificarToken,
  autorizarRoles,
} from "../middlewares/auth.middleware.js";

const router = Router();

// Todas las rutas de gestión de usuarios exigen autenticación JWT y rol ADMINISTRADOR
router.use(verificarToken);
router.use(autorizarRoles("ADMINISTRADOR"));

// GET /api/usuarios
router.get("/", listarUsuarios);

// POST /api/usuarios
router.post("/", crearUsuario);

// PUT /api/usuarios/:id
router.put("/:id", actualizarUsuario);

// PATCH /api/usuarios/:id/estado
router.patch("/:id/estado", cambiarEstadoUsuario);

export default router;
