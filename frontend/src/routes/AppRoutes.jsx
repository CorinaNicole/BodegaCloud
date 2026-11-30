import { Navigate, Route, Routes } from "react-router-dom";

import MainLayout from "../components/layout/MainLayout";
import ProtectedRoute from "../components/shared/ProtectedRoute";
import LoginPage from "../features/auth/pages/LoginPage";
import DashboardPage from "../features/dashboard/DashboardPage";
import VentasPage from "../features/ventas/pages/VentasPage";
import PuntoVentaPage from "../features/ventas/pages/PuntoVentaPage";
import ProductosPage from "../features/productos/pages/ProductosPage";
import InventarioPage from "../features/inventario/pages/InventarioPage";
import CategoriasPage from "../features/categorias/pages/CategoriasPage";
import ComprasPage from "../features/compras/pages/ComprasPage";
import ProveedoresPage from "../features/compras/pages/ProveedoresPage";
import CajasPage from "../features/caja/pages/CajasPage";
import ReportesPage from "../features/reportes/pages/ReportesPage";
import AdministracionPage from "../features/administracion/pages/AdministracionPage";
import { useAuth } from "../hooks/useAuth";

function AppRoutes({ darkMode, onToggleTheme }) {
  const { isAuthenticated, user, loading } = useAuth();

  const homePath = user?.rol === "CAJERO" ? "/punto-de-venta" : "/resumen";

  return (
    <Routes>
      {/* LOGIN SIN SIDEBAR NI HEADER */}
      <Route
        path="/login"
        element={
          isAuthenticated && !loading ? (
            <Navigate to={homePath} replace />
          ) : (
            <LoginPage />
          )
        }
      />

      {/* SISTEMA PRINCIPAL PROTEGIDO */}
      <Route
        element={
          <ProtectedRoute allowedRoles={["ADMINISTRADOR", "CAJERO"]}>
            <MainLayout darkMode={darkMode} onToggleTheme={onToggleTheme} />
          </ProtectedRoute>
        }
      >
        {/* RUTA PRINCIPAL */}
        <Route
          path="/"
          element={
            <Navigate
              to={isAuthenticated ? homePath : "/login"}
              replace
            />
          }
        />

        {/* 1. DASHBOARD */}
        <Route path="/resumen" element={<DashboardPage />} />

        {/* 2. NUEVA VENTA */}
        <Route path="/punto-de-venta" element={<PuntoVentaPage />} />
        <Route path="/ventas/nueva" element={<Navigate to="/punto-de-venta" replace />} />

        {/* 3. HISTORIAL DE VENTAS */}
        <Route path="/ventas" element={<VentasPage />} />

        {/* 4. PRODUCTOS */}
        <Route path="/productos" element={<ProductosPage />} />

        {/* 5. CATEGORÍAS */}
        <Route path="/categorias" element={<CategoriasPage />} />

        {/* 6. INVENTARIO */}
        <Route path="/inventario" element={<InventarioPage />} />

        {/* 7. COMPRAS (ADMINISTRADOR) */}
        <Route
          path="/compras"
          element={
            <ProtectedRoute allowedRoles={["ADMINISTRADOR"]}>
              <ComprasPage />
            </ProtectedRoute>
          }
        />

        {/* 8. PROVEEDORES (ADMINISTRADOR) */}
        <Route
          path="/proveedores"
          element={
            <ProtectedRoute allowedRoles={["ADMINISTRADOR"]}>
              <ProveedoresPage />
            </ProtectedRoute>
          }
        />

        {/* 9. CAJAS Y CIERRES */}
        <Route path="/caja" element={<CajasPage />} />

        {/* 10. REPORTES (ADMINISTRADOR) */}
        <Route
          path="/reportes"
          element={
            <ProtectedRoute allowedRoles={["ADMINISTRADOR"]}>
              <ReportesPage />
            </ProtectedRoute>
          }
        />

        {/* 11. USUARIOS (ADMINISTRADOR) */}
        <Route
          path="/usuarios"
          element={
            <ProtectedRoute allowedRoles={["ADMINISTRADOR"]}>
              <AdministracionPage />
            </ProtectedRoute>
          }
        />

        {/* CONFIGURACIÓN (ADMINISTRADOR) */}
        <Route
          path="/administracion"
          element={
            <ProtectedRoute allowedRoles={["ADMINISTRADOR"]}>
              <AdministracionPage />
            </ProtectedRoute>
          }
        />
      </Route>

      {/* RUTA DESCONOCIDA */}
      <Route
        path="*"
        element={<Navigate to={isAuthenticated ? homePath : "/login"} replace />}
      />
    </Routes>
  );
}

export default AppRoutes;
