import pool from "../config/database.js";
import {
  procesarImagenEntrada,
  eliminarImagenLocalSiExiste,
} from "../utils/imageStorage.js";

// GET /api/productos
// Listar productos con su categoría y stock.
export const listarProductos = async (_req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT
        p.id,
        p.nombre,
        p.descripcion,
        p.categoria_id,
        c.nombre AS categoria,
        p.unidad_base,
        p.stock_actual,
        p.stock_minimo,
        p.activo,
        p.imagen_url,
        p.creado_en,
        COALESCE(
          (
            SELECT dc.costo_unitario
            FROM detalle_compras dc
            INNER JOIN presentaciones pr ON pr.id = dc.presentacion_id
            WHERE pr.producto_id = p.id
            ORDER BY dc.id DESC
            LIMIT 1
          ),
          (
            SELECT ROUND(MIN(pr.precio_venta) * 0.70, 2)
            FROM presentaciones pr
            WHERE pr.producto_id = p.id AND pr.precio_venta > 0
          )
        ) AS costo_unitario
      FROM productos p
      INNER JOIN categorias c
        ON p.categoria_id = c.id
      ORDER BY p.nombre ASC
    `);

    return res.status(200).json({
      success: true,
      total: resultado.rowCount,
      data: resultado.rows,
    });
  } catch (error) {
    console.error("Error al listar productos:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al consultar los productos",
    });
  }
};

// POST /api/productos
export const crearProducto = async (req, res) => {
  try {
    const {
      categoria_id,
      nombre,
      descripcion,
      unidad_base = "UND",
      stock_minimo = 0,
      imagen_url = null,
    } = req.body ?? {};

    const categoriaId = Number(categoria_id);

    if (!Number.isSafeInteger(categoriaId) || categoriaId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Debe indicar una categoría válida",
      });
    }

    if (
      typeof nombre !== "string" ||
      !nombre.trim() ||
      nombre.trim().length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "El nombre es obligatorio y debe tener máximo 150 caracteres",
      });
    }

    if (descripcion != null && typeof descripcion !== "string") {
      return res.status(400).json({
        success: false,
        message: "La descripción debe ser un texto",
      });
    }

    if (!["UND", "KG", "L"].includes(unidad_base)) {
      return res.status(400).json({
        success: false,
        message: "La unidad base debe ser UND, KG o L",
      });
    }

    if (
      typeof stock_minimo !== "number" ||
      !Number.isFinite(stock_minimo) ||
      stock_minimo < 0 ||
      Math.round(stock_minimo * 1000) !== stock_minimo * 1000
    ) {
      return res.status(400).json({
        success: false,
        message:
          "El stock mínimo debe ser un número no negativo con máximo 3 decimales",
      });
    }

    let imagenFinal = null;
    if (imagen_url != null && imagen_url !== "") {
      imagenFinal = procesarImagenEntrada(imagen_url, "prod");
    }

    const resultado = await pool.query(
      `INSERT INTO productos
        (categoria_id, nombre, descripcion, unidad_base, stock_minimo, imagen_url)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        categoriaId,
        nombre.trim(),
        descripcion?.trim() || null,
        unidad_base,
        stock_minimo,
        imagenFinal,
      ],
    );

    return res.status(201).json({
      success: true,
      message: "Producto registrado correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    if (error.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "La categoría indicada no existe",
      });
    }

    console.error("Error al crear producto:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al registrar el producto",
    });
  }
};

