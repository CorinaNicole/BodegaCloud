
import { Navigate, Route, Routes } from "react-router-dom";

import MainLayout from "../components/layout/MainLayout";
import LoginPage from "../features/auth/pages/LoginPage";
import DashboardPage from "../features/dashboard/DashboardPage";
import VentasPage from "../features/ventas/pages/VentasPage";
import InventarioPage from "../features/inventario/pages/InventarioPage";
import PuntoVentaPage from "../features/ventas/pages/PuntoVentaPage";
import AdministracionPage from "../features/administracion/pages/AdministracionPage";



// Componente temporal para las vistas pendientes
function ModulePlaceholder({ title, description }) {
  return (
    <section className="space-y-2">
      <h1 className="text-2xl font-bold text-text-primary">
        {title}
      </h1>

      <p className="text-sm text-text-secondary">
        {description}
      </p>

      <div className="mt-6 rounded-xl border border-border bg-white p-8 text-center shadow-sm">
        <h2 className="font-semibold text-text-primary">
          {title}
        </h2>

        <p className="mt-2 text-sm text-text-secondary">
          Esta sección se desarrollará en los siguientes niveles.
        </p>
      </div>
    </section>
  );
}

function AppRoutes({ darkMode, onToggleTheme }) {
  return (
    <Routes>
      {/* LOGIN SIN SIDEBAR NI HEADER */}
      <Route path="/login" element={<LoginPage />} />

      {/* SISTEMA PRINCIPAL */}
      <Route element={<MainLayout darkMode={darkMode} onToggleTheme={onToggleTheme} />}>
        {/* RUTA PRINCIPAL */}
        <Route
          path="/"
          element={<Navigate to="/login" replace />}
        />

        {/* DASHBOARD */}
        <Route
          path="/resumen"
          element={<DashboardPage />}
        />

        {/* PUNTO DE VENTA */}
        <Route
          path="/punto-de-venta"
          element={<PuntoVentaPage />}
        />

        {/* INVENTARIO */}
        <Route
          path="/inventario"
          element={<InventarioPage />}
        />
        

        {/* HISTORIAL DE VENTAS */}
        <Route
          path="/ventas"
          element={<VentasPage />}
        />


        {/* ADMINISTRACIÓN */}
        <Route
          path="/administracion"
          element={<AdministracionPage />}
        />

      </Route>

      {/* RUTA DESCONOCIDA */}
      <Route
        path="*"
        element={<Navigate to="/login" replace />}
      />
      </Routes>

  );
}

export default AppRoutes;
