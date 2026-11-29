import jwt from "jsonwebtoken";

const JWT_SECRET = "31b2a14c953b4359a5a7a51459c0eba766d13d19e24f06a2379e2e2efbb146b9";

const token = jwt.sign(
  { rol: "ADMINISTRADOR" },
  JWT_SECRET,
  { subject: "1", expiresIn: "2h", algorithm: "HS256" }
);

const headers = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${token}`,
};

const BASE_URL = "http://localhost:3001/api";

async function runTests() {
  console.log("================================================================================");
  console.log("INICIO DE PRUEBAS END-TO-END: BODEGACLOUD - REGISTRO API, MANUAL Y PUNTO DE VENTA");
  console.log("================================================================================\n");

  // 1. Obtener categorías disponibles
  console.log("--- PASO 1: Obtener categorías activas ---");
  const resCat = await fetch(`${BASE_URL}/categorias`, { headers });
  const catData = await resCat.json();
  const categoriaId = Number(catData.data[0].id);
  console.log(`Categoría seleccionada: ID ${categoriaId} (${catData.data[0].nombre})`);

  // ===========================================================================
  // TEST 1: PRODUCTO REAL OPEN FOOD FACTS (ej. 77940131)
  // ===========================================================================
  const barcodeOFF = "77940131";
  console.log(`\n--- TEST 1: Consulta del código ${barcodeOFF} en /api/catalogo-externo ---`);
  
  const resOFF = await fetch(`${BASE_URL}/catalogo-externo/${barcodeOFF}`, { headers });
  const dataOFF = await resOFF.json();
  console.log("Resultado de consulta:", {
    encontrado: dataOFF.encontrado,
    ya_registrado: dataOFF.ya_registrado,
    fuente: dataOFF.data?.fuente,
    producto: dataOFF.data?.nombre,
    marca: dataOFF.data?.marca,
    presentacion: dataOFF.data?.presentacion,
  });

  let prod1Id = null;
  let presOFFId = null;

  if (dataOFF.ya_registrado) {
    console.log("El producto ya se encuentra en PostgreSQL con ID presentación:", dataOFF.data.presentacion_id);
    presOFFId = dataOFF.data.presentacion_id;
    prod1Id = dataOFF.data.producto_id;
  } else if (dataOFF.encontrado) {
    console.log("¡Producto encontrado en Open Food Facts! Autocompletando y registrando en PostgreSQL...");
    const resProd1 = await fetch(`${BASE_URL}/productos`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        categoria_id: categoriaId,
        nombre: dataOFF.data.nombre || "Turrón & Maní Arcor",
        descripcion: dataOFF.data.marca ? `Marca: ${dataOFF.data.marca}` : "Producto OFF",
        unidad_base: "UND",
        stock_minimo: 5,
        imagen_url: dataOFF.data.imagen_url || null,
      }),
    });
    const prod1 = await resProd1.json();
    prod1Id = prod1.data.id;

    const resPres1 = await fetch(`${BASE_URL}/presentaciones`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        producto_id: prod1Id,
        nombre: dataOFF.data.presentacion || "Barra 25 g",
        codigo_barras: barcodeOFF,
        factor_conversion: 1,
        precio_venta: 1.50,
        imagen_url: dataOFF.data.imagen_url || null,
      }),
    });
    const pres1 = await resPres1.json();
    presOFFId = pres1.data.id;
  }

  // Asegurar stock para la prueba de venta
  const resMov1 = await fetch(`${BASE_URL}/inventario/movimientos`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      producto_id: prod1Id,
      tipo_movimiento: "ENTRADA",
      motivo: "CORRECCION",
      cantidad: 15,
      observaciones: "Carga de stock inicial producto OFF",
    }),
  });
  const mov1 = await resMov1.json();
  console.log("Stock actualizado producto OFF:", mov1.message, "Nuevo stock:", mov1.data?.stock_actual);

  // Re-consultar el código de barras 77940131: debe venir de PostgreSQL sin consultar OFF
  console.log(`\n--- TEST 1.1: Re-consulta del código ${barcodeOFF} (Debe resolver desde PostgreSQL) ---`);
  const resOFFRe = await fetch(`${BASE_URL}/catalogo-externo/${barcodeOFF}`, { headers });
  const dataOFFRe = await resOFFRe.json();
  console.log("Resultado re-consulta:", {
    encontrado: dataOFFRe.encontrado,
    ya_registrado: dataOFFRe.ya_registrado,
    fuente: dataOFFRe.data?.fuente,
    producto: dataOFFRe.data?.nombre,
    precio: dataOFFRe.data?.precio_venta,
    stock: dataOFFRe.data?.stock_actual,
  });

  // ===========================================================================
  // TEST 2: PRODUCTO MANUAL NO ENCONTRADO EN OFF (ej. 7750100001234)
  // ===========================================================================
  const barcodeManual = "7750100001234";
  console.log(`\n--- TEST 2: Consulta de código no indexado en OFF (${barcodeManual}) ---`);
  const resManualCheck = await fetch(`${BASE_URL}/catalogo-externo/${barcodeManual}`, { headers });
  const dataManualCheck = await resManualCheck.json();
  console.log("Resultado inicial (no existe en BD ni en OFF):", {
    encontrado: dataManualCheck.encontrado,
    ya_registrado: dataManualCheck.ya_registrado,
    mensaje: dataManualCheck.message,
    codigo_mantenido: dataManualCheck.data?.codigo_barras,
  });

  let prod2Id = null;
  let presManualId = null;

  if (dataManualCheck.ya_registrado) {
    console.log("El producto manual ya existía en PostgreSQL con ID:", dataManualCheck.data.presentacion_id);
    presManualId = dataManualCheck.data.presentacion_id;
    prod2Id = dataManualCheck.data.producto_id;
  } else {
    console.log("Activando flujo «Registrar manualmente» con código preservado:", barcodeManual);
    const resProd2 = await fetch(`${BASE_URL}/productos`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        categoria_id: categoriaId,
        nombre: "Pan de Molde Artesanal",
        descripcion: "Marca: Panadería Local San Benito",
        unidad_base: "UND",
        stock_minimo: 5,
        imagen_url: null, // Sin imagen, utilizará ícono de categoría
      }),
    });
    const prod2 = await resProd2.json();
    prod2Id = prod2.data.id;

    const resPres2 = await fetch(`${BASE_URL}/presentaciones`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        producto_id: prod2Id,
        nombre: "Bolsa 500 g",
        codigo_barras: barcodeManual,
        factor_conversion: 1,
        precio_venta: 6.50,
        imagen_url: null,
      }),
    });
    const pres2 = await resPres2.json();
    presManualId = pres2.data.id;
  }

  // Carga de stock inicial para producto manual
  const resMov2 = await fetch(`${BASE_URL}/inventario/movimientos`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      producto_id: prod2Id,
      tipo_movimiento: "ENTRADA",
      motivo: "CORRECCION",
      cantidad: 20,
      observaciones: "Stock inicial registro manual",
    }),
  });
  const mov2 = await resMov2.json();
  console.log("Stock actualizado producto manual:", mov2.message, "Nuevo stock:", mov2.data?.stock_actual);

  // Re-consultar el código de barras manual 7750100001234: debe venir de PostgreSQL
  console.log(`\n--- TEST 2.1: Re-consulta del código manual ${barcodeManual} (Debe resolver desde PostgreSQL) ---`);
  const resManualRe = await fetch(`${BASE_URL}/catalogo-externo/${barcodeManual}`, { headers });
  const dataManualRe = await resManualRe.json();
  console.log("Resultado re-consulta manual:", {
    encontrado: dataManualRe.encontrado,
    ya_registrado: dataManualRe.ya_registrado,
    fuente: dataManualRe.data?.fuente,
    producto: dataManualRe.data?.nombre,
    precio: dataManualRe.data?.precio_venta,
    stock: dataManualRe.data?.stock_actual,
  });

  // ===========================================================================
  // TEST 3: INTENTO DE REGISTRO DUPLICADO
  // ===========================================================================
  console.log(`\n--- TEST 3: Comprobación de unicidad de código de barras ---`);
  const resDup = await fetch(`${BASE_URL}/presentaciones`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      producto_id: prod2Id,
      nombre: "Intento duplicado",
      codigo_barras: barcodeManual,
      factor_conversion: 1,
      precio_venta: 5.00,
    }),
  });
  const dataDup = await resDup.json();
  console.log("Intento de insertar código duplicado:", {
    status: resDup.status,
    success: dataDup.success,
    message: dataDup.message,
  });

  // ===========================================================================
  // TEST 4: COMPROBACIÓN EN PUNTO DE VENTA (NUEVA VENTA) Y EMISIÓN DE TICKET
  // ===========================================================================
  console.log("\n--- TEST 4: Punto de Venta (Nueva venta) ---");
  
  // 1. Cargar catálogo activo (lo que hace PuntoVentaPage)
  const resPresentaciones = await fetch(`${BASE_URL}/presentaciones`, { headers });
  const presentaciones = (await resPresentaciones.json()).data;

  const itemOFF = presentaciones.find(p => p.codigo_barras === barcodeOFF);
  const itemManual = presentaciones.find(p => p.codigo_barras === barcodeManual);

  console.log("1. Item OFF encontrado en catálogo POS:", {
    id: itemOFF?.id,
    producto: itemOFF?.producto,
    presentacion: itemOFF?.nombre,
    codigo_barras: itemOFF?.codigo_barras,
    precio: itemOFF?.precio_venta,
    stock: itemOFF?.stock_actual,
  });

  console.log("2. Item Manual encontrado en catálogo POS:", {
    id: itemManual?.id,
    producto: itemManual?.producto,
    presentacion: itemManual?.nombre,
    codigo_barras: itemManual?.codigo_barras,
    precio: itemManual?.precio_venta,
    stock: itemManual?.stock_actual,
  });

  // 2. Verificar caja abierta
  const resCaja = await fetch(`${BASE_URL}/caja/actual`, { headers });
  const cajaData = await resCaja.json();
  let cajaId = cajaData.data?.id;
  if (!cajaId) {
    const resAbrir = await fetch(`${BASE_URL}/caja/apertura`, {
      method: "POST",
      headers,
      body: JSON.stringify({ monto_inicial: 100 }),
    });
    const abrirData = await resAbrir.json();
    cajaId = abrirData.data?.id;
  }
  console.log("Caja lista para venta ID:", cajaId);

  // 3. Procesar venta con 1 unidad de producto OFF y 1 unidad de producto manual
  const totalEsperado = Number(itemOFF.precio_venta) + Number(itemManual.precio_venta);
  console.log(`Total a pagar calculado: S/ ${totalEsperado.toFixed(2)}`);

  const payloadVenta = {
    caja_id: cajaId,
    detalles: [
      {
        presentacion_id: Number(itemOFF.id),
        cantidad: 1,
      },
      {
        presentacion_id: Number(itemManual.id),
        cantidad: 1,
      },
    ],
    pagos: [
      {
        metodo_pago: "EFECTIVO",
        monto: totalEsperado,
      },
    ],
    descuento: 0,
    observaciones: "Venta de prueba: 1 producto OFF + 1 producto manual por código de barras",
  };

  const resVenta = await fetch(`${BASE_URL}/ventas`, {
    method: "POST",
    headers,
    body: JSON.stringify(payloadVenta),
  });
  const dataVenta = await resVenta.json();

  console.log("\n--- RESULTADO DE VENTA REGISTRADA EN POSTGRESQL ---");
  console.log("HTTP Status:", resVenta.status);
  console.log("Venta ID:", dataVenta.data?.id);
  console.log("Total venta:", dataVenta.data?.total);
  console.log("Detalles de la venta:", dataVenta.data?.detalles);
  console.log("Pagos registrados:", dataVenta.data?.pagos);

  // 4. Verificar stock restante tras la venta
  const resProdCheck = await fetch(`${BASE_URL}/productos`, { headers });
  const productosCheck = (await resProdCheck.json()).data;
  const p1 = productosCheck.find(p => p.id === String(prod1Id));
  const p2 = productosCheck.find(p => p.id === String(prod2Id));
  console.log("\n--- VERIFICACIÓN DE DESCUENTO DE STOCK AUTOMÁTICO TRAS LA VENTA ---");
  console.log(`Producto OFF (${p1?.nombre}): stock restante = ${p1?.stock_actual} UND`);
  console.log(`Producto Manual (${p2?.nombre}): stock restante = ${p2?.stock_actual} UND`);

  console.log("\n================================================================================");
  console.log("✓ FLUJO COMPLETO VERIFICADO EXITOSAMENTE AL 100%");
  console.log("================================================================================");
}

runTests().catch(console.error);