// POST /api/productos/completo
// Registra de manera atómica en una sola transacción: producto base, presentación y stock inicial
export const registrarProductoCompleto = async (req, res) => {
  const {
    categoria_id,
    nombre,
    descripcion,
    unidad_base = "UND",
    stock_minimo = 0,
    imagen_url = null,
    presentacion = {},
    stock_inicial = 0,
    costo_unitario = null,
    proveedor_id = null,
  } = req.body ?? {};

  const categoriaId = Number(categoria_id);
  if (!Number.isSafeInteger(categoriaId) || categoriaId <= 0) {
    return res.status(400).json({
      success: false,
      message: "Debe indicar una categoría válida",
    });
  }

  if (
    typeof nombre !== "string" ||
    !nombre.trim() ||
    nombre.trim().length > 150
  ) {
    return res.status(400).json({
      success: false,
      message: "El nombre es obligatorio y debe tener máximo 150 caracteres",
    });
  }

  if (!["UND", "KG", "L"].includes(unidad_base)) {
    return res.status(400).json({
      success: false,
      message: "La unidad base debe ser UND, KG o L",
    });
  }

  const stockMinNum = Number(stock_minimo) || 0;
  if (stockMinNum < 0 || !Number.isFinite(stockMinNum)) {
    return res.status(400).json({
      success: false,
      message: "El stock mínimo no puede ser negativo",
    });
  }

  const stockIniNum = Number(stock_inicial) || 0;
  if (stockIniNum < 0 || !Number.isFinite(stockIniNum)) {
    return res.status(400).json({
      success: false,
      message: "El stock inicial no puede ser negativo",
    });
  }

  // Validaciones de la presentación
  const presNombre =
    typeof presentacion.nombre === "string" && presentacion.nombre.trim()
      ? presentacion.nombre.trim()
      : "Unidad";
  if (!presNombre || presNombre.length > 100) {
    return res.status(400).json({
      success: false,
      message: "El nombre de la presentación debe tener entre 1 y 100 caracteres",
    });
  }

  const factorConv = Number(presentacion.factor_conversion) || 1;
  if (factorConv <= 0 || !Number.isFinite(factorConv)) {
    return res.status(400).json({
      success: false,
      message: "El factor de conversión debe ser positivo",
    });
  }

  const precioVentaNum = Number(presentacion.precio_venta);
  if (!Number.isFinite(precioVentaNum) || precioVentaNum < 0) {
    return res.status(400).json({
      success: false,
      message: "El precio de venta debe ser un número válido mayor o igual a cero",
    });
  }

  const codigoBarras =
    typeof presentacion.codigo_barras === "string" && presentacion.codigo_barras.trim()
      ? presentacion.codigo_barras.trim()
      : null;

  let cliente;
  try {
    cliente = await pool.connect();

    // 1. Verificar unicidad de código de barras antes de iniciar transacción
    if (codigoBarras) {
      const existeCodigo = await cliente.query(
        `SELECT id, producto_id FROM presentaciones WHERE LOWER(TRIM(codigo_barras)) = LOWER(TRIM($1)) LIMIT 1`,
        [codigoBarras]
      );
      if (existeCodigo.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: "El código de barras ya se encuentra registrado en el sistema",
        });
      }
    }

    // 2. Verificar que la categoría exista
    const existeCat = await cliente.query(
      `SELECT id FROM categorias WHERE id = $1`,
      [categoriaId]
    );
    if (existeCat.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "La categoría indicada no existe",
      });
    }

    await cliente.query("BEGIN");

    // 3. Procesar y persistir imagen si se proporciona
    let imagenProdFinal = null;
    if (imagen_url != null && imagen_url !== "") {
      imagenProdFinal = procesarImagenEntrada(imagen_url, "prod");
    }

    let imagenPresFinal = null;
    if (presentacion.imagen_url != null && presentacion.imagen_url !== "") {
      imagenPresFinal = procesarImagenEntrada(presentacion.imagen_url, "pres");
    } else {
      imagenPresFinal = imagenProdFinal;
    }

    // 4. Insertar producto base con su stock inicial exacto
    const resProd = await cliente.query(
      `INSERT INTO productos
        (categoria_id, nombre, descripcion, unidad_base, stock_actual, stock_minimo, imagen_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        categoriaId,
        nombre.trim(),
        descripcion?.trim() || null,
        unidad_base,
        stockIniNum,
        stockMinNum,
        imagenProdFinal,
      ]
    );
    const prodCreado = resProd.rows[0];

    // 5. Insertar presentación comercial
    const resPres = await cliente.query(
      `INSERT INTO presentaciones
        (producto_id, nombre, codigo_barras, factor_conversion, precio_venta, imagen_url)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        prodCreado.id,
        presNombre,
        codigoBarras,
        factorConv,
        precioVentaNum,
        imagenPresFinal,
      ]
    );
    const presCreada = resPres.rows[0];

    // 5. Si hay stock inicial, registrar movimiento de auditoría en movimientos_inventario
    let movCreado = null;
    if (stockIniNum > 0) {
      const resMov = await cliente.query(
        `INSERT INTO movimientos_inventario
          (
            producto_id,
            usuario_id,
            tipo_movimiento,
            motivo,
            cantidad,
            stock_anterior,
            stock_nuevo,
            observaciones
          )
         VALUES ($1, $2, 'ENTRADA', 'CORRECCION', $3, 0, $3, $4)
         RETURNING *`,
        [
          prodCreado.id,
          req.usuario.id,
          stockIniNum,
          "Stock inicial al registrar producto",
        ]
      );
      movCreado = resMov.rows[0];
    }

    // 6. Si se especifica costo unitario y stock inicial, registrar en detalle_compras para costeo automático
    const costoUnitarioNum = Number(costo_unitario ?? presentacion.costo_unitario ?? 0);
    let provId = proveedor_id ? Number(proveedor_id) : null;
    if (costoUnitarioNum > 0 && stockIniNum > 0) {
      if (!provId) {
        const primerProv = await cliente.query(
          `SELECT id FROM proveedores WHERE activo = true ORDER BY id ASC LIMIT 1`
        );
        if (primerProv.rows.length > 0) {
          provId = primerProv.rows[0].id;
        }
      }
      if (provId) {
        const totalCompra = Number((costoUnitarioNum * stockIniNum).toFixed(2));
        const resCompra = await cliente.query(
          `INSERT INTO compras (proveedor_id, usuario_id, tipo_comprobante, numero_comprobante, total, estado, observaciones)
           VALUES ($1, $2, 'NINGUNO', 'INICIAL', $3, 'REGISTRADA', 'Stock inicial y costo unitario base al registrar producto')
           RETURNING id`,
          [provId, req.usuario.id, totalCompra]
        );
        const compraId = resCompra.rows[0]?.id;
        if (compraId) {
          await cliente.query(
            `INSERT INTO detalle_compras (compra_id, presentacion_id, cantidad, costo_unitario)
             VALUES ($1, $2, $3, $4)`,
            [compraId, presCreada.id, stockIniNum, costoUnitarioNum]
          );
        }
      }
    }

    await cliente.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Producto, presentación y stock inicial registrados correctamente",
      data: {
        ...prodCreado,
        presentacion: presCreada,
        movimiento: movCreado,
      },
    });
  } catch (error) {
    if (cliente) {
      try {
        await cliente.query("ROLLBACK");
      } catch (rbErr) {
        console.error("Error al revertir transacción:", rbErr);
      }
    }

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "El código de barras o el nombre de presentación ya existe",
      });
    }

    console.error("Error al registrar producto completo:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno al registrar el producto de forma atómica",
    });
  } finally {
    cliente?.release();
  }
};

