import pg from 'pg';
import path from 'path';
import fs from 'fs';

const { Client } = pg;

async function cloneToIsolated() {
  console.log('===============================================================');
  console.log('  CLONANDO SNAPSHOT DE PRUEBAS EN BODEGACLOUD_TEST_ISOLATED   ');
  console.log('===============================================================\n');

  const client = new Client({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  await client.connect();

  const testSchema = 'bodegacloud_test_isolated';

  // 1. Limpiar y recrear schema aislado
  await client.query(`DROP SCHEMA IF EXISTS ${testSchema} CASCADE;`);
  await client.query(`CREATE SCHEMA ${testSchema};`);
  await client.query(`SET search_path TO ${testSchema};`);

  // 2. Aplicar migraciones 001 a 007 en orden
  const migrationsDir = path.resolve('database/migrations');
  const migrationFiles = [
    '001_catalogo.sql',
    '002_usuarios_roles.sql',
    '003_proveedores_compras.sql',
    '004_ventas_pagos.sql',
    '005_movimientos_inventario.sql',
    '006_sesiones_caja.sql',
    '007_configuracion_negocio.sql',
  ];

  for (const f of migrationFiles) {
    const fPath = path.join(migrationsDir, f);
    if (fs.existsSync(fPath)) {
      let sql = fs.readFileSync(fPath, 'utf8');
      sql = sql.replace(/\bpublic\./gi, `${testSchema}.`);
      await client.query(sql);
    }
  }

  // Columnas aditivas existentes en public
  await client.query(`ALTER TABLE ${testSchema}.productos ADD COLUMN IF NOT EXISTS imagen_url VARCHAR(1000);`);
  await client.query(`ALTER TABLE ${testSchema}.presentaciones ADD COLUMN IF NOT EXISTS imagen_url VARCHAR(1000);`);
  console.log('✓ Migraciones 001 a 007 y columnas aplicadas en schema aislado');

  // Limpiar tablas que tienen datos por default de migraciones
  await client.query(`TRUNCATE TABLE ${testSchema}.roles RESTART IDENTITY CASCADE;`);
  await client.query(`TRUNCATE TABLE ${testSchema}.configuracion_negocio RESTART IDENTITY CASCADE;`);

  const tablasEnOrden = [
    'roles',
    'usuarios',
    'categorias',
    'proveedores',
    'productos',
    'presentaciones',
    'compras',
    'detalle_compras',
    'sesiones_caja',
    'movimientos_caja',
    'ventas',
    'detalle_ventas',
    'pagos',
    'movimientos_inventario',
    'configuracion_negocio',
  ];

  for (const tabla of tablasEnOrden) {
    try {
      if (tabla === 'detalle_compras') {
        await client.query(`
          INSERT INTO ${testSchema}.detalle_compras (id, compra_id, presentacion_id, cantidad, costo_unitario)
          OVERRIDING SYSTEM VALUE
          SELECT id, compra_id, presentacion_id, cantidad, costo_unitario FROM public.detalle_compras;
        `);
      } else if (tabla === 'detalle_ventas') {
        await client.query(`
          INSERT INTO ${testSchema}.detalle_ventas (id, venta_id, presentacion_id, cantidad, precio_unitario)
          OVERRIDING SYSTEM VALUE
          SELECT id, venta_id, presentacion_id, cantidad, precio_unitario FROM public.detalle_ventas;
        `);
      } else {
        await client.query(`
          INSERT INTO ${testSchema}.${tabla} OVERRIDING SYSTEM VALUE
          SELECT * FROM public.${tabla};
        `);
      }
      const countRes = await client.query(`SELECT COUNT(*) AS total FROM ${testSchema}.${tabla};`);
      console.log(`✓ Tabla clonada: ${tabla.padEnd(25)} (${countRes.rows[0].total} filas)`);
    } catch (err) {
      console.warn(`! Error al clonar ${tabla}: ${err.message}`);
    }
  }

  // 4. Actualizar secuencias de IDs
  for (const tabla of tablasEnOrden) {
    try {
      await client.query(`
        SELECT setval(
          pg_get_serial_sequence('${testSchema}.${tabla}', 'id'),
          COALESCE((SELECT MAX(id) FROM ${testSchema}.${tabla}), 1)
        );
      `);
    } catch {
      // Ignorar si no tiene secuencia
    }
  }
  console.log('✓ Secuencias de IDs actualizadas.');

  console.log('\n===============================================================');
  console.log('✓ ENTORNO DE PRUEBAS AISLADO 100% LISTO Y SINCRONIZADO');
  console.log('===============================================================\n');

  await client.end();
}

cloneToIsolated().catch((e) => {
  console.error('[ERROR]', e);
  process.exit(1);
});
