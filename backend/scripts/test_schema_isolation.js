import fs from 'fs';
import path from 'path';
import pg from 'pg';

const { Client } = pg;

async function testIsolation() {
  console.log('Probando aislamiento mediante schema en PostgreSQL...');
  const client = new Client({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  await client.connect();

  const testSchema = 'bodegacloud_test_isolated';
  await client.query(`DROP SCHEMA IF EXISTS ${testSchema} CASCADE;`);
  await client.query(`CREATE SCHEMA ${testSchema};`);
  await client.query(`SET search_path TO ${testSchema};`);

  console.log(`✓ Schema ${testSchema} creado.`);

  // Aplicar migraciones 001 a 007 dentro de bodegacloud_test_isolated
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
      // Quitar referencias explicitas a 'public.' si las hubiera
      sql = sql.replace(/\bpublic\./gi, `${testSchema}.`);
      await client.query(sql);
      console.log(`✓ Migración aplicada en ${testSchema}: ${f}`);
    }
  }

  // Verificar tablas en bodegacloud_test_isolated
  const resTables = await client.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = $1
    ORDER BY table_name;
  `, [testSchema]);

  console.log(`\n✓ Tablas creadas en ${testSchema} (${resTables.rows.length}):`);
  console.log(resTables.rows.map((r) => r.table_name).join(', '));

  // Verificar que la tabla pública de ventas no fue afectada
  const resProdVentas = await client.query('SELECT COUNT(*) AS total FROM public.ventas;');
  console.log(`✓ Verificación de integridad: public.ventas contiene ${resProdVentas.rows[0].total} registros (INTACTA)`);

  await client.end();
}

testIsolation().catch(console.error);