// PUT /api/productos/:id
export const actualizarProducto = async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "El ID del producto no es válido",
      });
    }

    const {
      categoria_id,
      nombre,
      descripcion,
      unidad_base,
      stock_minimo,
      imagen_url = null,
      costo_unitario = null,
    } = req.body ?? {};

    const categoriaId = Number(categoria_id);

    if (!Number.isSafeInteger(categoriaId) || categoriaId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Debe indicar una categoría válida",
      });
    }

    if (
      typeof nombre !== "string" ||
      !nombre.trim() ||
      nombre.trim().length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "El nombre es obligatorio y debe tener máximo 150 caracteres",
      });
    }

    if (descripcion != null && typeof descripcion !== "string") {
      return res.status(400).json({
        success: false,
        message: "La descripción debe ser un texto",
      });
    }

    if (!["UND", "KG", "L"].includes(unidad_base)) {
      return res.status(400).json({
        success: false,
        message: "La unidad base debe ser UND, KG o L",
      });
    }

    if (
      typeof stock_minimo !== "number" ||
      !Number.isFinite(stock_minimo) ||
      stock_minimo < 0 ||
      Math.round(stock_minimo * 1000) !== stock_minimo * 1000
    ) {
      return res.status(400).json({
        success: false,
        message:
          "El stock mínimo debe ser un número no negativo con máximo 3 decimales",
      });
    }

    // Consultar imagen actual previa para prevenir archivos huérfanos al actualizar
    const prodPrevio = await pool.query(
      "SELECT imagen_url FROM productos WHERE id = $1",
      [id]
    );
    if (prodPrevio.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Producto no encontrado",
      });
    }
    const imagenAnterior = prodPrevio.rows[0].imagen_url;

    let actualizarImagen = false;
    let imagenFinal = null;
    if (imagen_url !== undefined) {
      actualizarImagen = true;
      if (imagen_url != null && String(imagen_url).trim() !== "") {
        imagenFinal = procesarImagenEntrada(imagen_url, `prod-${id}`);
      }
    }

    const resultado = await pool.query(
      `UPDATE productos
       SET categoria_id = $1,
           nombre = $2,
           descripcion = $3,
           unidad_base = $4,
           stock_minimo = $5,
           imagen_url = CASE WHEN $6::boolean THEN $7 ELSE imagen_url END
       WHERE id = $8
       RETURNING *`,
      [
        categoriaId,
        nombre.trim(),
        descripcion?.trim() || null,
        unidad_base,
        stock_minimo,
        actualizarImagen,
        imagenFinal,
        id,
      ],
    );

    // Si la actualización en BD fue confirmada y se reemplazó la imagen local previa,
    // limpiamos el archivo físico anterior de forma segura solo si ningún otro producto lo referencia.
    if (
      actualizarImagen &&
      imagenAnterior &&
      imagenAnterior !== imagenFinal &&
      imagenAnterior.startsWith("/uploads/productos/")
    ) {
      const refCheck = await pool.query(
        "SELECT COUNT(*) AS total FROM productos WHERE imagen_url = $1 AND id <> $2",
        [imagenAnterior, id]
      );
      if (Number(refCheck.rows[0]?.total || 0) === 0) {
        eliminarImagenLocalSiExiste(imagenAnterior);
      }
    }

    // Si se envía costo_unitario válido, actualizar o registrar en detalle_compras
    let costoGuardado = null;
    if (
      costo_unitario !== undefined &&
      costo_unitario !== null &&
      !isNaN(Number(costo_unitario)) &&
      Number(costo_unitario) >= 0
    ) {
      costoGuardado = Number(Number(costo_unitario).toFixed(2));
      const resDc = await pool.query(
        `SELECT dc.id
         FROM detalle_compras dc
         INNER JOIN presentaciones pr ON pr.id = dc.presentacion_id
         WHERE pr.producto_id = $1
         ORDER BY dc.id DESC
         LIMIT 1`,
        [id],
      );
      if (resDc.rows.length > 0) {
        await pool.query(
          `UPDATE detalle_compras SET costo_unitario = $1 WHERE id = $2`,
          [costoGuardado, resDc.rows[0].id],
        );
      } else {
        const resPres = await pool.query(
          `SELECT id FROM presentaciones WHERE producto_id = $1 ORDER BY id ASC LIMIT 1`,
          [id],
        );
        if (resPres.rows.length > 0) {
          const presId = resPres.rows[0].id;
          const resProv = await pool.query(
            `SELECT id FROM proveedores WHERE activo = true ORDER BY id ASC LIMIT 1`,
          );
          const provId = resProv.rows[0]?.id || 1;
          const usuarioId = req.usuario?.id || 1;
          const resComp = await pool.query(
            `INSERT INTO compras (proveedor_id, usuario_id, tipo_comprobante, numero_comprobante, total, estado, observaciones)
             VALUES ($1, $2, 'NINGUNO', 'INICIAL', $3, 'REGISTRADA', 'Costo base configurado en catálogo')
             RETURNING id`,
            [provId, usuarioId, costoGuardado],
          );
          if (resComp.rows[0]?.id) {
            await pool.query(
              `INSERT INTO detalle_compras (compra_id, presentacion_id, cantidad, costo_unitario)
               VALUES ($1, $2, 1, $3)`,
              [resComp.rows[0].id, presId, costoGuardado],
            );
          }
        }
      }
    }

    return res.status(200).json({
      success: true,
      message: "Producto actualizado correctamente",
      data: {
        ...resultado.rows[0],
        costo_unitario: costoGuardado ?? resultado.rows[0].costo_unitario,
      },
    });
  } catch (error) {
    if (error.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "La categoría indicada no existe",
      });
    }

    console.error("Error al actualizar producto:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al actualizar el producto",
    });
  }
};

