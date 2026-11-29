import { Router } from "express";
import {
  subirImagenProducto,
  uploadMiddleware,
} from "../controllers/upload.controller.js";
import {
  verificarToken,
  autorizarRoles,
} from "../middlewares/auth.middleware.js";

const router = Router();

// Todas las rutas de subida de imágenes requieren autenticación JWT
router.use(verificarToken);

// Wrapper para capturar errores de tamaño o formato de Multer amigablemente
const manejarMulter = (req, res, next) => {
  uploadMiddleware(req, res, (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          success: false,
          message: "El archivo supera el tamaño máximo permitido de 5 MB.",
        });
      }
      return res.status(400).json({
        success: false,
        message: err.message || "Error al procesar el archivo.",
      });
    }
    next();
  });
};

// Solo el rol ADMINISTRADOR puede subir y persistir fotografías comerciales
router.post(
  "/imagen",
  autorizarRoles("ADMINISTRADOR"),
  manejarMulter,
  subirImagenProducto,
);

export default router;
