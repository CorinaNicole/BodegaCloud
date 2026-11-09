import { Router } from "express";
import { iniciarSesion } from "../modules/auth/auth.controller.js";

const router = Router();

// POST /api/auth/login
router.post("/login", iniciarSesion);

export default router;
