import pool from "../src/config/database.js";

async function run() {
  console.log("Iniciando migración aditiva de imagen_url...");
  await pool.query("ALTER TABLE productos ADD COLUMN IF NOT EXISTS imagen_url VARCHAR(1000);");
  await pool.query("ALTER TABLE presentaciones ADD COLUMN IF NOT EXISTS imagen_url VARCHAR(1000);");

  const resP = await pool.query(
    "SELECT column_name, data_type, character_maximum_length FROM information_schema.columns WHERE table_name = 'productos' AND column_name = 'imagen_url';"
  );
  const resPr = await pool.query(
    "SELECT column_name, data_type, character_maximum_length FROM information_schema.columns WHERE table_name = 'presentaciones' AND column_name = 'imagen_url';"
  );

  console.log("Columna en productos:", resP.rows);
  console.log("Columna en presentaciones:", resPr.rows);
  console.log("Migración completada exitosamente.");
  process.exit(0);
}

run().catch((err) => {
  console.error("Error en migración:", err);
  process.exit(1);
});
