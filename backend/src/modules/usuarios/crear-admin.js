import bcrypt from "bcryptjs";
import { createInterface } from "node:readline";
import pool from "../../config/database.js";

const rl = createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: true,
});

function solicitar(texto) {
  return new Promise((resolve) => rl.question(texto, resolve));
}

async function solicitarPassword() {
  if (!process.stdin.isTTY) {
    throw new Error("Ejecuta este script en una terminal interactiva.");
  }

  process.stdout.write("Contraseña del administrador: ");
  const password = await new Promise((resolve, reject) => {
    let valor = "";

    const onData = (datos) => {
      for (const caracter of datos.toString()) {
        if (caracter === "\r" || caracter === "\n") {
          process.stdin.off("data", onData);
          process.stdin.setRawMode(false);
          process.stdout.write("\n");
          resolve(valor);
          return;
        }
        if (caracter === "\u0003") {
          process.stdin.setRawMode(false);
          reject(new Error("Operación cancelada"));
          return;
        }
        if (caracter === "\u007f" || caracter === "\b") {
          valor = valor.slice(0, -1);
        } else {
          valor += caracter;
        }
      }
    };

    process.stdin.setRawMode(true);
    process.stdin.on("data", onData);
  });

  return password;
}

async function main() {
  const nombre = (await solicitar("Nombre del administrador: ")).trim();
  const email = (await solicitar("Correo electrónico: ")).trim().toLowerCase();
  const password = await solicitarPassword();

  if (!nombre || nombre.length > 100) {
    throw new Error("El nombre debe tener entre 1 y 100 caracteres.");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) {
    throw new Error("El correo electrónico no es válido.");
  }

  if (password.length < 12 || Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("La contraseña debe tener entre 12 y 72 bytes.");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const resultado = await pool.query(
    `INSERT INTO usuarios (rol_id, nombre, email, password_hash)
     SELECT id, $1, $2, $3
     FROM roles
     WHERE nombre = 'ADMINISTRADOR' AND activo = TRUE
     RETURNING id, nombre, email, rol_id`,
    [nombre, email, passwordHash],
  );

  if (resultado.rowCount === 0) {
    throw new Error("No se encontró el rol ADMINISTRADOR activo.");
  }

  console.log("Administrador creado correctamente:");
  console.log(resultado.rows[0]);
}

try {
  await main();
} catch (error) {
  if (error.code === "23505") {
    console.error("Ya existe un usuario con ese correo.");
  } else {
    console.error(error.message);
  }
  process.exitCode = 1;
} finally {
  rl.close();
  await pool.end();
}
