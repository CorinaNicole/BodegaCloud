import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Directorio raíz de uploads persistente (fuera de tmp)
export const UPLOAD_DIR =
  process.env.UPLOAD_DIR ||
  path.resolve(__dirname, "../../uploads/productos");

// Asegurar existencia del directorio con permisos seguros
try {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
} catch (err) {
  console.error("Error al inicializar directorio de uploads:", err);
}

// Límite máximo: 5 MB (configurable)
export const MAX_FILE_SIZE =
  Number(process.env.MAX_IMAGE_SIZE_BYTES) || 5 * 1024 * 1024;

export const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];
export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

/**
 * Patrones maliciosos y etiquetas ejecutables para mitigar ataques de archivos
 * políglotas (archivos con cabeceras de imagen válidas pero que contienen scripts).
 */
const PATRONES_MALICIOSOS = [
  /<\s*script/i,
  /<\s*\?\s*php/i,
  /<\s*!doctype\s+html/i,
  /<\s*html/i,
  /<\s*svg/i,
  /onload\s*=/i,
  /onerror\s*=/i,
  /eval\s*\(/i,
  /base64_decode/i,
];

/**
 * Valida la firma binaria real, la estructura interna y la ausencia de scripts
 * maliciosos en el buffer para certificar que el archivo sea una imagen real.
 */
export function validarBufferImagen(buffer) {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length < 32) {
    return {
      valido: false,
      error: "El archivo está vacío, incompleto o corrupto.",
    };
  }

  if (buffer.length > MAX_FILE_SIZE) {
    return {
      valido: false,
      error: `El archivo supera el tamaño máximo permitido de ${(MAX_FILE_SIZE / (1024 * 1024)).toFixed(1)} MB.`,
    };
  }

  // 1. Detección de código malicioso embebido (inspección de contenido)
  // Inspeccionar primeros 4 KB y últimos 4 KB donde suelen esconderse payloads políglotas
  const encabezadoTexto = buffer.subarray(0, Math.min(buffer.length, 4096)).toString("latin1");
  const pieTexto = buffer.subarray(Math.max(0, buffer.length - 4096)).toString("latin1");
  const textoMuestreado = encabezadoTexto + pieTexto;

  for (const patron of PATRONES_MALICIOSOS) {
    if (patron.test(textoMuestreado)) {
      return {
        valido: false,
        error:
          "Archivo rechazado por seguridad: se detectó contenido ejecutable o código no permitido en el archivo.",
      };
    }
  }

  // 2. Validación estructural específica por formato:

  // --- JPEG ---
  // Debe iniciar con SOI (FF D8 FF) y tener tamaño razonable
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    // Verificar que contenga al menos un marcador válido de segmento (APP0: E0, APP1: E1, etc.)
    const marcador = buffer[3];
    if (marcador >= 0xe0 && marcador <= 0xef || marcador === 0xdb || marcador === 0xc0) {
      return { valido: true, mimetype: "image/jpeg", ext: ".jpg" };
    }
    return {
      valido: false,
      error: "Estructura JPEG inválida o cabecera de segmento corrupta.",
    };
  }

  // --- PNG ---
  // Cabecera de 8 bytes: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    // El primer chunk debe ser IHDR (bytes 12-15 = 49 48 44 52)
    const chunkType = buffer.subarray(12, 16).toString("ascii");
    if (chunkType !== "IHDR") {
      return {
        valido: false,
        error: "Estructura PNG corrupta: falta el bloque de cabecera IHDR obligatorio.",
      };
    }
    const ancho = buffer.readUInt32BE(16);
    const alto = buffer.readUInt32BE(20);
    if (ancho === 0 || alto === 0) {
      return {
        valido: false,
        error: "Dimensiones de imagen PNG no válidas (0x0).",
      };
    }
    return { valido: true, mimetype: "image/png", ext: ".png" };
  }

  // --- WebP ---
  // RIFF .... WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    const chunkWebp = buffer.subarray(12, 16).toString("ascii");
    if (["VP8 ", "VP8L", "VP8X"].includes(chunkWebp)) {
      return { valido: true, mimetype: "image/webp", ext: ".webp" };
    }
    return {
      valido: false,
      error: "Cabecera de compresión WebP no reconocida o corrupta.",
    };
  }

  return {
    valido: false,
    error:
      "Tipo de archivo no permitido. Solo se admiten imágenes legítimas en formato JPEG, PNG o WebP.",
  };
}

