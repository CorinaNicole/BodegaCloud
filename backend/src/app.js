import express from "express";

import categoriasRoutes from "./routes/categorias.routes.js";
import productosRoutes from "./routes/productos.routes.js";
import authRoutes from "./routes/auth.routes.js";

const app = express();

app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));

// Verificar funcionamiento de la API
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    message: "API de BodegaCloud funcionando",
  });
});

// Rutas de autenticación
app.use("/api/auth", authRoutes);

// Rutas de categorías
app.use("/api/categorias", categoriasRoutes);

// Rutas de productos
app.use("/api/productos", productosRoutes);

export default app;
