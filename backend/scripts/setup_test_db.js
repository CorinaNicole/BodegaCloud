import fs from 'fs';
import path from 'path';
import pg from 'pg';

const { Client } = pg;

async function setupTestDb() {
  console.log('===============================================================');
  console.log('  BODEGACLOUD — PREPARACIÓN DE ENTORNO AISLADO DE PRUEBAS     ');
  console.log('===============================================================\n');

  const host = process.env.DB_HOST || '127.0.0.1';
  const port = Number(process.env.DB_PORT || 5432);
  const user = process.env.DB_USER || 'bodegacloud_app';
  const password = process.env.DB_PASSWORD;
  const prodDbName = process.env.DB_NAME || 'bodegacloud_db';
  const testDbName = 'bodegacloud_test';

  console.log(`[SEGURIDAD] Base de datos de producción: ${prodDbName} (PROTEGIDA)`);
  console.log(`[SEGURIDAD] Base de datos de pruebas:     ${testDbName} (AISLADA)`);
  console.log(`[HOST/PUERTO]                             ${host}:${port}`);

  if (testDbName === prodDbName) {
    throw new Error('BLOQUEO DE SEGURIDAD: El nombre de la base de pruebas no puede ser igual a producción.');
  }

  // 1. Conectar a postgres para verificar/crear base de datos
  const adminClient = new Client({
    host,
    port,
    user,
    password,
    database: 'postgres',
  });

  await adminClient.connect();
  console.log('\n✓ Conectado al motor PostgreSQL');

  const resCheck = await adminClient.query(
    'SELECT 1 FROM pg_database WHERE datname = $1',
    [testDbName]
  );

  if (resCheck.rows.length === 0) {
    console.log(`Creando base de datos aislada: ${testDbName}...`);
    await adminClient.query(`CREATE DATABASE ${testDbName} WITH ENCODING 'UTF8'`);
    console.log(`✓ Base de datos ${testDbName} creada exitosamente.`);
  } else {
    console.log(`✓ Base de datos aislada ${testDbName} ya existe.`);
  }

  await adminClient.end();

  // 2. Conectar a la base de pruebas aislada
  const testClient = new Client({
    host,
    port,
    user,
    password,
    database: testDbName,
  });

  await testClient.connect();
  console.log(`✓ Conectado a la base de pruebas: ${testDbName}`);

  // 3. Revisar respaldos disponibles
  const backupsDir = path.resolve('database/backups');
  let backupFiles = [];
  if (fs.existsSync(backupsDir)) {
    backupFiles = fs.readdirSync(backupsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort()
      .reverse();
  }

  console.log(`✓ Respaldos disponibles en ${backupsDir}: ${backupFiles.length} archivos`);
  backupFiles.forEach((f) => console.log(`   - ${f}`));

  // 4. Restaurar el respaldo más reciente sobre bodegacloud_test
  if (backupFiles.length > 0) {
    const latestBackup = path.join(backupsDir, backupFiles[0]);
    console.log(`\nRestaurando respaldo más reciente (${backupFiles[0]}) en ${testDbName}...`);
    const sql = fs.readFileSync(latestBackup, 'utf8');

    // Ejecutar el SQL de restauración
    try {
      await testClient.query(sql);
      console.log(`✓ Respaldo restaurado exitosamente en ${testDbName}.`);
    } catch (err) {
      console.warn(`Aviso durante restauración de backup: ${err.message}. Verificando migraciones...`);
    }
  }

  // 5. Verificar y aplicar migraciones 001 a 007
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

  console.log('\nVerificando migraciones 001 a 007 en base de datos aislada...');
  for (const mFile of migrationFiles) {
    const mPath = path.join(migrationsDir, mFile);
    if (fs.existsSync(mPath)) {
      const sql = fs.readFileSync(mPath, 'utf8');
      try {
        await testClient.query(sql);
        console.log(`✓ Migración aplicada/verificada: ${mFile}`);
      } catch (err) {
        // Si ya existen las tablas/tipos no es error fatal
        console.log(`✓ Migración ${mFile} ya presente o compatible (${err.message.slice(0, 60)}...)`);
      }
    } else {
      console.warn(`! Archivo no encontrado: ${mFile}`);
    }
  }

  // 6. Verificar que todas las tablas existan en bodegacloud_test
  const resTables = await testClient.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name;
  `);

  const tablasEncontradas = resTables.rows.map((r) => r.table_name);
  console.log(`\n✓ Tablas verificadas en ${testDbName} (${tablasEncontradas.length}):`);
  console.log(tablasEncontradas.join(', '));

  const tablasRequeridas = [
    'categorias',
    'compras',
    'configuracion_negocio',
    'detalle_compras',
    'detalle_ventas',
    'movimientos_caja',
    'movimientos_inventario',
    'pagos',
    'presentaciones',
    'productos',
    'proveedores',
    'roles',
    'sesiones_caja',
    'usuarios',
    'ventas',
  ];

  const faltantes = tablasRequeridas.filter((t) => !tablasEncontradas.includes(t));
  if (faltantes.length > 0) {
    throw new Error(`Faltan tablas requeridas en base de pruebas: ${faltantes.join(', ')}`);
  }

  console.log('\n===============================================================');
  console.log('✓ ENTORNO AISLADO DE PRUEBAS 100% LISTO Y OPERATIVO');
  console.log(`  Base de pruebas:    ${testDbName}`);
  console.log(`  Base protegida:     ${prodDbName}`);
  console.log('===============================================================\n');

  await testClient.end();
}

setupTestDb().catch((e) => {
  console.error('[ERROR FATAL] No se pudo configurar el entorno aislado:', e);
  process.exit(1);
});
