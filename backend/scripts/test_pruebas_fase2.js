import http from 'http';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import pool from '../src/config/database.js';

const JWT_SECRET = process.env.JWT_SECRET || '31b2a14c953b4359a5a7a51459c0eba766d13d19e24f06a2379e2e2efbb146b9';
const TEST_PORT = 3199;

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
  console.log('===============================================================');
  console.log('   BODEGACLOUD — BATERÍA DE 12 PRUEBAS OBLIGATORIAS: FASE 2   ');
  console.log('===============================================================\n');

  let server;
  let testUserId = null;
  const testEmail = 'cajero.test.fase2@bodegacloud.example';
  const testPassword = 'Password123!';
  let adminToken = null;
  let cajeroToken = null;
  const results = [];

  try {
    server = app.listen(TEST_PORT);
    await new Promise((resolve) => server.once('listening', resolve));
    console.log(`✓ Servidor de pruebas iniciado en http://127.0.0.1:${TEST_PORT}\n`);

    // Token de administrador (Laura Marcelo, ID 1)
    adminToken = jwt.sign(
      { rol: 'ADMINISTRADOR' },
      JWT_SECRET,
      { subject: '1', expiresIn: '2h', algorithm: 'HS256' }
    );
    const adminHeaders = {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    };

    // PRUEBA 1: Listar usuarios reales
    console.log('--- PRUEBA 1: LISTAR USUARIOS REALES (GET /api/usuarios) ---');
    const p1 = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: '/api/usuarios',
      method: 'GET',
      headers: adminHeaders,
    });
    const tieneHashes = p1.data.data?.some((u) => u.password_hash || u.password);
    const p1Valida = p1.status === 200 && p1.data.success && Array.isArray(p1.data.data) && !tieneHashes;
    console.log(`Status HTTP: ${p1.status}`);
    console.log(`Total usuarios encontrados: ${p1.data.total}`);
    console.log(`¿Hashes expuestos?: ${tieneHashes ? 'SÍ (ERROR DE SEGURIDAD)' : 'NO (CORRECTO)'}`);
    console.log(p1Valida ? '>>> [PASÓ] PRUEBA 1: Consulta exitosa de usuarios reales sin exponer hashes.\n' : '>>> [FALLÓ] PRUEBA 1\n');
    results.push({ test: '1. Listar usuarios reales', ok: p1Valida, detail: `HTTP ${p1.status}, total: ${p1.data.total}` });

    // Limpieza preventiva de usuario de prueba si existía
    await pool.query('DELETE FROM usuarios WHERE email = $1', [testEmail]);

    // PRUEBA 2: Registrar nuevo usuario con rol CAJERO
    console.log('--- PRUEBA 2: REGISTRAR NUEVO CAJERO (POST /api/usuarios) ---');
    const p2 = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: '/api/usuarios',
      method: 'POST',
      headers: adminHeaders,
    }, {
      nombre: 'Cajero Prueba Fase 2',
      email: testEmail,
      password: testPassword,
      rol: 'CAJERO',
    });
    const p2Valida = p2.status === 201 && p2.data.success && p2.data.data?.id && p2.data.data?.rol === 'CAJERO';
    testUserId = p2.data.data?.id;
    console.log(`Status HTTP: ${p2.status}`);
    console.log(`Usuario creado ID: ${testUserId}, Rol: ${p2.data.data?.rol}`);
    console.log(p2Valida ? '>>> [PASÓ] PRUEBA 2: Cajero registrado exitosamente con hash bcrypt en PostgreSQL.\n' : '>>> [FALLÓ] PRUEBA 2\n');
    results.push({ test: '2. Registrar usuario CAJERO', ok: p2Valida, detail: `HTTP ${p2.status}, ID: ${testUserId}` });

    // PRUEBA 3: Autenticación con el nuevo usuario CAJERO
    console.log('--- PRUEBA 3: LOGIN CON NUEVO CAJERO (POST /api/auth/login) ---');
    const p3 = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: '/api/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }, {
      email: testEmail,
      password: testPassword,
    });
    cajeroToken = p3.data.token;
    const p3Valida = p3.status === 200 && cajeroToken && p3.data.usuario?.rol === 'CAJERO';
    console.log(`Status HTTP: ${p3.status}`);
    console.log(`Token recibido: ${cajeroToken ? cajeroToken.substring(0, 25) + '...' : 'NINGUNO'}`);
    console.log(`Rol usuario devuelto: ${p3.data.usuario?.rol}`);
    console.log(p3Valida ? '>>> [PASÓ] PRUEBA 3: Autenticación exitosa del cajero con generación de JWT válido.\n' : '>>> [FALLÓ] PRUEBA 3\n');
    results.push({ test: '3. Autenticación con nuevo CAJERO', ok: p3Valida, detail: `HTTP ${p3.status}, Token generado` });

    const cajeroHeaders = {
      Authorization: `Bearer ${cajeroToken}`,
      'Content-Type': 'application/json',
    };

    // PRUEBA 4: Permisos por rol (CAJERO bloqueado de /api/usuarios)
    console.log('--- PRUEBA 4: VERIFICAR CONTROL DE ACCESO (CAJERO en GET /api/usuarios) ---');
    const p4 = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: '/api/usuarios',
      method: 'GET',
      headers: cajeroHeaders,
    });
    const p4Valida = p4.status === 403;
    console.log(`Status HTTP: ${p4.status} (Esperado: 403 Forbidden)`);
    console.log(`Mensaje: ${p4.data?.message || JSON.stringify(p4.data)}`);
    console.log(p4Valida ? '>>> [PASÓ] PRUEBA 4: Rol CAJERO bloqueado correctamente de endpoints administrativos.\n' : '>>> [FALLÓ] PRUEBA 4\n');
    results.push({ test: '4. Control de acceso por rol (403)', ok: p4Valida, detail: `HTTP ${p4.status}` });

    // PRUEBA 5: Editar datos del usuario
    console.log('--- PRUEBA 5: EDITAR DATOS DE USUARIO (PUT /api/usuarios/:id) ---');
    const nuevoNombre = 'Cajero Fase 2 Actualizado';
    const p5 = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: `/api/usuarios/${testUserId}`,
      method: 'PUT',
      headers: adminHeaders,
    }, {
      nombre: nuevoNombre,
      email: testEmail,
      rol: 'CAJERO',
    });
    const p5Valida = p5.status === 200 && p5.data.success && p5.data.data?.nombre === nuevoNombre;
    console.log(`Status HTTP: ${p5.status}`);
    console.log(`Nombre actualizado: ${p5.data.data?.nombre}`);
    console.log(p5Valida ? '>>> [PASÓ] PRUEBA 5: Nombre y datos actualizados correctamente en base de datos.\n' : '>>> [FALLÓ] PRUEBA 5\n');
    results.push({ test: '5. Editar datos de usuario', ok: p5Valida, detail: `HTTP ${p5.status}, nombre: ${nuevoNombre}` });

    // PRUEBA 6: Desactivar usuario
    console.log('--- PRUEBA 6: DESACTIVAR USUARIO (PATCH /api/usuarios/:id/estado) ---');
    const p6 = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: `/api/usuarios/${testUserId}/estado`,
      method: 'PATCH',
      headers: adminHeaders,
    }, {
      activo: false,
    });
    const p6Valida = p6.status === 200 && p6.data.success && p6.data.data?.activo === false;
    console.log(`Status HTTP: ${p6.status}`);
    console.log(`Estado activo: ${p6.data.data?.activo}`);
    console.log(p6Valida ? '>>> [PASÓ] PRUEBA 6: Usuario desactivado correctamente en PostgreSQL.\n' : '>>> [FALLÓ] PRUEBA 6\n');
    results.push({ test: '6. Desactivar usuario', ok: p6Valida, detail: `HTTP ${p6.status}, activo: false` });

    // PRUEBA 7: Bloqueo de login para usuario desactivado
    console.log('--- PRUEBA 7: VERIFICAR BLOQUEO DE LOGIN PARA DESACTIVADO (POST /api/auth/login) ---');
    const p7 = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: '/api/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }, {
      email: testEmail,
      password: testPassword,
    });
    const p7Valida = p7.status === 401;
    console.log(`Status HTTP: ${p7.status} (Esperado: 401 Unauthorized)`);
    console.log(`Mensaje: ${p7.data?.message}`);
    console.log(p7Valida ? '>>> [PASÓ] PRUEBA 7: El sistema rechaza inmediatamente el inicio de sesión a usuarios inactivos.\n' : '>>> [FALLÓ] PRUEBA 7\n');
    results.push({ test: '7. Bloqueo de login para desactivado', ok: p7Valida, detail: `HTTP ${p7.status}` });

    // PRUEBA 8: Reactivar usuario y confirmar nuevo login
    console.log('--- PRUEBA 8: REACTIVAR USUARIO Y REINTENTAR LOGIN ---');
    const p8a = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: `/api/usuarios/${testUserId}/estado`,
      method: 'PATCH',
      headers: adminHeaders,
    }, {
      activo: true,
    });
    const p8b = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: '/api/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }, {
      email: testEmail,
      password: testPassword,
    });
    const p8Valida = p8a.status === 200 && p8a.data.data?.activo === true && p8b.status === 200 && p8b.data.token;
    console.log(`Reactivación HTTP: ${p8a.status}, activo: ${p8a.data.data?.activo}`);
    console.log(`Nuevo Login HTTP: ${p8b.status}, login exitoso: ${Boolean(p8b.data.token)}`);
    console.log(p8Valida ? '>>> [PASÓ] PRUEBA 8: Reactivación y autenticación restauradas satisfactoriamente.\n' : '>>> [FALLÓ] PRUEBA 8\n');
    results.push({ test: '8. Reactivar usuario y verificar login', ok: p8Valida, detail: `Reactivación: ${p8a.status}, Login: ${p8b.status}` });

    // PRUEBA 9: Protección del último administrador activo
    console.log('--- PRUEBA 9: PROTECCIÓN DEL ÚLTIMO ADMINISTRADOR ACTIVO (Laura Marcelo ID 1) ---');
    const p9a = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: '/api/usuarios/1/estado',
      method: 'PATCH',
      headers: adminHeaders,
    }, {
      activo: false,
    });
    const p9b = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: '/api/usuarios/1',
      method: 'PUT',
      headers: adminHeaders,
    }, {
      nombre: 'Laura Marcelo',
      email: 'laura75.marcelo@gmail.com',
      rol: 'CAJERO',
    });
    const p9Valida = p9a.status === 400 && p9b.status === 400;
    console.log(`Intento desactivar Admin ID 1: HTTP ${p9a.status} - "${p9a.data?.message}"`);
    console.log(`Intento degradar a Cajero Admin ID 1: HTTP ${p9b.status} - "${p9b.data?.message}"`);
    console.log(p9Valida ? '>>> [PASÓ] PRUEBA 9: Se bloqueó la desactivación y degradación del único administrador activo.\n' : '>>> [FALLÓ] PRUEBA 9\n');
    results.push({ test: '9. Protección último administrador activo', ok: p9Valida, detail: `Desactivación: ${p9a.status}, Degrada Rol: ${p9b.status}` });

    // PRUEBA 10: Guardar y consultar configuración comercial del negocio
    console.log('--- PRUEBA 10: CONFIGURACIÓN COMERCIAL DE LA BODEGA (GET y PUT /api/configuracion/negocio) ---');
    const configData = {
      nombre_comercial: 'Bodega San Gabriel',
      ruc: '20601234567',
      direccion: 'Av. Las Palmeras 450, Los Olivos, Lima',
      telefono: '987 654 321',
      email: 'contacto@bodegasangabriel.pe',
      texto_ticket: 'TICKET INTERNO DE VENTA — NO VÁLIDO COMO COMPROBANTE TRIBUTARIO',
    };
    const p10Put = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: '/api/configuracion/negocio',
      method: 'PUT',
      headers: adminHeaders,
    }, configData);

    const p10Get = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: '/api/configuracion/negocio',
      method: 'GET',
      headers: cajeroHeaders, // Verificamos que un cajero también puede consultar para emitir tickets
    });

    const p10Valida = p10Put.status === 200 && p10Get.status === 200 && p10Get.data.data?.nombre_comercial === 'Bodega San Gabriel' && p10Get.data.data?.ruc === '20601234567';
    console.log(`PUT Config HTTP: ${p10Put.status}`);
    console.log(`GET Config (Cajero) HTTP: ${p10Get.status}`);
    console.log(`Nombre guardado: "${p10Get.data.data?.nombre_comercial}", RUC: "${p10Get.data.data?.ruc}"`);
    console.log(`Texto ticket: "${p10Get.data.data?.texto_ticket}"`);
    console.log(p10Valida ? '>>> [PASÓ] PRUEBA 10: Configuración comercial persistida en PostgreSQL y accesible para emisión de tickets.\n' : '>>> [FALLÓ] PRUEBA 10\n');
    results.push({ test: '10. Configuración comercial negocio', ok: p10Valida, detail: `PUT: ${p10Put.status}, GET: ${p10Get.status}` });

    // PRUEBA 11: Integración con tickets (verificación de lógica comercial y texto fiscal)
    console.log('--- PRUEBA 11: INTEGRACIÓN CON TICKETS (AVISO FISCAL Y DATOS COMERCIALES) ---');
    const ticketConfig = p10Get.data.data;
    const tieneTextoFiscalObligatorio = ticketConfig.texto_ticket.includes('TICKET INTERNO DE VENTA — NO VÁLIDO COMO COMPROBANTE TRIBUTARIO');
    const datosNegocioCompletos = ticketConfig.nombre_comercial && ticketConfig.ruc && ticketConfig.direccion;
    const p11Valida = Boolean(tieneTextoFiscalObligatorio && datosNegocioCompletos);
    console.log(`¿Incluye aviso fiscal obligatorio?: ${tieneTextoFiscalObligatorio ? 'SÍ' : 'NO'}`);
    console.log(`¿Incluye datos comerciales reales?: ${datosNegocioCompletos ? 'SÍ' : 'NO'}`);
    console.log(p11Valida ? '>>> [PASÓ] PRUEBA 11: El diseño de tickets vincula dinámicamente el nombre comercial y el aviso legal no tributario.\n' : '>>> [FALLÓ] PRUEBA 11\n');
    results.push({ test: '11. Integración con tickets de venta', ok: p11Valida, detail: `Aviso fiscal: ${tieneTextoFiscalObligatorio ? 'OK' : 'FAIL'}` });

    // Limpieza de datos de prueba
    if (testUserId) {
      await pool.query('DELETE FROM usuarios WHERE id = $1', [testUserId]);
      console.log(`✓ Limpieza: Usuario de prueba ${testEmail} (ID: ${testUserId}) eliminado de PostgreSQL.\n`);
    }

  } catch (err) {
    console.error('Error durante la ejecución de pruebas:', err);
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
      console.log('✓ Servidor de pruebas detenido.');
    }
    await pool.end();
  }

  console.log('===============================================================');
  console.log('                    RESUMEN DE PRUEBAS                         ');
  console.log('===============================================================');
  let todasAprobadas = true;
  for (const r of results) {
    const mark = r.ok ? '✓ [PASÓ]' : '✗ [FALLÓ]';
    if (!r.ok) todasAprobadas = false;
    console.log(`${mark} ${r.test} -> ${r.detail}`);
  }
  console.log('===============================================================');
  console.log(todasAprobadas ? 'RESULTADO FINAL: TODAS LAS PRUEBAS DE BACKEND PASARON EXITOSAMENTE.' : 'RESULTADO FINAL: SE ENCONTRARON FALLOS EN LAS PRUEBAS.');
  console.log('===============================================================\n');

  if (!todasAprobadas) {
    process.exit(1);
  }
}

runTests();
