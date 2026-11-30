import express from "express";

import categoriasRoutes from "./routes/categorias.routes.js";
import productosRoutes from "./routes/productos.routes.js";
import authRoutes from "./routes/auth.routes.js";
import presentacionesRoutes from "./routes/presentaciones.routes.js";
import inventarioRoutes from "./routes/inventario.routes.js";
import proveedoresRoutes from "./routes/proveedores.routes.js";
import comprasRoutes from "./routes/compras.routes.js";
import ventasRoutes from "./routes/ventas.routes.js";
import cajaRoutes from "./routes/caja.routes.js";
import catalogoExternoRoutes from "./routes/catalogo-externo.routes.js";
import usuariosRoutes from "./routes/usuarios.routes.js";
import configuracionRoutes from "./routes/configuracion.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import uploadRoutes from "./routes/upload.routes.js";
import { UPLOAD_DIR } from "./utils/imageStorage.js";

const app = express();

app.disable("x-powered-by");

// Configuración de CORS segura y configurable para desarrollo y producción
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim())
    : ["*"];

  if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin || "*");
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, PATCH, DELETE, OPTIONS"
    );
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, X-Requested-With"
    );
    if (origin) {
      res.setHeader("Access-Control-Allow-Credentials", "true");
    }
  }

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

app.use(express.json({ limit: "10mb" }));

// Servir archivos multimedia e imágenes de productos de manera estática y persistente
app.use("/uploads/productos", express.static(UPLOAD_DIR));

// Verificar funcionamiento de la API
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    message: "API de BodegaCloud funcionando",
  });
});

// Rutas de autenticación
app.use("/api/auth", authRoutes);

// Rutas de usuarios (gestión administrativa)
app.use("/api/usuarios", usuariosRoutes);

// Rutas de configuración comercial
app.use("/api/configuracion", configuracionRoutes);

// Rutas de métricas y dashboard
app.use("/api/dashboard", dashboardRoutes);

// Rutas de categorías
app.use("/api/categorias", categoriasRoutes);

// Rutas de productos
app.use("/api/productos", productosRoutes);

// Rutas de presentaciones
app.use("/api/presentaciones", presentacionesRoutes);

// Rutas de inventario
app.use("/api/inventario", inventarioRoutes);

// Rutas de proveedores
app.use("/api/proveedores", proveedoresRoutes);

// Rutas de compras
app.use("/api/compras", comprasRoutes);

// Rutas de ventas
app.use("/api/ventas", ventasRoutes);

// Rutas de caja
app.use("/api/caja", cajaRoutes);

// Rutas de catálogo externo (Open Food Facts / verificación local)
app.use("/api/catalogo-externo", catalogoExternoRoutes);

// Rutas de subida de imágenes y archivos
app.use("/api/upload", uploadRoutes);

export default app;
