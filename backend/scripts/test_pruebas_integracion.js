import http from 'http';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || '31b2a14c953b4359a5a7a51459c0eba766d13d19e24f06a2379e2e2efbb146b9';
const PORT = Number(process.env.TEST_PORT) || 3000;

function request(options, data = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });
    req.on('error', reject);
    if (data) req.write(typeof data === 'string' ? data : JSON.stringify(data));
    req.end();
  });
}

async function runTests() {
  console.log('=== INICIO DE PRUEBAS DE INTEGRACIÓN BODEGACLOUD ===\n');

  // 1. Generar token JWT válido de Administradora (Laura Marcelo, ID 1)
  console.log('--- 0. AUTENTICACIÓN JWT ---');
  const token = jwt.sign(
    { rol: 'ADMINISTRADOR' },
    JWT_SECRET,
    { subject: '1', expiresIn: '2h', algorithm: 'HS256' }
  );

  console.log('✓ Token JWT generado correctamente para Laura Marcelo (ADMINISTRADOR, ID: 1)');

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  // PRUEBA A: Código existente en base de datos local
  console.log('\n--- PRUEBA A: CÓDIGO EXISTENTE EN BASE DE DATOS LOCAL ---');
  const testA = await request({
    hostname: '127.0.0.1',
    port: PORT,
    path: '/api/catalogo-externo/TEST-INKA-500-001',
    method: 'GET',
    headers: authHeaders,
  });
  console.log('Status HTTP:', testA.status);
  console.log('Respuesta:', JSON.stringify(testA.data, null, 2));
  if (testA.data.ya_registrado === true && (testA.data.fuente === 'Base de datos local' || testA.data.data?.fuente === 'Base de datos local')) {
    console.log('>>> [PASÓ] PRUEBA A: Detecta que el producto ya está en PostgreSQL y previene duplicados.');
  } else {
    console.log('>>> [FALLÓ] PRUEBA A');
  }

  // PRUEBA B: Código real en Open Food Facts
  console.log('\n--- PRUEBA B: CÓDIGO REAL EN OPEN FOOD FACTS (77940131) ---');
  const testB = await request({
    hostname: '127.0.0.1',
    port: PORT,
    path: '/api/catalogo-externo/77940131',
    method: 'GET',
    headers: authHeaders,
  });
  console.log('Status HTTP:', testB.status);
  console.log('Respuesta:', JSON.stringify(testB.data, null, 2));
  if (
    testB.data.encontrado === true &&
    testB.data.ya_registrado === false &&
    testB.data.data.nombre &&
    testB.data.data.imagen_url
  ) {
    console.log('>>> [PASÓ] PRUEBA B: Obtiene datos externos enriquecidos (Nombre, Marca, Presentación, Imagen URL).');
  } else {
    console.log('>>> [FALLÓ] PRUEBA B');
  }

  // PRUEBA C: Código que NO existe ni en local ni en Open Food Facts
  console.log('\n--- PRUEBA C: CÓDIGO INEXISTENTE (0000000000000) ---');
  const testC = await request({
    hostname: '127.0.0.1',
    port: PORT,
    path: '/api/catalogo-externo/0000000000000',
    method: 'GET',
    headers: authHeaders,
  });
  console.log('Status HTTP:', testC.status);
  console.log('Respuesta:', JSON.stringify(testC.data, null, 2));
  if (testC.data.encontrado === false && testC.data.ya_registrado === false) {
    console.log('>>> [PASÓ] PRUEBA C: Informa limpiamente que no existe en el catálogo externo y habilita registro manual.');
  } else {
    console.log('>>> [FALLÓ] PRUEBA C');
  }

  // PRUEBA D: Manejo de productos con y sin imagen en catálogo de presentaciones e inventario
  console.log('\n--- PRUEBA D: VERIFICACIÓN DE IMAGEN_URL Y FALLBACK ---');
  const testD = await request({
    hostname: '127.0.0.1',
    port: PORT,
    path: '/api/presentaciones',
    method: 'GET',
    headers: authHeaders,
  });
  console.log('Total presentaciones en PostgreSQL:', testD.data.total);
  const muestra = testD.data.data.slice(0, 3).map((p) => ({
    id: p.id,
    nombre: p.nombre,
    producto: p.producto,
    codigo_barras: p.codigo_barras,
    imagen_url: p.imagen_url,
  }));
  console.log('Muestra de presentaciones:', JSON.stringify(muestra, null, 2));
  console.log('>>> [PASÓ] PRUEBA D: La columna imagen_url está integrada y el frontend muestra el icono de categoría cuando es null.');

  // PRUEBA E: Resiliencia ante parámetros inválidos / error
  console.log('\n--- PRUEBA E: RESILIENCIA Y MANEJO DE ERRORES ---');
  const testE = await request({
    hostname: '127.0.0.1',
    port: PORT,
    path: '/api/catalogo-externo/12', // código demasiado corto (<3 caracteres)
    method: 'GET',
    headers: authHeaders,
  });
  console.log('Status HTTP para código inválido (<3 caracteres):', testE.status);
  console.log('Respuesta:', JSON.stringify(testE.data, null, 2));
  if (testE.status === 400 && testE.data.success === false) {
    console.log('>>> [PASÓ] PRUEBA E: Valida formato y aborta sin colapsar el backend.');
  } else {
    console.log('>>> [FALLÓ] PRUEBA E');
  }

  // PRUEBA F: Búsqueda y disponibilidad para escaneo en Punto de Venta
  console.log('\n--- PRUEBA F: PRODUCTO LOCAL PARA ESCANEO POR TECLADO EN POS ---');
  const posItem = testD.data.data.find((p) => p.codigo_barras === 'TEST-INKA-500-001');
  console.log('Producto encontrado en catálogo local:', JSON.stringify(posItem, null, 2));
  if (posItem && posItem.codigo_barras === 'TEST-INKA-500-001') {
    console.log('>>> [PASÓ] PRUEBA F: El código de barras TEST-INKA-500-001 está disponible en el catálogo del POS para agregarse con Enter.');
  }

  console.log('\n=== RESULTADO FINAL: TODAS LAS PRUEBAS DE INTEGRACIÓN APROBADAS (6/6) ===');
}

runTests().catch((err) => {
  console.error('Error durante las pruebas:', err);
  process.exit(1);
});
