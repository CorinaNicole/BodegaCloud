import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Bell,
  CalendarDays,
  Menu,
  Moon,
  Sun,
} from "lucide-react";
import { cajaService } from "../../services/cajaService";

const pageNames = {
  "/resumen": "Dashboard",
  "/punto-de-venta": "Nueva venta",
  "/ventas": "Historial de ventas",
  "/productos": "Productos",
  "/categorias": "Categorías",
  "/inventario": "Inventario",
  "/compras": "Compras",
  "/proveedores": "Proveedores",
  "/caja": "Cajas y cierres",
  "/reportes": "Reportes",
  "/usuarios": "Usuarios",
  "/administracion": "Configuración",
};

function Header({ onMenuClick, onToggleTheme, darkMode }) {
  const location = useLocation();
  const [cajaEstado, setCajaEstado] = useState(null);

  useEffect(() => {
    let activo = true;
    cajaService
      .obtenerCajaActual()
      .then((caja) => {
        if (activo) {
          setCajaEstado({ abierta: Boolean(caja), id: caja?.id });
        }
      })
      .catch(() => {
        if (activo) {
          setCajaEstado({ abierta: false });
        }
      });

    return () => {
      activo = false;
    };
  }, [location.pathname]);

  const currentPage =
    pageNames[location.pathname] || "Dashboard";
  const themeLabel = darkMode ? "Activar modo claro" : "Activar modo oscuro";

  const currentDate = new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date());

  return (
    <header className="flex min-h-[65px] items-center justify-between gap-2 border-b border-border bg-surface px-3 sm:px-6">
      {/* UBICACIÓN ACTUAL */}
      <div className="flex min-w-0 items-center gap-2 text-sm">
        {/* Botón de menú móvil */}
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Abrir menú"
          aria-controls="mobile-sidebar"
          className="shrink-0 rounded-lg p-2 text-text-primary hover:bg-background lg:hidden"
        >
          <Menu size={21} />
        </button>

        <span className="truncate text-sm sm:text-base font-semibold text-text-primary">
          {currentPage}
        </span>
      </div>

      {/* INFORMACIÓN SUPERIOR */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        {/* Estado de caja dinámico */}
        {cajaEstado !== null && (
          <Link
            to="/caja"
            title={
              cajaEstado.abierta
                ? `Caja abierta #${cajaEstado.id} - Clic para ver detalles`
                : "Caja cerrada - Clic para abrir sesión"
            }
            className={`hidden items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition sm:flex ${
              cajaEstado.abierta
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/40"
                : "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/40"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                cajaEstado.abierta
                  ? "bg-emerald-500 animate-pulse"
                  : "bg-amber-500"
              }`}
            />
            {cajaEstado.abierta ? "Caja abierta" : "Caja cerrada"}
          </Link>
        )}

        {/* Fecha */}
        <div className="hidden items-center gap-1.5 text-xs text-text-secondary md:flex">
          <CalendarDays size={15} />
          {currentDate}
        </div>

        {onToggleTheme && (
          <button
            type="button"
            title={themeLabel}
            aria-label={themeLabel}
            onClick={onToggleTheme}
            className="rounded-lg p-2 text-text-secondary hover:bg-background hover:text-text-primary focus-visible:outline-2 focus-visible:outline-brand-500"
          >
            {darkMode ? <Moon size={19} aria-hidden="true" /> : <Sun size={19} aria-hidden="true" />}
          </button>
        )}

        {/* Notificaciones */}
        <button
          type="button"
          title="Notificaciones"
          aria-label="Notificaciones"
          className="relative rounded-lg p-2 text-text-secondary hover:bg-background"
        >
          <Bell size={19} />

          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-danger" />
        </button>
      </div>
    </header>
  );
}

export default Header;