export const obtenerProductoPorId = async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "El ID del producto no es válido",
      });
    }

    const resultado = await pool.query(
      `SELECT
        p.id,
        p.nombre,
        p.descripcion,
        p.categoria_id,
        c.nombre AS categoria,
        p.unidad_base,
        p.stock_actual,
        p.stock_minimo,
        p.activo,
        p.imagen_url,
        p.creado_en,
        COALESCE(
          (
            SELECT dc.costo_unitario
            FROM detalle_compras dc
            INNER JOIN presentaciones pr ON pr.id = dc.presentacion_id
            WHERE pr.producto_id = p.id
            ORDER BY dc.id DESC
            LIMIT 1
          ),
          (
            SELECT ROUND(MIN(pr.precio_venta) * 0.70, 2)
            FROM presentaciones pr
            WHERE pr.producto_id = p.id AND pr.precio_venta > 0
          )
        ) AS costo_unitario
       FROM productos p
       INNER JOIN categorias c ON p.categoria_id = c.id
       WHERE p.id = $1`,
      [id],
    );

    if (resultado.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Producto no encontrado",
      });
    }

    return res.status(200).json({
      success: true,
      data: resultado.rows[0],
    });
  } catch (error) {
    console.error("Error al consultar producto:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al consultar el producto",
    });
  }
};

