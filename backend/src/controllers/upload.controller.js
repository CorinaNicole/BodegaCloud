import multer from "multer";
import {
  MAX_FILE_SIZE,
  guardarBufferComoImagen,
} from "../utils/imageStorage.js";

// Configuración de Multer en memoria para permitir validación de magic bytes antes de tocar disco
const storage = multer.memoryStorage();

export const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },
}).single("imagen");

/**
 * POST /api/upload/imagen
 * Sube y valida una imagen personalizada para productos o presentaciones.
 * Admite multipart/form-data (campo 'imagen') o JSON ({ imagen_base64: "..." }).
 * Solo accesible para usuarios autenticados con rol ADMINISTRADOR.
 */
export async function subirImagenProducto(req, res) {
  try {
    let buffer;
    let prefijo = "prod";

    if (req.body?.producto_id) {
      prefijo = `prod-${req.body.producto_id}`;
    }

    if (req.file) {
      buffer = req.file.buffer;
    } else if (req.body?.imagen_base64) {
      const limpio = String(req.body.imagen_base64).trim();
      const base64Data = limpio.includes(",") ? limpio.split(",")[1] : limpio;
      buffer = Buffer.from(base64Data, "base64");
    } else {
      return res.status(400).json({
        success: false,
        message: "No se proporcionó ningún archivo de imagen para subir.",
      });
    }

    const resultado = guardarBufferComoImagen(buffer, prefijo);

    return res.status(201).json({
      success: true,
      message: "Imagen subida y validada correctamente",
      data: {
        url: resultado.url,
        nombre_archivo: resultado.nombre_archivo,
        tamano: resultado.tamano,
        mimetype: resultado.mimetype,
      },
    });
  } catch (error) {
    console.error("Error al procesar subida de imagen:", error.message);
    return res.status(400).json({
      success: false,
      message: error.message || "Error al validar o guardar la imagen.",
    });
  }
}
