import fs from "fs";
import pg from "pg";

const { Pool } = pg;

/**
 * Configuración de TLS/SSL para conexiones a bases de datos PostgreSQL.
 * Por defecto en desarrollo local: false (conexión sin TLS).
 * En la nube (AWS RDS, Neon, Supabase, Google Cloud SQL): activa verificación estricta
 * de certificados (rejectUnauthorized: true) usando el certificado CA del proveedor.
 */
function obtenerConfiguracionSSL() {
  if (process.env.DB_SSL !== "true") {
    return false;
  }

  // En producción NUNCA se desactiva la validación de certificados por defecto
  const rejectUnauthorized = process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false";

  const configSSL = {
    rejectUnauthorized,
  };

  // Si se provee la ruta del certificado CA (ej. rds-ca-2019-root.pem o global-bundle.pem)
  if (process.env.DB_SSL_CA_PATH) {
    try {
      configSSL.ca = fs.readFileSync(process.env.DB_SSL_CA_PATH, "utf8");
    } catch (err) {
      console.error(
        `[PostgreSQL SSL] No se pudo leer el certificado CA en: ${process.env.DB_SSL_CA_PATH}`,
        err.message,
      );
    }
  } else if (process.env.DB_SSL_CA) {
    // Soporte para pasar el certificado directamente como variable multilínea
    configSSL.ca = process.env.DB_SSL_CA;
  }

  return configSSL;
}

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: obtenerConfiguracionSSL(),
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

export default pool;
