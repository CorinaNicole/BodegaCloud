
import { useLocation } from "react-router-dom";
import {
  Bell,
  ChevronRight,
  CalendarDays,
  Menu,
  Moon,
  Sun,
} from "lucide-react";

const pageNames = {
  "/resumen": "Resumen",
  "/punto-de-venta": "Punto de venta",
  "/inventario": "Inventario",
  "/ventas": "Ventas",
  "/administracion": "Administración",
};

function Header({ onMenuClick, onToggleTheme, darkMode }) {
  const location = useLocation();

  const currentPage =
    pageNames[location.pathname] || "Resumen";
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

        <span className="hidden shrink-0 text-text-secondary sm:inline">
          Mi negocio
        </span>

        <ChevronRight
          size={15}
          className="hidden shrink-0 text-text-secondary sm:block"
        />

        <span className="truncate font-semibold text-text-primary">
          {currentPage}
        </span>
      </div>

      {/* INFORMACIÓN SUPERIOR */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        {/* Estado de caja */}
        <span className="hidden items-center gap-1.5 rounded-md border border-green-200 bg-green-50 px-2.5 py-1 text-xs font-medium text-success sm:flex dark:border-emerald-800 dark:bg-emerald-950">
          <span className="h-1.5 w-1.5 rounded-full bg-success" />
          Caja abierta
        </span>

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
