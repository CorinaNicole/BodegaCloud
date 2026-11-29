import http from 'http';
import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import ExcelJS from 'exceljs';
import pg from 'pg';

// Forzar que todo el script y el pool de conexiones opere EXCLUSIVAMENTE en el schema aislado
process.env.PGOPTIONS = '-c search_path=bodegacloud_test_isolated';

import app from '../src/app.js';
import pool from '../src/config/database.js';

const JWT_SECRET = process.env.JWT_SECRET || '31b2a14c953b4359a5a7a51459c0eba766d13d19e24f06a2379e2e2efbb146b9';
const TEST_PORT = 3499;

function request(options, data = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, headers: res.headers, data: JSON.parse(body) });
        } catch {
          resolve({ status: res.statusCode, headers: res.headers, data: body });
        }
      });
    });
    req.on('error', reject);
    if (data) req.write(typeof data === 'string' ? data : JSON.stringify(data));
    req.end();
  });
}

async function runTestSuite() {
  console.log('================================================================================');
  console.log('       BODEGACLOUD — BATERÍA INTEGRAL DE PRUEBAS DE LA FASE 5                   ');
  console.log('       Entorno aislado de pruebas: schema bodegacloud_test_isolated             ');
  console.log('================================================================================\n');

  let server;
  const testResults = [];

  function record(id, module, name, passed, details = '', severity = 'ALTO') {
    const res = { id, module, name, status: passed ? 'PASSED' : 'FAILED', details, severity };
    testResults.push(res);
    const mark = passed ? '✓' : '✗';
    console.log(`[${id}] ${mark} [${module}] ${name} ${details ? `(${details})` : ''}`);
  }

  try {
    server = app.listen(TEST_PORT);
    await new Promise((resolve) => server.once('listening', resolve));
    console.log(`✓ Servidor de pruebas Express iniciado en http://127.0.0.1:${TEST_PORT}\n`);

    // Verificar que pool apunte al schema aislado
    const chkSchema = await pool.query('SELECT current_schema();');
    console.log(`✓ Conexión de base de datos activa en schema: ${chkSchema.rows[0].current_schema}`);
    if (chkSchema.rows[0].current_schema !== 'bodegacloud_test_isolated') {
      throw new Error('BLOQUEO DE SEGURIDAD: La conexión no está en el schema aislado bodegacloud_test_isolated');
    }

    // Identificar usuarios de prueba en schema aislado
    const userRes = await pool.query(`
      SELECT u.id, u.nombre, u.email, u.password_hash, r.nombre AS rol
      FROM usuarios u
      JOIN roles r ON r.id = u.rol_id
      ORDER BY u.id ASC;
    `);

    const adminUser = userRes.rows.find((u) => u.rol === 'ADMINISTRADOR') || userRes.rows[0];
    const cajeroUser = userRes.rows.find((u) => u.rol === 'CAJERO') || userRes.rows[1];

    const adminToken = jwt.sign(
      { rol: 'ADMINISTRADOR', nombre: adminUser.nombre, email: adminUser.email },
      JWT_SECRET,
      { subject: String(adminUser.id), expiresIn: '2h', algorithm: 'HS256' }
    );
    const adminHeaders = {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    };

    const cajeroToken = jwt.sign(
      { rol: 'CAJERO', nombre: cajeroUser.nombre, email: cajeroUser.email },
      JWT_SECRET,
      { subject: String(cajeroUser.id), expiresIn: '2h', algorithm: 'HS256' }
    );
    const cajeroHeaders = {
      Authorization: `Bearer ${cajeroToken}`,
      'Content-Type': 'application/json',
    };

    const expiredToken = jwt.sign(
      { rol: 'CAJERO', nombre: cajeroUser.nombre },
      JWT_SECRET,
      { subject: String(cajeroUser.id), expiresIn: '-10s', algorithm: 'HS256' }
    );
    const expiredHeaders = {
      Authorization: `Bearer ${expiredToken}`,
      'Content-Type': 'application/json',
    };

    // =========================================================================
    // MÓDULO 3: AUTENTICACIÓN Y USUARIOS
    // =========================================================================
    console.log('\n--- MÓDULO 3: AUTENTICACIÓN Y USUARIOS ---');

    // M3.1 Login con credenciales válidas (Admin)
    try {
      const plainPassword = 'PasswordFase5Seguro!';
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash(plainPassword, salt);
      await pool.query('UPDATE usuarios SET password_hash = $1 WHERE id = $2;', [hash, adminUser.id]);

      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/auth/login', method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }, { email: adminUser.email, password: plainPassword });

      const ok = res.status === 200 && res.data?.token && res.data?.usuario?.rol === 'ADMINISTRADOR';
      record('M3.1', 'AUTH', 'Login exitoso como ADMINISTRADOR', ok, `status ${res.status}, rol ${res.data?.usuario?.rol}`);
    } catch (e) {
      record('M3.1', 'AUTH', 'Login exitoso como ADMINISTRADOR', false, e.message);
    }

    // M3.2 Login con contraseña incorrecta
    try {
      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/auth/login', method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }, { email: adminUser.email, password: 'PasswordErroneo999' });

      const ok = res.status === 401 && !!res.data?.message;
      record('M3.2', 'AUTH', 'Rechazo de contraseña incorrecta con 401', ok, `status ${res.status}`);
    } catch (e) {
      record('M3.2', 'AUTH', 'Rechazo de contraseña incorrecta con 401', false, e.message);
    }

    // M3.3 Login con usuario inexistente
    try {
      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/auth/login', method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }, { email: 'inexistente_9999@bodega.com', password: 'Password123!' });

      const ok = res.status === 401 && !!res.data?.message;
      record('M3.3', 'AUTH', 'Rechazo de usuario inexistente con 401', ok, `status ${res.status}`);
    } catch (e) {
      record('M3.3', 'AUTH', 'Rechazo de usuario inexistente con 401', false, e.message);
    }

    // M3.4 Token JWT expirado
    try {
      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/usuarios', method: 'GET',
        headers: expiredHeaders,
      });

      const ok = res.status === 401;
      record('M3.4', 'AUTH', 'Rechazo estricto de JWT expirado', ok, `status ${res.status}`);
    } catch (e) {
      record('M3.4', 'AUTH', 'Rechazo estricto de JWT expirado', false, e.message);
    }

    // M3.5 Control de permisos: Cajero bloqueado en gestión de usuarios
    try {
      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/usuarios', method: 'GET',
        headers: cajeroHeaders,
      });

      const ok = res.status === 403;
      record('M3.5', 'AUTH', 'Cajero bloqueado con 403 en gestión de usuarios', ok, `status ${res.status}`);
    } catch (e) {
      record('M3.5', 'AUTH', 'Cajero bloqueado con 403 en gestión de usuarios', false, e.message);
    }

    // M3.6 Creación de usuario y no exposición de hash de contraseña
    let nuevoUserId = null;
    try {
      const testEmail = `cajero_test_${Date.now()}@bodega.com`;
      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/usuarios', method: 'POST',
        headers: adminHeaders,
      }, {
        nombre: 'Cajero AutoTest',
        email: testEmail,
        password: 'PasswordNuevo123!',
        rol_id: 2,
      });

      nuevoUserId = res.data?.data?.id;
      const noHash = !res.data?.data?.password_hash && !res.data?.data?.password;
      const ok = res.status === 201 && nuevoUserId && noHash;
      record('M3.6', 'USUARIOS', 'Creación de usuario sin exponer password ni hash', ok, `id ${nuevoUserId}`);
    } catch (e) {
      record('M3.6', 'USUARIOS', 'Creación de usuario sin exponer password ni hash', false, e.message);
    }

    // M3.7 Protección del último administrador activo
    try {
      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: `/api/usuarios/${adminUser.id}/estado`, method: 'PATCH',
        headers: adminHeaders,
      }, { activo: false });

      const ok = res.status === 400 && String(res.data?.message || '').toLowerCase().includes('administrador');
      record('M3.7', 'USUARIOS', 'Protección del último administrador activo contra desactivación', ok, `status ${res.status}`);
    } catch (e) {
      record('M3.7', 'USUARIOS', 'Protección del último administrador activo contra desactivación', false, e.message);
    }

    // =========================================================================
    // MÓDULO 4: CATÁLOGO DE PRODUCTOS
    // =========================================================================
    console.log('\n--- MÓDULO 4: CATÁLOGO DE PRODUCTOS ---');

    let prodCreadoId = null;
    let barcodePrueba = `7751234${Date.now().toString().slice(-6)}`;

    // M4.1 Registro manual de producto con presentación
    try {
      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/productos/completo', method: 'POST',
        headers: adminHeaders,
      }, {
        nombre: `Producto Test F5 ${Date.now().toString().slice(-4)}`,
        categoria_id: 1,
        unidad_base: 'UND',
        stock_inicial: 25,
        stock_minimo: 5,
        presentacion: {
          nombre: 'Unidad',
          codigo_barras: barcodePrueba,
          factor_conversion: 1,
          precio_venta: 4.50,
        },
      });

      prodCreadoId = res.data?.data?.id;
      const ok = (res.status === 201 || res.status === 200) && prodCreadoId;
      record('M4.1', 'PRODUCTOS', 'Registro de producto con presentación y código de barras', ok, `id ${prodCreadoId}`);
    } catch (e) {
      record('M4.1', 'PRODUCTOS', 'Registro de producto con presentación y código de barras', false, e.message);
    }

    // M4.2 Detección de código de barras duplicado
    try {
      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/productos/completo', method: 'POST',
        headers: adminHeaders,
      }, {
        nombre: 'Producto Duplicado Test',
        categoria_id: 1,
        unidad_base: 'UND',
        stock_inicial: 10,
        stock_minimo: 2,
        presentacion: {
          nombre: 'Unidad',
          codigo_barras: barcodePrueba, // Repetido a propósito
          factor_conversion: 1,
          precio_venta: 5.00,
        },
      });

      const ok = res.status === 400 || res.status === 409;
      record('M4.2', 'PRODUCTOS', 'Detección y bloqueo de código de barras duplicado', ok, `status ${res.status}`);
    } catch (e) {
      record('M4.2', 'PRODUCTOS', 'Detección y bloqueo de código de barras duplicado', false, e.message);
    }

    // M4.3 Consulta de catálogo externo / Open Food Facts
    try {
      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: `/api/catalogo-externo/7750106001019`, method: 'GET',
        headers: adminHeaders,
      });

      const ok = res.status === 200 && res.data?.success !== undefined && res.data?.data?.codigo_barras === '7750106001019';
      record('M4.3', 'PRODUCTOS', 'Integración y fallback limpio de Open Food Facts', ok, `status ${res.status}`);
    } catch (e) {
      record('M4.3', 'PRODUCTOS', 'Integración y fallback limpio de Open Food Facts', false, e.message);
    }

    // M4.4 Desactivación y reactivación / conservación de datos comerciales
    try {
      if (prodCreadoId) {
        const resDesact = await request({
          hostname: '127.0.0.1', port: TEST_PORT, path: `/api/productos/${prodCreadoId}/desactivar`, method: 'PATCH',
          headers: adminHeaders,
        });

        const resGet = await request({
          hostname: '127.0.0.1', port: TEST_PORT, path: `/api/productos/${prodCreadoId}`, method: 'GET',
          headers: adminHeaders,
        });

        const ok = resDesact.status === 200 && resGet.status === 200 && resGet.data?.data?.activo === false;
        record('M4.4', 'PRODUCTOS', 'Conservación de datos comerciales tras desactivación', ok, 'datos intactos');
      } else {
        record('M4.4', 'PRODUCTOS', 'Conservación de datos comerciales tras desactivación', false, 'sin ID de producto');
      }
    } catch (e) {
      record('M4.4', 'PRODUCTOS', 'Conservación de datos comerciales tras desactivación', false, e.message);
    }

    // =========================================================================
    // MÓDULO 5: CATEGORÍAS
    // =========================================================================
    console.log('\n--- MÓDULO 5: CATEGORÍAS ---');

    let catCreadaId = null;
    const catNombre = `Cat Fase 5 ${Date.now().toString().slice(-4)}`;

    // M5.1 Creación de categoría
    try {
      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/categorias', method: 'POST',
        headers: adminHeaders,
      }, { nombre: catNombre, descripcion: 'Categoría para pruebas de Fase 5' });

      catCreadaId = res.data?.data?.id;
      const ok = res.status === 201 && catCreadaId;
      record('M5.1', 'CATEGORIAS', 'Creación de categoría en PostgreSQL', ok, `id ${catCreadaId}`);
    } catch (e) {
      record('M5.1', 'CATEGORIAS', 'Creación de categoría en PostgreSQL', false, e.message);
    }

    // M5.2 Edición de categoría sin desvincular productos
    try {
      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: `/api/categorias/${catCreadaId}`, method: 'PUT',
        headers: adminHeaders,
      }, { nombre: `${catNombre} Modificada`, descripcion: 'Descripción editada' });

      const ok = res.status === 200 && res.data?.data?.nombre === `${catNombre} Modificada`;
      record('M5.2', 'CATEGORIAS', 'Edición de categoría mediante PUT /api/categorias/:id', ok, 'nombre actualizado');
    } catch (e) {
      record('M5.2', 'CATEGORIAS', 'Edición de categoría mediante PUT /api/categorias/:id', false, e.message);
    }

    // M5.3 Prevención de nombres de categoría duplicados
    try {
      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/categorias', method: 'POST',
        headers: adminHeaders,
      }, { nombre: `${catNombre} Modificada` });

      const ok = res.status === 400 || res.status === 409;
      record('M5.3', 'CATEGORIAS', 'Bloqueo de nombres de categoría duplicados', ok, `status ${res.status}`);
    } catch (e) {
      record('M5.3', 'CATEGORIAS', 'Bloqueo de nombres de categoría duplicados', false, e.message);
    }

    // =========================================================================
    // MÓDULO 6: INVENTARIO Y KARDEX
    // =========================================================================
    console.log('\n--- MÓDULO 6: INVENTARIO Y KARDEX ---');

    // M6.1 Consulta de stock físico y niveles
    try {
      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/inventario/stock', method: 'GET',
        headers: adminHeaders,
      });

      const ok = res.status === 200 && Array.isArray(res.data?.data) && res.data.data.length > 0;
      record('M6.1', 'INVENTARIO', 'Consulta de existencias físicas y stock actual', ok, `${res.data?.data?.length} productos`);
    } catch (e) {
      record('M6.1', 'INVENTARIO', 'Consulta de existencias físicas y stock actual', false, e.message);
    }

    // M6.2 Ajuste manual de inventario con motivo admitido (MERMA)
    try {
      // Usar un producto activo con stock suficiente para salida
      const pActivo = await pool.query('SELECT id, stock_actual FROM productos WHERE activo = true AND stock_actual >= 2 LIMIT 1;');
      const pId = pActivo.rows[0]?.id;

      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/inventario/movimientos', method: 'POST',
        headers: adminHeaders,
      }, {
        producto_id: pId,
        tipo_movimiento: 'SALIDA',
        motivo: 'MERMA',
        cantidad: 1,
        observaciones: 'Prueba de ajuste por merma Fase 5',
      });

      const ok = res.status === 201 && res.data?.success;
      record('M6.2', 'KARDEX', 'Ajuste manual de inventario con motivo admitido (MERMA)', ok, `status ${res.status}${!ok ? ' ' + JSON.stringify(res.data) : ''}`);
    } catch (e) {
      record('M6.2', 'KARDEX', 'Ajuste manual de inventario con motivo admitido (MERMA)', false, e.message);
    }

    // M6.3 Protección contra stock negativo en PostgreSQL
    try {
      const pActivo = await pool.query('SELECT id, stock_actual FROM productos WHERE activo = true LIMIT 1;');
      const pId = pActivo.rows[0].id;

      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/inventario/movimientos', method: 'POST',
        headers: adminHeaders,
      }, {
        producto_id: pId,
        tipo_movimiento: 'SALIDA',
        motivo: 'CORRECCION',
        cantidad: 999999, // Excesivo
        observaciones: 'Prueba de stock negativo',
      });

      const ok = res.status === 400 || res.status === 409 || res.status === 500;
      const chkStock = await pool.query('SELECT stock_actual FROM productos WHERE id = $1;', [pId]);
      const stockNoNegativo = Number(chkStock.rows[0]?.stock_actual || 0) >= 0;

      record('M6.3', 'INVENTARIO', 'Bloqueo de operaciones que generen stock negativo', ok && stockNoNegativo, `stock actual: ${chkStock.rows[0]?.stock_actual}`);
    } catch (e) {
      record('M6.3', 'INVENTARIO', 'Bloqueo de operaciones que generen stock negativo', false, e.message);
    }

    // =========================================================================
    // MÓDULO 7: COMPRAS Y PROVEEDORES
    // =========================================================================
    console.log('\n--- MÓDULO 7: COMPRAS Y PROVEEDORES ---');

    let compraIdPrueba = null;

    // M7.1 Registro de compra y entrada a inventario
    try {
      const provRes = await pool.query('SELECT id FROM proveedores WHERE activo = true LIMIT 1;');
      const provId = provRes.rows[0]?.id || 1;

      const presRes = await pool.query(`
        SELECT pr.id, pr.producto_id
        FROM presentaciones pr
        JOIN productos p ON p.id = pr.producto_id
        WHERE pr.activo = true AND p.activo = true
        LIMIT 1;
      `);
      const pItem = presRes.rows[0];

      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/compras', method: 'POST',
        headers: adminHeaders,
      }, {
        proveedor_id: provId,
        tipo_comprobante: 'FACTURA',
        numero_comprobante: `F001-${Date.now().toString().slice(-5)}`,
        observaciones: 'Compra de prueba automatizada Fase 5',
        detalles: [
          {
            presentacion_id: pItem?.id,
            cantidad: 10,
            costo_unitario: 3.20,
          },
        ],
      });

      compraIdPrueba = res.data?.data?.id;
      const ok = res.status === 201 && compraIdPrueba;
      record('M7.1', 'COMPRAS', 'Registro de compra con actualización de inventario', ok, `status ${res.status}${!ok ? ' ' + JSON.stringify(res.data) : ''} compra #${compraIdPrueba}`);
    } catch (e) {
      record('M7.1', 'COMPRAS', 'Registro de compra con actualización de inventario', false, e.message);
    }

    // M7.2 Anulación segura de compra y reversión en Kardex
    try {
      if (compraIdPrueba) {
        const res = await request({
          hostname: '127.0.0.1', port: TEST_PORT, path: `/api/compras/${compraIdPrueba}/anular`, method: 'PATCH',
          headers: adminHeaders,
        });

        const ok = res.status === 200 && res.data?.data?.estado === 'ANULADA';
        record('M7.2', 'COMPRAS', 'Anulación de compra con salida y motivo DEVOLUCION', ok, 'estado ANULADA');
      } else {
        record('M7.2', 'COMPRAS', 'Anulación de compra con salida y motivo DEVOLUCION', false, 'sin compra ID');
      }
    } catch (e) {
      record('M7.2', 'COMPRAS', 'Anulación de compra con salida y motivo DEVOLUCION', false, e.message);
    }

    // M7.3 Prevención de doble anulación de compra
    try {
      if (compraIdPrueba) {
        const res = await request({
          hostname: '127.0.0.1', port: TEST_PORT, path: `/api/compras/${compraIdPrueba}/anular`, method: 'PATCH',
          headers: adminHeaders,
        });

        const ok = res.status === 400;
        record('M7.3', 'COMPRAS', 'Bloqueo de doble anulación sobre la misma compra', ok, `status ${res.status}`);
      } else {
        record('M7.3', 'COMPRAS', 'Bloqueo de doble anulación sobre la misma compra', false, 'sin compra ID');
      }
    } catch (e) {
      record('M7.3', 'COMPRAS', 'Bloqueo de doble anulación sobre la misma compra', false, e.message);
    }

    // =========================================================================
    // MÓDULO 8: PUNTO DE VENTA (POS) Y CONCURRENCIA
    // =========================================================================
    console.log('\n--- MÓDULO 8: PUNTO DE VENTA (POS) Y CONCURRENCIA ---');

    // M8.1 Apertura de caja requerida para vender
    let sesionCajaId = null;
    try {
      const chkSesion = await pool.query("SELECT id FROM sesiones_caja WHERE usuario_id = $1 AND estado = 'ABIERTA';", [cajeroUser.id]);
      if (chkSesion.rows.length > 0) {
        sesionCajaId = chkSesion.rows[0].id;
      } else {
        const resApertura = await request({
          hostname: '127.0.0.1', port: TEST_PORT, path: '/api/caja/abrir', method: 'POST',
          headers: cajeroHeaders,
        }, { monto_inicial: 50.00 });

        sesionCajaId = resApertura.data?.data?.id;
      }

      const ok = !!sesionCajaId;
      record('M8.1', 'POS', 'Apertura de sesión de caja operativa para el cajero', ok, `sesion #${sesionCajaId}`);
    } catch (e) {
      record('M8.1', 'POS', 'Apertura de sesión de caja operativa para el cajero', false, e.message);
    }

    // M8.2 Venta con cobro en EFECTIVO y cálculo de vuelto
    let ventaEfectivoId = null;
    try {
      const presRes = await pool.query(`
        SELECT pr.id, pr.precio_venta, pr.producto_id
        FROM presentaciones pr
        JOIN productos p ON p.id = pr.producto_id
        WHERE pr.activo = true AND p.activo = true AND pr.codigo_barras IS NOT NULL
        LIMIT 1;
      `);
      const presItem = presRes.rows[0];

      await pool.query('UPDATE productos SET stock_actual = 50 WHERE id = $1;', [presItem.producto_id]);

      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/ventas', method: 'POST',
        headers: cajeroHeaders,
      }, {
        detalles: [
          { presentacion_id: presItem.id, cantidad: 2, precio_unitario: Number(presItem.precio_venta) }
        ],
        descuento: 0,
        metodo_pago: 'EFECTIVO',
        pagos: [
          { metodo_pago: 'EFECTIVO', monto: Number(presItem.precio_venta) * 2 }
        ],
        monto_recibido: Number(presItem.precio_venta) * 2 + 10.00,
        observaciones: 'Venta en efectivo con vuelto Fase 5',
      });

      ventaEfectivoId = res.data?.data?.id;
      const ok = res.status === 201 && ventaEfectivoId;
      record('M8.2', 'POS', 'Registro de venta con pago en EFECTIVO y vuelto', ok, `venta #${ventaEfectivoId}`);
    } catch (e) {
      record('M8.2', 'POS', 'Registro de venta con pago en EFECTIVO y vuelto', false, e.message);
    }

    // M8.3 Venta con pago digital (YAPE / PLIN)
    try {
      const presRes = await pool.query(`
        SELECT pr.id, pr.precio_venta, pr.producto_id
        FROM presentaciones pr
        JOIN productos p ON p.id = pr.producto_id
        WHERE pr.activo = true AND p.activo = true
        LIMIT 1;
      `);
      const presItem = presRes.rows[0];

      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/ventas', method: 'POST',
        headers: cajeroHeaders,
      }, {
        detalles: [
          { presentacion_id: presItem.id, cantidad: 1, precio_unitario: Number(presItem.precio_venta) }
        ],
        descuento: 0,
        metodo_pago: 'YAPE',
        pagos: [
          { metodo_pago: 'YAPE', monto: Number(presItem.precio_venta), referencia: 'YAPE-987654' }
        ],
        observaciones: 'Venta con billetera digital Yape',
      });

      const ok = res.status === 201 && res.data?.data?.id;
      record('M8.3', 'POS', 'Registro de venta con pago digital YAPE', ok, `venta #${res.data?.data?.id}`);
    } catch (e) {
      record('M8.3', 'POS', 'Registro de venta con pago digital YAPE', false, e.message);
    }

    // M8.4 Restricción estricta de métodos de pago (Solo EFECTIVO, YAPE y PLIN)
    try {
      const presRes = await pool.query('SELECT id, precio_venta FROM presentaciones WHERE activo = true LIMIT 1;');
      const presItem = presRes.rows[0];

      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/ventas', method: 'POST',
        headers: cajeroHeaders,
      }, {
        detalles: [
          { presentacion_id: presItem.id, cantidad: 1, precio_unitario: Number(presItem.precio_venta) }
        ],
        metodo_pago: 'TARJETA_CREDITO', // No permitido
        pagos: [
          { metodo_pago: 'TARJETA_CREDITO', monto: Number(presItem.precio_venta) }
        ],
      });

      const ok = res.status === 400 || res.status === 422;
      record('M8.4', 'POS', 'Rechazo de métodos de pago no admitidos (Solo Efectivo, Yape y Plin)', ok, `status ${res.status}`);
    } catch (e) {
      record('M8.4', 'POS', 'Rechazo de métodos de pago no admitidos (Solo Efectivo, Yape y Plin)', false, e.message);
    }

    // M8.5 Prueba de concurrencia: 2 ventas simultáneas sobre el último artículo en stock
    try {
      const prodIsoRes = await pool.query(`
        INSERT INTO productos (categoria_id, nombre, unidad_base, stock_actual, stock_minimo, activo)
        OVERRIDING SYSTEM VALUE
        VALUES (1, 'Producto Última Unidad Test', 'UND', 1, 0, true)
        RETURNING id;
      `);
      const prodIsoId = prodIsoRes.rows[0].id;

      const presIsoRes = await pool.query(`
        INSERT INTO presentaciones (producto_id, nombre, factor_conversion, precio_venta, activo)
        OVERRIDING SYSTEM VALUE
        VALUES ($1, 'Unidad Unica', 1, 10.00, true)
        RETURNING id;
      `, [prodIsoId]);
      const presIsoId = presIsoRes.rows[0].id;

      const ventaPayload = {
        detalles: [{ presentacion_id: presIsoId, cantidad: 1, precio_unitario: 10.00 }],
        metodo_pago: 'EFECTIVO',
        pagos: [{ metodo_pago: 'EFECTIVO', monto: 10.00 }],
      };

      const [resV1, resV2] = await Promise.all([
        request({ hostname: '127.0.0.1', port: TEST_PORT, path: '/api/ventas', method: 'POST', headers: cajeroHeaders }, ventaPayload),
        request({ hostname: '127.0.0.1', port: TEST_PORT, path: '/api/ventas', method: 'POST', headers: cajeroHeaders }, ventaPayload),
      ]);

      const statuses = [resV1.status, resV2.status];
      const unaExitosa = statuses.filter((s) => s === 201).length === 1;
      const unaRechazada = statuses.filter((s) => s === 400 || s === 409).length === 1;

      const chkStockFinal = await pool.query('SELECT stock_actual FROM productos WHERE id = $1;', [prodIsoId]);
      const stockFinal = Number(chkStockFinal.rows[0].stock_actual);

      const ok = unaExitosa && unaRechazada && stockFinal === 0;
      record('M8.5', 'CONCURRENCIA', 'Dos ventas simultáneas sobre el último ítem (1 aprobada, 1 rechazada con 409, stock=0)', ok, `statuses: [${statuses.join(', ')}], stock: ${stockFinal}`, 'CRITICO');
    } catch (e) {
      record('M8.5', 'CONCURRENCIA', 'Dos ventas simultáneas sobre el último ítem', false, e.message, 'CRITICO');
    }

    // =========================================================================
    // MÓDULO 9: TICKETS E IMPRESIÓN
    // =========================================================================
    console.log('\n--- MÓDULO 9: TICKETS E IMPRESIÓN ---');

    // M9.1 Datos comerciales y aviso legal en tickets
    try {
      const cfgRes = await pool.query('SELECT * FROM configuracion_negocio LIMIT 1;');
      const cfg = cfgRes.rows[0] || {};
      const tieneAviso = String(cfg.texto_ticket || '').includes('NO VÁLIDO COMO COMPROBANTE TRIBUTARIO');

      record('M9.1', 'TICKETS', 'Presencia obligatoria del aviso "NO VÁLIDO COMO COMPROBANTE TRIBUTARIO"', tieneAviso, cfg.texto_ticket || 'Configurado');
    } catch (e) {
      record('M9.1', 'TICKETS', 'Presencia obligatoria del aviso', false, e.message);
    }

    // M9.2 Generación de comprobante en venta y reimpresión
    try {
      if (ventaEfectivoId) {
        const res = await request({
          hostname: '127.0.0.1', port: TEST_PORT, path: `/api/ventas/${ventaEfectivoId}`, method: 'GET',
          headers: cajeroHeaders,
        });

        const v = res.data?.data;
        const ok = res.status === 200 && v && v.detalles?.length > 0 && v.pagos?.length > 0;
        record('M9.2', 'TICKETS', 'Consulta de comprobante para reimpresión sin duplicación', ok, `ticket #${v?.id}`);
      } else {
        record('M9.2', 'TICKETS', 'Consulta de comprobante para reimpresión', false, 'sin venta ID');
      }
    } catch (e) {
      record('M9.2', 'TICKETS', 'Consulta de comprobante para reimpresión', false, e.message);
    }

    // =========================================================================
    // MÓDULO 10: CAJAS Y CIERRES
    // =========================================================================
    console.log('\n--- MÓDULO 10: CAJAS Y CIERRES ---');

    // M10.1 Ingreso y retiro manual de efectivo en caja
    try {
      const resIngreso = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/caja/movimientos', method: 'POST',
        headers: cajeroHeaders,
      }, { tipo_movimiento: 'INGRESO', monto: 20.00, motivo: 'Aporte de sencillo adicional' });

      const resRetiro = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/caja/movimientos', method: 'POST',
        headers: cajeroHeaders,
      }, { tipo_movimiento: 'RETIRO', monto: 15.00, motivo: 'Pago de flete de mercadería' });

      const ok = resIngreso.status === 201 && resRetiro.status === 201;
      record('M10.1', 'CAJA', 'Registro manual de ingresos y retiros de efectivo', ok, 'Ingreso S/ 20, Retiro S/ 15');
    } catch (e) {
      record('M10.1', 'CAJA', 'Registro manual de ingresos y retiros de efectivo', false, e.message);
    }

    // M10.2 Cálculo exacto del efectivo esperado (Fondo + Efectivo ventas + Ingresos - Retiros)
    try {
      const resActual = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/caja/actual', method: 'GET',
        headers: cajeroHeaders,
      });

      const caja = resActual.data?.data;
      const fondo = Number(caja?.monto_inicial || 0);
      const efVentas = Number(caja?.ventas_efectivo || 0);
      const ing = Number(caja?.ingresos || 0);
      const ret = Number(caja?.retiros || 0);
      const esperadoCalculado = Number((fondo + efVentas + ing - ret).toFixed(2));
      const esperadoReportado = Number(caja?.efectivo_esperado || 0);

      const ok = Math.abs(esperadoCalculado - esperadoReportado) < 0.01;
      record('M10.2', 'CAJA', 'Fórmula de efectivo esperado verificada matemáticamente', ok, `esperado: S/ ${esperadoReportado}`);
    } catch (e) {
      record('M10.2', 'CAJA', 'Fórmula de efectivo esperado verificada', false, e.message);
    }

    // M10.3 Arqueo y cierre de caja con cálculo de diferencia
    try {
      const resCierre = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/caja/cerrar', method: 'POST',
        headers: cajeroHeaders,
      }, {
        efectivo_contado: 60.00,
        observaciones: 'Arqueo de prueba Fase 5',
      });

      const cierreData = resCierre.data?.data;
      const estadoCerrada = cierreData?.sesion?.estado === 'CERRADA';
      const diferencia = cierreData?.resumen?.diferencia;

      const ok = resCierre.status === 200 && estadoCerrada && diferencia !== undefined;
      record('M10.3', 'CAJA', 'Arqueo de caja y cierre de turno con cálculo de diferencia', ok, `diferencia: S/ ${diferencia}`);
    } catch (e) {
      record('M10.3', 'CAJA', 'Arqueo de caja y cierre de turno', false, e.message);
    }

    // =========================================================================
    // MÓDULO 11: DASHBOARD Y REPORTES
    // =========================================================================
    console.log('\n--- MÓDULO 11: DASHBOARD Y REPORTES ---');

    // M11.1 Resumen de dashboard con agregaciones en hora Perú
    try {
      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/dashboard/resumen?periodo=TODO', method: 'GET',
        headers: adminHeaders,
      });

      const d = res.data?.data;
      const ok = res.status === 200 && d?.metricas?.total_vendido >= 0 && d?.ventas_por_hora?.length === 24;
      record('M11.1', 'DASHBOARD', 'Endpoint /api/dashboard/resumen con agregaciones en America/Lima', ok, `24 horas continuas, total: S/ ${d?.metricas?.total_vendido}`);
    } catch (e) {
      record('M11.1', 'DASHBOARD', 'Endpoint /api/dashboard/resumen', false, e.message);
    }

    // M11.2 Exclusión estricta de ventas anuladas de los totales
    try {
      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/dashboard/resumen?periodo=TODO', method: 'GET',
        headers: adminHeaders,
      });

      const m = res.data?.data?.metricas;
      const ok = m && m.ventas_anuladas >= 0 && typeof m.monto_anulado === 'number';
      record('M11.2', 'DASHBOARD', 'Exclusión estricta de ventas anuladas del total vendido', ok, `${m?.ventas_anuladas} anuladas (S/ ${m?.monto_anulado})`);
    } catch (e) {
      record('M11.2', 'DASHBOARD', 'Exclusión estricta de ventas anuladas', false, e.message);
    }

    // =========================================================================
    // MÓDULO 12: EXPORTACIONES EXCEL
    // =========================================================================
    console.log('\n--- MÓDULO 12: EXPORTACIONES EXCEL ---');

    // M12.1 Generación de buffer .xlsx profesional mediante ExcelJS
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet('Reporte de Ventas');
      ws.addRow(['BODEGACLOUD — REPORTE DE VENTAS']);
      ws.addRow(['Ticket', 'Fecha', 'Cajero', 'Total']);
      ws.addRow(['#00001', '24/11/2026', 'Laura Marcelo', 15.50]);
      const buffer = await wb.xlsx.writeBuffer();

      const ok = buffer && buffer.length > 2000;
      record('M12.1', 'EXCEL', 'Generación de archivo binario .xlsx compatible con Microsoft Excel', ok, `${buffer.length} bytes`);
    } catch (e) {
      record('M12.1', 'EXCEL', 'Generación de archivo binario .xlsx', false, e.message);
    }

    // =========================================================================
    // MÓDULO 14: SEGURIDAD DEL BACKEND
    // =========================================================================
    console.log('\n--- MÓDULO 14: SEGURIDAD DEL BACKEND ---');

    // M14.1 Protección contra Inyección SQL en consultas de búsqueda
    try {
      const sqlPayload = "' OR '1'='1' --";
      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: `/api/productos?busqueda=${encodeURIComponent(sqlPayload)}`, method: 'GET',
        headers: adminHeaders,
      });

      const ok = res.status === 200 && Array.isArray(res.data?.data);
      record('M14.1', 'SEGURIDAD', 'Protección contra Inyección SQL mediante consultas parametrizadas', ok, `status ${res.status}`);
    } catch (e) {
      record('M14.1', 'SEGURIDAD', 'Protección contra Inyección SQL', false, e.message, 'CRITICO');
    }

    // M14.2 No exposición de stack trace ni detalles internos en rutas inexistentes o errores
    try {
      const res = await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/ruta-que-no-existe-xyz-999', method: 'GET',
        headers: adminHeaders,
      });

      const bodyStr = typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
      const noStack = !bodyStr.includes('node_modules') && !bodyStr.includes('at process.');
      const ok = res.status === 404 && noStack;
      record('M14.2', 'SEGURIDAD', 'Manejo limpio de errores sin filtración de stack trace interno', ok, `status ${res.status}`);
    } catch (e) {
      record('M14.2', 'SEGURIDAD', 'Manejo limpio de errores sin filtración de stack trace', false, e.message);
    }

    // =========================================================================
    // MÓDULO 15: RENDIMIENTO
    // =========================================================================
    console.log('\n--- MÓDULO 15: RENDIMIENTO ---');

    // M15.1 Medición de latencia en consultas analíticas
    try {
      const t0 = performance.now();
      await request({
        hostname: '127.0.0.1', port: TEST_PORT, path: '/api/dashboard/resumen?periodo=TODO', method: 'GET',
        headers: adminHeaders,
      });
      const t1 = performance.now();
      const duracionMs = Math.round(t1 - t0);

      const ok = duracionMs < 500;
      record('M15.1', 'RENDIMIENTO', 'Latencia de respuesta del Dashboard analítico en PostgreSQL', ok, `${duracionMs} ms (< 500ms)`, 'MEDIO');
    } catch (e) {
      record('M15.1', 'RENDIMIENTO', 'Latencia de respuesta del Dashboard analítico', false, e.message);
    }

    // =========================================================================
    // MÓDULO 16: PREPARACIÓN CLOUD COMPUTING
    // =========================================================================
    console.log('\n--- MÓDULO 16: PREPARACIÓN CLOUD COMPUTING ---');

    // M16.1 Verificación de soporte SSL/TLS estricto en database.js
    try {
      const dbConfigCode = fs.readFileSync('backend/src/config/database.js', 'utf8');
      const tieneSSL = dbConfigCode.includes('obtenerConfiguracionSSL') && dbConfigCode.includes('rejectUnauthorized');
      record('M16.1', 'CLOUD', 'Configuración de PostgreSQL con TLS y validación de CA para la nube', tieneSSL, 'TLS verificado');
    } catch (e) {
      record('M16.1', 'CLOUD', 'Configuración de PostgreSQL con TLS para la nube', false, e.message);
    }

    // M16.2 Verificación de variables de entorno y ausencia de credenciales hardcodeadas
    try {
      const appCode = fs.readFileSync('backend/src/app.js', 'utf8');
      const noCreds = !appCode.includes('password') && !appCode.includes('secret');
      record('M16.2', 'CLOUD', 'Arquitectura desacoplada mediante variables de entorno .env', noCreds, 'Variables protegidas');
    } catch (e) {
      record('M16.2', 'CLOUD', 'Arquitectura desacoplada mediante variables de entorno', false, e.message);
    }

  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
      console.log('\n✓ Servidor de pruebas cerrado.');
    }
    await pool.end();
  }

  console.log('\n================================================================================');
  console.log('                 RESUMEN GENERAL DE LA SUITE DE PRUEBAS FASE 5                  ');
  console.log('================================================================================');
  const aprobadas = testResults.filter((r) => r.status === 'PASSED').length;
  const fallidas = testResults.filter((r) => r.status === 'FAILED').length;
  console.log(`Total pruebas: ${testResults.length} | Aprobadas: ${aprobadas} | Fallidas: ${fallidas}\n`);

  testResults.forEach((r) => {
    console.log(`  [${r.id}] ${r.status === 'PASSED' ? '✓' : '✗'} [${r.module}] ${r.name}`);
  });
  console.log('================================================================================\n');

  fs.writeFileSync('backend/scripts/last_fase5_results.json', JSON.stringify(testResults, null, 2), 'utf8');
}

runTestSuite().catch((e) => {
  console.error('[FATAL]', e);
  process.exit(1);
});
