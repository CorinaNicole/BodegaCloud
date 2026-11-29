import pool from "../config/database.js";

const USER_AGENT = "BodegaCloud/1.0 (contacto@bodegacloud.pe - POS Inventory System)";
const TIMEOUT_MS = 6000;

/**
 * Valida que el código de barras recibido sea una cadena válida
 * preservando ceros iniciales y admitiendo formatos comerciales (EAN-13, EAN-8, UPC, etc.)
 * y códigos internos alfanuméricos existentes en la bodega.
 */
function validarCodigoBarras(codigo) {
  if (typeof codigo !== "string") return null;
  const limpio = codigo.trim();
  if (limpio.length < 3 || limpio.length > 50) return null;
  // Permitir dígitos, letras, guiones y barras comunes en códigos de barras
  if (!/^[a-zA-Z0-9\-_./]+$/.test(limpio)) return null;
  return limpio;
}

/**
 * GET /api/catalogo-externo/:codigo
 * Consulta primero la base de datos local PostgreSQL y, si no existe,
 * busca los datos del producto en Open Food Facts.
 */
export async function consultarCodigoBarras(req, res) {
  const codigoLimpio = validarCodigoBarras(req.params.codigo);

  if (!codigoLimpio) {
    return res.status(400).json({
      success: false,
      encontrado: false,
      ya_registrado: false,
      message: "El código de barras proporcionado no es válido",
    });
  }

  // 1. Verificar si el código ya existe en PostgreSQL (presentaciones)
  try {
    const consultaLocal = await pool.query(
      `SELECT
         pr.id AS presentacion_id,
         pr.nombre AS presentacion_nombre,
         pr.codigo_barras,
         pr.precio_venta,
         pr.factor_conversion,
         pr.activo AS presentacion_activa,
         COALESCE(pr.imagen_url, p.imagen_url) AS imagen_url,
         p.id AS producto_id,
         p.nombre AS producto_nombre,
         p.descripcion,
         p.stock_actual,
         p.stock_minimo,
         p.unidad_base,
         p.activo AS producto_activo,
         c.id AS categoria_id,
         c.nombre AS categoria
       FROM presentaciones pr
       INNER JOIN productos p ON p.id = pr.producto_id
       LEFT JOIN categorias c ON c.id = p.categoria_id
       WHERE LOWER(TRIM(pr.codigo_barras)) = LOWER(TRIM($1))
       LIMIT 1`,
      [codigoLimpio],
    );

    if (consultaLocal.rows.length > 0) {
      const local = consultaLocal.rows[0];
      const esActivo = Boolean(local.producto_activo && local.presentacion_activa);

      return res.status(200).json({
        success: true,
        encontrado: true,
        ya_registrado: true,
        activo: esActivo,
        producto_activo: Boolean(local.producto_activo),
        presentacion_activa: Boolean(local.presentacion_activa),
        permitido_vender: esActivo && Number(local.stock_actual) > 0,
        message: esActivo
          ? "El código de barras ya se encuentra registrado en el inventario local."
          : "El código de barras pertenece a un producto o presentación actualmente desactivada.",
        data: {
          codigo_barras: local.codigo_barras,
          nombre: local.producto_nombre,
          marca: "",
          presentacion: local.presentacion_nombre,
          precio_venta: Number(local.precio_venta),
          stock_actual: Number(local.stock_actual),
          stock_minimo: Number(local.stock_minimo || 0),
          unidad_base: local.unidad_base,
          producto_id: local.producto_id,
          presentacion_id: local.presentacion_id,
          categoria_id: local.categoria_id,
          categoria: local.categoria || "Abarrotes",
          imagen_url: local.imagen_url || null,
          activo: esActivo,
          producto_activo: Boolean(local.producto_activo),
          presentacion_activa: Boolean(local.presentacion_activa),
          fuente: "Base de datos local",
        },
      });
    }
  } catch (errorBD) {
    console.error("Error al consultar código en base de datos local:", errorBD);
    return res.status(500).json({
      success: false,
      encontrado: false,
      ya_registrado: false,
      message: "Error interno al consultar el inventario local",
    });
  }

  // 2. Si no existe en la base de datos local, consultar Open Food Facts
  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(codigoLimpio)}.json`;

    const respuestaAPI = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!respuestaAPI.ok && respuestaAPI.status !== 404) {
      console.warn(`Open Food Facts respondió con status HTTP ${respuestaAPI.status}`);
      return res.status(200).json({
        success: true,
        encontrado: false,
        ya_registrado: false,
        message: "Producto no encontrado en el catálogo externo. Puedes registrarlo manualmente.",
        data: {
          codigo_barras: codigoLimpio,
        },
      });
    }

    const json = await respuestaAPI.json();

    if (json && json.status === 1 && json.product) {
      const prod = json.product;
      const nombre = (prod.product_name_es || prod.product_name || "").trim();
      const marca = (prod.brands || "").trim();
      const presentacion = (prod.quantity || prod.packaging_text || "").trim();
      const imagenUrl =
        prod.image_front_url || prod.image_url || prod.image_front_small_url || null;
      const categoriaSugerida = prod.categories
        ? prod.categories.split(",")[0].trim()
        : null;

      return res.status(200).json({
        success: true,
        encontrado: true,
        ya_registrado: false,
        data: {
          codigo_barras: json.code || codigoLimpio,
          nombre: nombre || "Producto sin nombre especificado",
          marca: marca || null,
          presentacion: presentacion || null,
          imagen_url: imagenUrl,
          categoria_sugerida: categoriaSugerida,
          fuente: "Open Food Facts",
        },
      });
    }

    // Producto no encontrado en Open Food Facts
    return res.status(200).json({
      success: true,
      encontrado: false,
      ya_registrado: false,
      message: "Producto no encontrado en Open Food Facts. Puedes registrarlo manualmente.",
      data: {
        codigo_barras: codigoLimpio,
      },
    });
  } catch (errorExterno) {
    console.error("Error al consultar Open Food Facts:", errorExterno.message);

    // No bloquear la aplicación ante problemas de red o timeout
    return res.status(200).json({
      success: false,
      encontrado: false,
      ya_registrado: false,
      message:
        "No se pudo conectar con el catálogo externo (Open Food Facts). Puedes continuar registrando el producto manualmente.",
      data: {
        codigo_barras: codigoLimpio,
      },
    });
  }
}
