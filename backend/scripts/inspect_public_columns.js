import pg from 'pg';

const { Client } = pg;
const client = new Client({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

async function run() {
  await client.connect();
  const res = await client.query(`
    SELECT table_name, column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
    ORDER BY table_name, ordinal_position;
  `);

  const colsByTable = {};
  res.rows.forEach(r => {
    if (!colsByTable[r.table_name]) colsByTable[r.table_name] = [];
    colsByTable[r.table_name].push(r.column_name);
  });

  console.log(JSON.stringify(colsByTable, null, 2));
  await client.end();
}

run().catch(console.error);