/**
 * Guarda un buffer validado en el directorio persistente con un nombre seguro único.
 * Previene ataques de Directory Traversal y nombres duplicados.
 */
export function guardarBufferComoImagen(buffer, prefijo = "prod") {
  const validacion = validarBufferImagen(buffer);
  if (!validacion.valido) {
    throw new Error(validacion.error);
  }

  // Sanitizar prefijo
  const prefijoLimpio = String(prefijo).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 20) || "prod";

  // Generar nombre aleatorio seguro y único
  const randomHex = crypto.randomBytes(8).toString("hex");
  const nombreArchivo = `${prefijoLimpio}-${Date.now()}-${randomHex}${validacion.ext}`;

  // Verificar path traversal
  const rutaDestino = path.resolve(UPLOAD_DIR, nombreArchivo);
  if (!rutaDestino.startsWith(UPLOAD_DIR)) {
    throw new Error("Intento no autorizado de Directory Traversal detectado.");
  }

  // Guardar archivo en disco
  fs.writeFileSync(rutaDestino, buffer);

  // Retornar URL relativa para servir vía Express y guardar en PostgreSQL
  const urlRelativa = `/uploads/productos/${nombreArchivo}`;

  return {
    url: urlRelativa,
    nombre_archivo: nombreArchivo,
    tamano: buffer.length,
    mimetype: validacion.mimetype,
    ruta_absoluta: rutaDestino,
  };
}

/**
 * Procesa un valor de imagen recibido en payloads JSON (Base64 Data URL o URL externa).
 * Si es Base64, lo persiste a disco local y retorna la URL relativa.
 * Si es una URL externa (Open Food Facts o CDN), valida longitud y formato.
 */
export function procesarImagenEntrada(imagenEntrada, prefijo = "prod") {
  if (!imagenEntrada || typeof imagenEntrada !== "string") {
    return null;
  }

  const limpio = imagenEntrada.trim();
  if (!limpio) return null;

  // Si es un Data URL (ej. data:image/png;base64,... o data:image/jpeg;base64,...)
  if (limpio.startsWith("data:image/")) {
    const partes = limpio.split(",");
    if (partes.length < 2) {
      throw new Error("Formato Data-URL de imagen no válido.");
    }
    const base64Data = partes[1];
    const buffer = Buffer.from(base64Data, "base64");
    const guardado = guardarBufferComoImagen(buffer, prefijo);
    return guardado.url;
  }

  // Si ya es una URL relativa local o externa válida
  if (limpio.length > 1000) {
    throw new Error("La URL de la imagen supera el límite máximo permitido de 1000 caracteres.");
  }

  return limpio;
}

/**
 * Elimina de forma segura un archivo de imagen local del directorio persistente,
 * previniendo huérfanos al actualizar o reemplazar fotografías comerciales.
 * Protegido estrictamente contra Directory Traversal.
 */
export function eliminarImagenLocalSiExiste(urlRelativa) {
  if (!urlRelativa || typeof urlRelativa !== "string") return false;
  if (!urlRelativa.startsWith("/uploads/productos/")) return false;

  const nombreArchivo = path.basename(urlRelativa);
  const rutaFisica = path.resolve(UPLOAD_DIR, nombreArchivo);

  // Verificación de seguridad de ruta
  if (!rutaFisica.startsWith(UPLOAD_DIR)) {
    console.warn("Intento de eliminación insegura fuera de UPLOAD_DIR:", urlRelativa);
    return false;
  }

  try {
    if (fs.existsSync(rutaFisica)) {
      fs.unlinkSync(rutaFisica);
      return true;
    }
  } catch (err) {
    console.error("No se pudo eliminar imagen local antigua:", err.message);
  }
  return false;
}