export const desactivarProducto = async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "El ID del producto no es válido",
      });
    }

    const resultado = await pool.query(
      `UPDATE productos
       SET activo = false
       WHERE id = $1 AND activo = true
       RETURNING *`,
      [id],
    );

    if (resultado.rowCount === 0) {
      const existe = await pool.query(
        "SELECT activo FROM productos WHERE id = $1",
        [id],
      );

      if (existe.rowCount === 0) {
        return res.status(404).json({
          success: false,
          message: "Producto no encontrado",
        });
      }

      return res.status(409).json({
        success: false,
        message: "El producto ya está desactivado",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Producto desactivado correctamente",
      data: resultado.rows[0],
    });
  } catch (error) {
    console.error("Error al desactivar producto:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al desactivar el producto",
    });
  }
};

export const eliminarProducto = async (req, res) => {
  const cliente = await pool.connect();
  try {
    const id = Number(req.params.id);
    const definitivo = req.query.definitivo === "true";

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "El ID del producto no es válido",
      });
    }

    await cliente.query("BEGIN");

    // 1. Verificar si el producto existe
    const prodRes = await cliente.query("SELECT * FROM productos WHERE id = $1", [id]);
    if (prodRes.rowCount === 0) {
      await cliente.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Producto no encontrado",
      });
    }

    if (definitivo) {
      // Eliminación física definitiva de la base de datos
      const presRes = await cliente.query(
        "SELECT id FROM presentaciones WHERE producto_id = $1",
        [id]
      );
      const presIds = presRes.rows.map((p) => p.id);

      if (presIds.length > 0) {
        await cliente.query(
          "DELETE FROM detalle_compras WHERE presentacion_id = ANY($1::bigint[])",
          [presIds]
        );
        await cliente.query(
          "DELETE FROM detalle_ventas WHERE presentacion_id = ANY($1::bigint[])",
          [presIds]
        );
        await cliente.query("DELETE FROM presentaciones WHERE producto_id = $1", [id]);
      }

      await cliente.query("DELETE FROM movimientos_inventario WHERE producto_id = $1", [id]);
      await cliente.query("DELETE FROM productos WHERE id = $1", [id]);

      await cliente.query("COMMIT");
      return res.status(200).json({
        success: true,
        message: "Producto eliminado definitivamente de la base de datos",
        tipo: "FISICO",
      });
    }

    // 2. Comprobar si tiene movimientos de inventario o historial
    const movsRes = await cliente.query(
      "SELECT id FROM movimientos_inventario WHERE producto_id = $1 LIMIT 1",
      [id]
    );

    // Si tiene movimientos, aplicamos baja lógica (activo = false) para preservar el Kardex
    if (movsRes.rowCount > 0) {
      await cliente.query("UPDATE productos SET activo = false WHERE id = $1", [id]);
      await cliente.query("UPDATE presentaciones SET activo = false WHERE producto_id = $1", [id]);

      await cliente.query("COMMIT");
      return res.status(200).json({
        success: true,
        message: "Producto retirado y dado de baja del inventario correctamente",
        tipo: "LOGICO",
      });
    }

    // Si no tiene movimientos, intentamos eliminar físicamente sus presentaciones y el producto
    try {
      await cliente.query("DELETE FROM presentaciones WHERE producto_id = $1", [id]);
      await cliente.query("DELETE FROM productos WHERE id = $1", [id]);

      await cliente.query("COMMIT");
      return res.status(200).json({
        success: true,
        message: "Producto eliminado correctamente del inventario",
        tipo: "FISICO",
      });
    } catch (fkErr) {
      await cliente.query("UPDATE productos SET activo = false WHERE id = $1", [id]);
      await cliente.query("UPDATE presentaciones SET activo = false WHERE producto_id = $1", [id]);

      await cliente.query("COMMIT");
      return res.status(200).json({
        success: true,
        message: "Producto retirado y dado de baja del inventario correctamente",
        tipo: "LOGICO",
      });
    }
  } catch (error) {
    await cliente.query("ROLLBACK");
    console.error("Error al eliminar producto:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al eliminar el producto",
    });
  } finally {
    cliente.release();
  }
};

