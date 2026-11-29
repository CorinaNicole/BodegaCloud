import pg from 'pg';

const { Pool } = pg;

async function testPgOptions() {
  process.env.PGOPTIONS = '-c search_path=bodegacloud_test_isolated';
  const pool = new Pool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  const res = await pool.query('SHOW search_path;');
  console.log('search_path activo:', res.rows[0].search_path);

  const resTables = await pool.query("SELECT current_schema();");
  console.log('current_schema activo:', resTables.rows[0].current_schema);

  await pool.end();
}

testPgOptions().catch(console.error);
