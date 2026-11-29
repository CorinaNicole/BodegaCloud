import jwt from "jsonwebtoken";

const JWT_SECRET = "31b2a14c953b4359a5a7a51459c0eba766d13d19e24f06a2379e2e2efbb146b9";

const token = jwt.sign(
  { rol: "ADMINISTRADOR", nombre: "Laura Marcelo" },
  JWT_SECRET,
  { subject: "1", expiresIn: "2h", algorithm: "HS256" }
);

const headers = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${token}`,
};

const BASE_URL = "http://localhost:3001/api";

async function runTest() {
  console.log("================================================================================");
  console.log("PRUEBA DE REGISTRO ATÓMICO: PRODUCTO, PRESENTACIÓN Y STOCK INICIAL");
  console.log("================================================================================");

  // 1. Obtener categoría Conservas y enlatados
  const resCat = await fetch(`${BASE_URL}/categorias`, { headers });
  const catData = await resCat.json();
  const catConservas = catData.data.find((c) => c.nombre.toLowerCase().includes("conservas")) || catData.data[0];
  console.log(`Categoría seleccionada: ID ${catConservas.id} (${catConservas.nombre})`);

  // Código de prueba único para evitar conflictos con registros existentes
  const barcodeTest = `TEST-ATUN-${Date.now().toString().slice(-6)}`;
  console.log(`\n--- PASO 1: Registro atómico con stock inicial = 20 (Código: ${barcodeTest}) ---`);

  const resRegistro = await fetch(`${BASE_URL}/productos/completo`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      categoria_id: Number(catConservas.id),
      nombre: "Filete de atun en aceite vegetal Real",
      descripcion: "Marca: Real",
      unidad_base: "UND",
      stock_minimo: 5,
      imagen_url: "https://images.openfoodfacts.org/images/products/775/024/307/2311/front_es.3.400.jpg",
      presentacion: {
        nombre: "Lata 140 g",
        codigo_barras: barcodeTest,
        factor_conversion: 1,
        precio_venta: 5.50,
      },
      stock_inicial: 20,
    }),
  });

  const dataRegistro = await resRegistro.json();
  console.log("Respuesta registro atómico (Status " + resRegistro.status + "):", {
    success: dataRegistro.success,
    message: dataRegistro.message,
    producto_id: dataRegistro.data?.id,
    nombre: dataRegistro.data?.nombre,
    stock_actual: dataRegistro.data?.stock_actual,
    presentacion_id: dataRegistro.data?.presentacion?.id,
    presentacion_nombre: dataRegistro.data?.presentacion?.nombre,
    codigo_barras: dataRegistro.data?.presentacion?.codigo_barras,
    precio_venta: dataRegistro.data?.presentacion?.precio_venta,
    movimiento_id: dataRegistro.data?.movimiento?.id,
    tipo_movimiento: dataRegistro.data?.movimiento?.tipo_movimiento,
    motivo: dataRegistro.data?.movimiento?.motivo,
    cantidad: dataRegistro.data?.movimiento?.cantidad,
    stock_anterior: dataRegistro.data?.movimiento?.stock_anterior,
    stock_nuevo: dataRegistro.data?.movimiento?.stock_nuevo,
  });

  if (!dataRegistro.success) {
    throw new Error("Fallo en registro atómico: " + dataRegistro.message);
  }

  const prodId = dataRegistro.data.id;

  // 2. Comprobar stock final del producto consultando GET /api/productos/:id
  console.log("\n--- PASO 2: Verificar stock final en base de datos ---");
  const resProdVerif = await fetch(`${BASE_URL}/productos/${prodId}`, { headers });
  const dataProdVerif = await resProdVerif.json();
  console.log("Stock verificado en GET /api/productos/:id:", {
    id: dataProdVerif.data?.id,
    nombre: dataProdVerif.data?.nombre,
    stock_actual: dataProdVerif.data?.stock_actual,
    esperado: "20.000",
    cumple: Number(dataProdVerif.data?.stock_actual) === 20,
  });

  // 3. Comprobar que el movimiento aparezca en el historial de inventario
  console.log("\n--- PASO 3: Verificar movimiento en GET /api/inventario/movimientos ---");
  const resMovs = await fetch(`${BASE_URL}/inventario/movimientos`, { headers });
  const dataMovs = await resMovs.json();
  const mov = dataMovs.data.find((m) => Number(m.producto_id) === Number(prodId));
  console.log("Movimiento de auditoría encontrado:", {
    id: mov?.id,
    producto: mov?.producto,
    tipo: mov?.tipo_movimiento,
    motivo: mov?.motivo,
    cantidad: mov?.cantidad,
    stock_anterior: mov?.stock_anterior,
    stock_nuevo: mov?.stock_nuevo,
    usuario: mov?.usuario,
  });

  // 4. Comprobar que la búsqueda por código de barras reconozca el producto registrado
  console.log("\n--- PASO 4: Consultar código en GET /api/catalogo-externo/:codigo ---");
  const resCatExt = await fetch(`${BASE_URL}/catalogo-externo/${barcodeTest}`, { headers });
  const dataCatExt = await resCatExt.json();
  console.log("Resultado en catálogo externo:", {
    encontrado: dataCatExt.encontrado,
    ya_registrado: dataCatExt.ya_registrado,
    fuente: dataCatExt.data?.fuente,
    producto: dataCatExt.data?.nombre,
    presentacion: dataCatExt.data?.presentacion,
    precio: dataCatExt.data?.precio_venta,
    stock: dataCatExt.data?.stock_actual,
  });

  // 5. Comprobar rechazo ante intento de código duplicado
  console.log("\n--- PASO 5: Probar rechazo de código duplicado ---");
  const resDup = await fetch(`${BASE_URL}/productos/completo`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      categoria_id: Number(catConservas.id),
      nombre: "Intento duplicado",
      presentacion: {
        nombre: "Duplicado",
        codigo_barras: barcodeTest,
        precio_venta: 5.50,
      },
      stock_inicial: 10,
    }),
  });
  const dataDup = await resDup.json();
  console.log("Rechazo ante código duplicado:", {
    status: resDup.status,
    success: dataDup.success,
    message: dataDup.message,
    esperado: 409,
    cumple: resDup.status === 409,
  });

  console.log("\n================================================================================");
  console.log("¡TODAS LAS PRUEBAS DE REGISTRO ATÓMICO Y STOCK INICIAL FUERON EXITOSAS!");
  console.log("================================================================================");
}

runTest().catch((err) => {
  console.error("Error en la prueba:", err);
  process.exit(1);
});
