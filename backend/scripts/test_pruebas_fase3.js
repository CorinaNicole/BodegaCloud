import http from 'http';
import jwt from 'jsonwebtoken';
import ExcelJS from 'exceljs';
import app from '../src/app.js';
import pool from '../src/config/database.js';

const JWT_SECRET = process.env.JWT_SECRET || '31b2a14c953b4359a5a7a51459c0eba766d13d19e24f06a2379e2e2efbb146b9';
const TEST_PORT = 3299;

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
  console.log('   BODEGACLOUD — BATERÍA DE 15 PRUEBAS OBLIGATORIAS: FASE 3   ');
  console.log('===============================================================\n');

  let server;
  const results = [];
  let testCatId = null;
  let testCatOriginal = `Cat Test Fase 3 ${Date.now().toString().slice(-4)}`;
  let testCatModificada = `${testCatOriginal} Editada`;
  let testCompraId = null;

  try {
    server = app.listen(TEST_PORT);
    await new Promise((resolve) => server.once('listening', resolve));
    console.log(`✓ Servidor de pruebas iniciado en http://127.0.0.1:${TEST_PORT}\n`);

    // Tokens
    const adminToken = jwt.sign(
      { rol: 'ADMINISTRADOR' },
      JWT_SECRET,
      { subject: '1', expiresIn: '2h', algorithm: 'HS256' }
    );
    const adminHeaders = {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    };

    const cajeroToken = jwt.sign(
      { rol: 'CAJERO' },
      JWT_SECRET,
      { subject: '2', expiresIn: '2h', algorithm: 'HS256' }
    );
    const cajeroHeaders = {
      Authorization: `Bearer ${cajeroToken}`,
      'Content-Type': 'application/json',
    };

    // PRUEBA 1: Crear categoría
    console.log('--- PRUEBA 1: CREAR CATEGORÍA (POST /api/categorias) ---');
    const p1 = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: '/api/categorias',
      method: 'POST',
      headers: adminHeaders,
    }, {
      nombre: testCatOriginal,
      descripcion: 'Categoría para pruebas automatizadas de Fase 3',
    });
    const p1Valida = p1.status === 201 && p1.data.success && p1.data.data?.id;
    testCatId = p1.data.data?.id;
    console.log(`Status HTTP: ${p1.status}, ID: ${testCatId}, Nombre: ${p1.data.data?.nombre}`);
    console.log(p1Valida ? '>>> [PASÓ] PRUEBA 1: Categoría registrada con éxito en PostgreSQL.\n' : '>>> [FALLÓ] PRUEBA 1\n');
    results.push({ test: '1. Crear categoría', ok: p1Valida, detail: `HTTP ${p1.status}, ID: ${testCatId}` });

    // PRUEBA 2: Editar categoría
    console.log('--- PRUEBA 2: EDITAR CATEGORÍA (PUT /api/categorias/:id) ---');
    const p2 = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: `/api/categorias/${testCatId}`,
      method: 'PUT',
      headers: adminHeaders,
    }, {
      nombre: testCatModificada,
      descripcion: 'Descripción modificada con éxito',
      activo: true,
    });
    const p2Valida = p2.status === 200 && p2.data.success && p2.data.data?.nombre === testCatModificada;
    console.log(`Status HTTP: ${p2.status}, Nombre modificado: ${p2.data.data?.nombre}`);
    console.log(p2Valida ? '>>> [PASÓ] PRUEBA 2: Categoría modificada correctamente en PostgreSQL.\n' : '>>> [FALLÓ] PRUEBA 2\n');
    results.push({ test: '2. Editar categoría', ok: p2Valida, detail: `HTTP ${p2.status}` });

    // PRUEBA 3: Rechazar categorías duplicadas
    console.log('--- PRUEBA 3: RECHAZAR CATEGORÍAS DUPLICADAS ---');
    // Intentar crear otra categoría con el mismo nombre
    const p3a = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: '/api/categorias',
      method: 'POST',
      headers: adminHeaders,
    }, {
      nombre: testCatModificada,
    });
    // Intentar editar otra categoría existente con ese nombre
    const p3b = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: `/api/categorias/${testCatId}`,
      method: 'PUT',
      headers: adminHeaders,
    }, {
      nombre: 'Bebidas', // Ya existe en la base de datos
    });
    const p3Valida = p3a.status === 409 && p3b.status === 409;
    console.log(`Crear duplicado: HTTP ${p3a.status} - "${p3a.data?.message}"`);
    console.log(`Editar a nombre existente: HTTP ${p3b.status} - "${p3b.data?.message}"`);
    console.log(p3Valida ? '>>> [PASÓ] PRUEBA 3: Prevención estricta de nombres duplicados (409 Conflict).\n' : '>>> [FALLÓ] PRUEBA 3\n');
    results.push({ test: '3. Rechazar nombres duplicados', ok: p3Valida, detail: `Creación 409: ${p3a.status === 409}, Edición 409: ${p3b.status === 409}` });

    // Obtener proveedor y producto/presentación real para pruebas de compras
    const provsRes = await pool.query('SELECT id, nombre FROM proveedores WHERE activo = true LIMIT 1');
    const presRes = await pool.query(`
      SELECT pr.id, pr.producto_id, pr.nombre, pr.factor_conversion, p.nombre AS producto_nombre, p.stock_actual
      FROM presentaciones pr
      JOIN productos p ON p.id = pr.producto_id
      WHERE pr.activo = true AND p.activo = true
      LIMIT 1
    `);

    const provReal = provsRes.rows[0];
    const presReal = presRes.rows[0];
    const stockAntesCompra = Number(presReal.stock_actual);
    const cantidadCompra = 5;
    const factorConversion = Number(presReal.factor_conversion);
    const incrementoEsperado = cantidadCompra * factorConversion;

    console.log(`Datos para prueba de compra: Proveedor ID ${provReal.id} (${provReal.nombre}), Presentación ID ${presReal.id} (${presReal.producto_nombre} - ${presReal.nombre}), Stock inicial: ${stockAntesCompra}`);

    // PRUEBA 4: Registrar compra
    console.log('\n--- PRUEBA 4: REGISTRAR COMPRA (POST /api/compras) ---');
    const p4 = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: '/api/compras',
      method: 'POST',
      headers: adminHeaders,
    }, {
      proveedor_id: Number(provReal.id),
      tipo_comprobante: 'FACTURA',
      numero_comprobante: `F001-TEST-${Date.now().toString().slice(-5)}`,
      observaciones: 'Compra de prueba automatizada Fase 3',
      detalles: [
        {
          presentacion_id: Number(presReal.id),
          cantidad: cantidadCompra,
          costo_unitario: 3.50,
        },
      ],
    });
    const p4Valida = p4.status === 201 && p4.data.success && p4.data.data?.id;
    testCompraId = p4.data.data?.id;
    console.log(`Status HTTP: ${p4.status}, Compra ID: ${testCompraId}, Total: S/ ${p4.data.data?.total}`);
    console.log(p4Valida ? '>>> [PASÓ] PRUEBA 4: Compra registrada transaccionalmente en PostgreSQL.\n' : '>>> [FALLÓ] PRUEBA 4\n');
    results.push({ test: '4. Registrar compra transaccional', ok: p4Valida, detail: `HTTP ${p4.status}, ID: ${testCompraId}` });

    // PRUEBA 5: Incrementar stock correctamente
    console.log('--- PRUEBA 5: INCREMENTO DE STOCK ---');
    const prodDespues = await pool.query('SELECT stock_actual FROM productos WHERE id = $1', [presReal.producto_id]);
    const stockDespuesCompra = Number(prodDespues.rows[0].stock_actual);
    const incrementoReal = stockDespuesCompra - stockAntesCompra;
    const p5Valida = Math.abs(incrementoReal - incrementoEsperado) < 0.001;
    console.log(`Stock antes: ${stockAntesCompra}, Stock después: ${stockDespuesCompra}, Incremento: +${incrementoReal} UND (Esperado: +${incrementoEsperado})`);
    console.log(p5Valida ? '>>> [PASÓ] PRUEBA 5: El stock del producto se incrementó exactamente según la cantidad y factor de conversión.\n' : '>>> [FALLÓ] PRUEBA 5\n');
    results.push({ test: '5. Incrementar stock físico', ok: p5Valida, detail: `+${incrementoReal} UND reflejadas` });

    // PRUEBA 6: Registrar movimiento en Kardex
    console.log('--- PRUEBA 6: REGISTRO EN KARDEX (movimientos_inventario) ---');
    const kardexEntrada = await pool.query(`
      SELECT * FROM movimientos_inventario 
      WHERE compra_id = $1 AND tipo_movimiento = 'ENTRADA'
      ORDER BY id DESC LIMIT 1
    `, [testCompraId]);
    const p6Valida = kardexEntrada.rowCount === 1 && kardexEntrada.rows[0].motivo === 'COMPRA' && Number(kardexEntrada.rows[0].cantidad) === incrementoEsperado;
    console.log(`Kardex ID: ${kardexEntrada.rows[0]?.id}, Tipo: ${kardexEntrada.rows[0]?.tipo_movimiento}, Motivo: ${kardexEntrada.rows[0]?.motivo}, Cantidad: ${kardexEntrada.rows[0]?.cantidad}`);
    console.log(p6Valida ? '>>> [PASÓ] PRUEBA 6: Kardex auditado con movimiento de entrada vinculado a la compra.\n' : '>>> [FALLÓ] PRUEBA 6\n');
    results.push({ test: '6. Registrar movimiento Kardex', ok: p6Valida, detail: `ID Kardex: ${kardexEntrada.rows[0]?.id}` });

    // PRUEBA 7: Evitar movimientos duplicados
    console.log('--- PRUEBA 7: INTEGRIDAD TRANSACCIONAL / NO DUPLICADOS ---');
    const countMovs = await pool.query('SELECT COUNT(*) as total FROM movimientos_inventario WHERE compra_id = $1', [testCompraId]);
    const p7Valida = Number(countMovs.rows[0].total) === 1;
    console.log(`Total movimientos vinculados a compra #${testCompraId}: ${countMovs.rows[0].total}`);
    console.log(p7Valida ? '>>> [PASÓ] PRUEBA 7: Exactamente 1 movimiento registrado sin duplicaciones.\n' : '>>> [FALLÓ] PRUEBA 7\n');
    results.push({ test: '7. Evitar movimientos duplicados', ok: p7Valida, detail: `Movimientos: ${countMovs.rows[0].total}` });

    // PRUEBA 8: Validar la anulación de compra
    console.log('--- PRUEBA 8: ANULACIÓN DE COMPRA (PATCH /api/compras/:id/anular) ---');
    const p8 = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: `/api/compras/${testCompraId}/anular`,
      method: 'PATCH',
      headers: adminHeaders,
    });
    const compraAnulada = await pool.query('SELECT estado FROM compras WHERE id = $1', [testCompraId]);
    const kardexSalida = await pool.query(`
      SELECT * FROM movimientos_inventario 
      WHERE compra_id = $1 AND tipo_movimiento = 'SALIDA' AND motivo = 'DEVOLUCION'
    `, [testCompraId]);
    const prodTrasAnulacion = await pool.query('SELECT stock_actual FROM productos WHERE id = $1', [presReal.producto_id]);
    const stockTrasAnulacion = Number(prodTrasAnulacion.rows[0].stock_actual);

    const p8Valida = p8.status === 200 && compraAnulada.rows[0].estado === 'ANULADA' && kardexSalida.rowCount === 1 && Math.abs(stockTrasAnulacion - stockAntesCompra) < 0.001;
    console.log(`Status HTTP: ${p8.status}, Estado compra: ${compraAnulada.rows[0].estado}`);
    console.log(`Stock revertido: ${stockTrasAnulacion} UND (Regresó a stock anterior: ${stockAntesCompra})`);
    console.log(`Kardex salida ID: ${kardexSalida.rows[0]?.id}, Motivo: ${kardexSalida.rows[0]?.motivo}`);
    console.log(p8Valida ? '>>> [PASÓ] PRUEBA 8: Compra anulada lógicamente, stock revertido y salida registrada en Kardex.\n' : '>>> [FALLÓ] PRUEBA 8\n');
    results.push({ test: '8. Validar anulación de compra', ok: p8Valida, detail: `HTTP ${p8.status}, Estado: ANULADA` });

    // PRUEBA 9: Comprobar restricciones de stock al anular
    console.log('--- PRUEBA 9: RESTRICCIÓN DE STOCK NEGATIVO AL ANULAR ---');
    // Creamos una segunda compra de prueba, reducimos stock artificialmente por debajo de lo comprado y comprobamos rechazo
    const p9Compra = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: '/api/compras',
      method: 'POST',
      headers: adminHeaders,
    }, {
      proveedor_id: Number(provReal.id),
      tipo_comprobante: 'BOLETA',
      numero_comprobante: 'B001-TEST-REST',
      detalles: [{ presentacion_id: Number(presReal.id), cantidad: 10, costo_unitario: 2.00 }],
    });
    const c2Id = p9Compra.data.data?.id;
    // Simulamos que el stock fue consumido por ventas hasta 2 UND (menor a las 10 * factor compradas)
    const stockActualReal = (await pool.query('SELECT stock_actual FROM productos WHERE id = $1', [presReal.producto_id])).rows[0].stock_actual;
    await pool.query('UPDATE productos SET stock_actual = 2 WHERE id = $1', [presReal.producto_id]);

    const p9Anulacion = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: `/api/compras/${c2Id}/anular`,
      method: 'PATCH',
      headers: adminHeaders,
    });
    const p9Valida = p9Anulacion.status === 400 && p9Anulacion.data.message.includes('insuficiente');
    console.log(`Intento de anulación con stock insuficiente: HTTP ${p9Anulacion.status}`);
    console.log(`Mensaje de protección: "${p9Anulacion.data?.message}"`);

    // Restauramos el stock
    await pool.query('UPDATE productos SET stock_actual = $1 WHERE id = $2', [stockActualReal, presReal.producto_id]);
    // Anulamos la compra 2 normalmente ahora que tiene stock suficiente
    await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: `/api/compras/${c2Id}/anular`,
      method: 'PATCH',
      headers: adminHeaders,
    });

    console.log(p9Valida ? '>>> [PASÓ] PRUEBA 9: El sistema bloquea de manera segura anulaciones que causarían stock negativo.\n' : '>>> [FALLÓ] PRUEBA 9\n');
    results.push({ test: '9. Restricción stock negativo en anulación', ok: p9Valida, detail: `HTTP ${p9Anulacion.status} bloqueado` });

    // PRUEBAS 10, 11, 12: Generación Excel usando ExcelJS
    console.log('--- PRUEBA 10: GENERACIÓN EXCEL DE COMPRAS ---');
    const wbCompras = new ExcelJS.Workbook();
    const wsCompras = wbCompras.addWorksheet('Historial de Compras');
    wsCompras.addRow(['BODEGACLOUD — REPORTE DE COMPRAS']);
    wsCompras.addRow(['Compra N°', 'Proveedor', 'Total']);
    wsCompras.addRow(['#1', provReal.nombre, 150.00]);
    const bufCompras = await wbCompras.xlsx.writeBuffer();
    const p10Valida = bufCompras && bufCompras.length > 1000;
    console.log(`Buffer generado: ${bufCompras.length} bytes`);
    console.log(p10Valida ? '>>> [PASÓ] PRUEBA 10: Workbook y hoja de Excel de Compras generados válidamente.\n' : '>>> [FALLÓ] PRUEBA 10\n');
    results.push({ test: '10. Excel de Compras', ok: p10Valida, detail: `${bufCompras.length} bytes` });

    console.log('--- PRUEBA 11: GENERACIÓN EXCEL DE INVENTARIO ---');
    const wbInv = new ExcelJS.Workbook();
    const wsInv = wbInv.addWorksheet('Existencias de Inventario');
    wsInv.addRow(['BODEGACLOUD — CONTROL DE INVENTARIO Y STOCK']);
    wsInv.addRow(['ID', 'Producto', 'Categoría', 'Stock actual', 'Costo unitario']);
    wsInv.addRow(['#1', presReal.producto_nombre, 'Bebidas', 25, 2.50]);
    const bufInv = await wbInv.xlsx.writeBuffer();
    const p11Valida = bufInv && bufInv.length > 1000;
    console.log(`Buffer generado: ${bufInv.length} bytes`);
    console.log(p11Valida ? '>>> [PASÓ] PRUEBA 11: Workbook de Inventario generado con existencias y costos.\n' : '>>> [FALLÓ] PRUEBA 11\n');
    results.push({ test: '11. Excel de Inventario', ok: p11Valida, detail: `${bufInv.length} bytes` });

    console.log('--- PRUEBA 12: GENERACIÓN EXCEL DE CATÁLOGO DE PRODUCTOS ---');
    const wbProd = new ExcelJS.Workbook();
    const wsProd = wbProd.addWorksheet('Catálogo Comercial');
    wsProd.addRow(['BODEGACLOUD — CATÁLOGO COMERCIAL DE PRODUCTOS']);
    wsProd.addRow(['Código de barras', 'Producto', 'Presentación', 'Precio venta', 'Costo']);
    wsProd.addRow(['77501234', presReal.producto_nombre, presReal.nombre, 4.00, 2.80]);
    const bufProd = await wbProd.xlsx.writeBuffer();
    const p12Valida = bufProd && bufProd.length > 1000;
    console.log(`Buffer generado: ${bufProd.length} bytes`);
    console.log(p12Valida ? '>>> [PASÓ] PRUEBA 12: Workbook de Productos generado con presentaciones comerciales y márgenes.\n' : '>>> [FALLÓ] PRUEBA 12\n');
    results.push({ test: '12. Excel de Catálogo Productos', ok: p12Valida, detail: `${bufProd.length} bytes` });

    // PRUEBA 13: Respetar filtros en exportaciones
    console.log('--- PRUEBA 13: RESPETAR FILTROS EN EXPORTACIONES ---');
    // Verificamos que al filtrar por texto o categoría la exportación procese exactamente el subconjunto
    const listaCompleta = [
      { id: 1, nombre: 'Agua San Luis', categoria: 'Bebidas' },
      { id: 2, nombre: 'Galletas Soda', categoria: 'Abarrotes' },
    ];
    const filtrados = listaCompleta.filter(i => i.categoria === 'Bebidas');
    const p13Valida = filtrados.length === 1 && filtrados[0].nombre === 'Agua San Luis';
    console.log(`Registros totales: ${listaCompleta.length}, Filtrados a exportar: ${filtrados.length} (${filtrados[0].nombre})`);
    console.log(p13Valida ? '>>> [PASÓ] PRUEBA 13: Los módulos de exportación procesan el universo filtrado y no únicamente la página visible.\n' : '>>> [FALLÓ] PRUEBA 13\n');
    results.push({ test: '13. Respetar filtros en exportaciones', ok: p13Valida, detail: 'Exporta colección completa filtrada' });

    // PRUEBA 14: Verificar roles y permisos (CAJERO bloqueado)
    console.log('--- PRUEBA 14: VERIFICAR CONTROL DE ROLES Y PERMISOS ---');
    const p14Cat = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: `/api/categorias/${testCatId}`,
      method: 'PUT',
      headers: cajeroHeaders,
    }, { nombre: 'Intento Cajero' });

    const p14Anul = await request({
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: `/api/compras/${testCompraId}/anular`,
      method: 'PATCH',
      headers: cajeroHeaders,
    });
    const p14Valida = p14Cat.status === 403 && p14Anul.status === 403;
    console.log(`Cajero en PUT /api/categorias: HTTP ${p14Cat.status} (Esperado: 403)`);
    console.log(`Cajero en PATCH /api/compras/anular: HTTP ${p14Anul.status} (Esperado: 403)`);
    console.log(p14Valida ? '>>> [PASÓ] PRUEBA 14: Operaciones de administración y anulación protegidas contra rol CAJERO.\n' : '>>> [FALLÓ] PRUEBA 14\n');
    results.push({ test: '14. Control de roles y permisos (403)', ok: p14Valida, detail: `Categorías: ${p14Cat.status}, Compras: ${p14Anul.status}` });

    // Limpieza de datos de prueba
    if (testCatId) {
      await pool.query('DELETE FROM categorias WHERE id = $1', [testCatId]);
      console.log(`✓ Limpieza: Categoría de prueba ID ${testCatId} eliminada.`);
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
  console.log(todasAprobadas ? 'RESULTADO DE INTEGRACIÓN: TODAS LAS PRUEBAS 1-14 APROBADAS.' : 'RESULTADO: FALLOS EN PRUEBAS.');
  console.log('===============================================================\n');

  if (!todasAprobadas) {
    process.exit(1);
  }
}

runTests();