// DELETE /api/productos/inactivos/purgar
// Elimina definitivamente todos los productos inactivos y registros relacionados de la base de datos
export const purgarProductosInactivos = async (_req, res) => {
  const cliente = await pool.connect();
  try {
    await cliente.query("BEGIN");

    // 1. Obtener IDs y nombres de los productos inactivos
    const inactivosRes = await cliente.query(
      "SELECT id, nombre FROM productos WHERE activo = false"
    );

    if (inactivosRes.rowCount === 0) {
      await cliente.query("ROLLBACK");
      return res.status(200).json({
        success: true,
        message: "No hay productos inactivos para purgar",
        eliminados: 0,
        nombres: [],
      });
    }

    const idsInactivos = inactivosRes.rows.map((p) => p.id);

    // 2. Obtener presentaciones asociadas
    const presRes = await cliente.query(
      "SELECT id FROM presentaciones WHERE producto_id = ANY($1::bigint[])",
      [idsInactivos]
    );
    const idsPresentaciones = presRes.rows.map((pr) => pr.id);

    if (idsPresentaciones.length > 0) {
      await cliente.query(
        "DELETE FROM detalle_compras WHERE presentacion_id = ANY($1::bigint[])",
        [idsPresentaciones]
      );
      await cliente.query(
        "DELETE FROM detalle_ventas WHERE presentacion_id = ANY($1::bigint[])",
        [idsPresentaciones]
      );
      await cliente.query(
        "DELETE FROM presentaciones WHERE id = ANY($1::bigint[])",
        [idsPresentaciones]
      );
    }

    await cliente.query(
      "DELETE FROM movimientos_inventario WHERE producto_id = ANY($1::bigint[])",
      [idsInactivos]
    );

    await cliente.query(
      "DELETE FROM productos WHERE id = ANY($1::bigint[])",
      [idsInactivos]
    );

    await cliente.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: `Se eliminaron definitivamente ${idsInactivos.length} productos inactivos de la base de datos`,
      eliminados: idsInactivos.length,
      nombres: inactivosRes.rows.map((p) => p.nombre),
    });
  } catch (error) {
    await cliente.query("ROLLBACK");
    console.error("Error al purgar productos inactivos:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno al purgar los productos inactivos",
    });
  } finally {
    cliente.release();
  }
};

// GET /api/productos/codigo/:codigo
// Busca un producto por código de barras directamente en PostgreSQL
export const buscarProductoPorCodigo = async (req, res) => {
  try {
    const { codigo } = req.params;
    if (!codigo || typeof codigo !== "string") {
      return res.status(400).json({
        success: false,
        message: "Código de barras no válido",
      });
    }

    const codigoLimpio = codigo.trim();
    const resultado = await pool.query(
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
      [codigoLimpio]
    );

    if (resultado.rows.length === 0) {
      return res.status(404).json({
        success: false,
        encontrado: false,
        message: "No se encontró ningún producto con el código de barras especificado",
      });
    }

    const item = resultado.rows[0];
    const esActivo = Boolean(item.producto_activo && item.presentacion_activa);

    return res.status(200).json({
      success: true,
      encontrado: true,
      activo: esActivo,
      permitido_vender: esActivo && Number(item.stock_actual) > 0,
      data: {
        ...item,
        activo: esActivo,
        producto_activo: Boolean(item.producto_activo),
        presentacion_activa: Boolean(item.presentacion_activa),
      },
    });
  } catch (error) {
    console.error("Error al buscar producto por código:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno al buscar el producto",
    });
  }
};

// PATCH /api/productos/:id/reactivar
// Reactiva de manera controlada un producto y sus presentaciones comerciales.
// REGLA CRÍTICA: No reactiva indiscriminadamente presentaciones desactivadas de forma
// independiente, salvo decisión explícita del administrador (reactivar_todas_presentaciones = true
// o lista de presentaciones_ids específicas).
export const reactivarProducto = async (req, res) => {
  const cliente = await pool.connect();
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "El ID del producto no es válido",
      });
    }

    const {
      reactivar_todas_presentaciones = false,
      presentaciones_ids = null,
    } = req.body ?? {};

    await cliente.query("BEGIN");

    const prodRes = await cliente.query(
      `UPDATE productos
       SET activo = true
       WHERE id = $1
       RETURNING *`,
      [id]
    );

    if (prodRes.rowCount === 0) {
      await cliente.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Producto no encontrado",
      });
    }

    let presReactivadas = [];
    let mensaje = "Producto reactivado correctamente.";

    if (Array.isArray(presentaciones_ids) && presentaciones_ids.length > 0) {
      const idsValidos = presentaciones_ids
        .map(Number)
        .filter((n) => Number.isSafeInteger(n) && n > 0);

      if (idsValidos.length > 0) {
        const resPres = await cliente.query(
          `UPDATE presentaciones
           SET activo = true
           WHERE producto_id = $1 AND id = ANY($2::bigint[])
           RETURNING id, nombre, codigo_barras, activo`,
          [id, idsValidos]
        );
        presReactivadas = resPres.rows;
        mensaje = `Producto y ${presReactivadas.length} presentación(es) seleccionada(s) reactivadas correctamente.`;
      }
    } else if (reactivar_todas_presentaciones === true) {
      // Decisión explícita del administrador para reactivar todo el catálogo del producto
      const resPres = await cliente.query(
        `UPDATE presentaciones
         SET activo = true
         WHERE producto_id = $1
         RETURNING id, nombre, codigo_barras, activo`,
        [id]
      );
      presReactivadas = resPres.rows;
      mensaje = `Producto y todas sus ${presReactivadas.length} presentación(es) asociadas fueron reactivadas por decisión explícita.`;
    } else {
      // Modo seguro por defecto: se conserva el estado independiente de cada presentación
      const resPresActuales = await cliente.query(
        `SELECT id, nombre, codigo_barras, activo
         FROM presentaciones
         WHERE producto_id = $1
         ORDER BY id ASC`,
        [id]
      );
      presReactivadas = resPresActuales.rows;
      mensaje =
        "Producto reactivado correctamente. Las presentaciones conservaron su estado individual previo.";
    }

    await cliente.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: mensaje,
      data: {
        ...prodRes.rows[0],
        presentaciones: presReactivadas,
      },
    });
  } catch (error) {
    await cliente.query("ROLLBACK");
    console.error("Error al reactivar producto:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno al reactivar el producto",
    });
  } finally {
    cliente.release();
  }
};
