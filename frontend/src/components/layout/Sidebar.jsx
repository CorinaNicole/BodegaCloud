import { useRef } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  ShoppingCart,
  ReceiptText,
  Package,
  Tags,
  Boxes,
  ShoppingBag,
  Truck,
  Wallet,
  BarChart3,
  Users,
  Settings,
  LogOut,
  Store,
  X,
} from "lucide-react";

import { useAuth } from "../../hooks/useAuth";

const menuItems = [
  {
    label: "Dashboard",
    path: "/resumen",
    icon: LayoutDashboard,
    adminOnly: false,
  },
  {
    label: "Nueva venta",
    path: "/punto-de-venta",
    icon: ShoppingCart,
    adminOnly: false,
  },
  {
    label: "Historial de ventas",
    path: "/ventas",
    icon: ReceiptText,
    adminOnly: false,
  },
  {
    label: "Productos",
    path: "/productos",
    icon: Package,
    adminOnly: false,
  },
  {
    label: "Categorías",
    path: "/categorias",
    icon: Tags,
    adminOnly: false,
  },
  {
    label: "Inventario",
    path: "/inventario",
    icon: Boxes,
    adminOnly: false,
  },
  {
    label: "Compras",
    path: "/compras",
    icon: ShoppingBag,
    adminOnly: true,
  },
  {
    label: "Proveedores",
    path: "/proveedores",
    icon: Truck,
    adminOnly: true,
  },
  {
    label: "Cajas y cierres",
    path: "/caja",
    icon: Wallet,
    adminOnly: false,
  },
  {
    label: "Reportes",
    path: "/reportes",
    icon: BarChart3,
    adminOnly: true,
  },
  {
    label: "Usuarios",
    path: "/usuarios",
    icon: Users,
    adminOnly: true,
  },
];

function Sidebar({
  isOpen = false,
  onClose = () => {},
}) {
  const logoutDialog = useRef(null);
  const navigate = useNavigate();
  const { user, logout, isAdmin } = useAuth();

  function confirmLogout() {
    if (logoutDialog.current) {
      logoutDialog.current.close();
    }
    logout();
    navigate("/login", { replace: true });
  }

  const iniciales = user?.nombre
    ? user.nombre
        .split(" ")
        .filter(Boolean)
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "LM";

  const etiquetaRol =
    user?.rol === "ADMINISTRADOR"
      ? "Administradora"
      : user?.rol === "CAJERO"
      ? "Cajero"
      : user?.rol || "Personal";

  const visibleMenuItems = menuItems.filter(
    (item) => !item.adminOnly || isAdmin,
  );

  return (
    <aside
      id="mobile-sidebar"
      className={`
        fixed inset-y-0 left-0 z-50
        flex h-screen w-60 shrink-0 flex-col
        border-r border-border bg-surface
        transition-transform duration-200
        lg:sticky lg:top-0 lg:translate-x-0
        ${isOpen ? "translate-x-0" : "-translate-x-full"}
      `}
    >
      {/* LOGOTIPO */}
      <div className="flex h-[65px] shrink-0 items-center justify-between gap-2 border-b border-border px-5">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white">
            <Store size={19} strokeWidth={2} />
          </div>

          <span className="truncate text-lg font-bold tracking-tight text-text-primary">
            BodegaCloud
          </span>
        </div>

        {/* Cerrar menú en celulares */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar menú"
          className="rounded-lg p-1 text-text-secondary hover:bg-background lg:hidden"
        >
          <X size={19} />
        </button>
      </div>

      {/* MENÚ PRINCIPAL */}
      <div className="flex-1 overflow-y-auto px-3 pt-5">
        <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-wider text-text-secondary">
          Espacio de trabajo
        </p>

        <nav
          aria-label="Menú principal"
          className="space-y-1"
        >
          {visibleMenuItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                    isActive
                      ? "bg-brand-50 font-semibold text-brand-700 dark:text-violet-300"
                      : "text-text-secondary hover:bg-background hover:text-text-primary"
                  }`
                }
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* PARTE INFERIOR: CONFIGURACIÓN Y PERFIL */}
      <div className="shrink-0 border-t border-border px-3 py-3 space-y-2">
        {isAdmin && (
          <NavLink
            to="/administracion"
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                isActive
                  ? "bg-brand-50 font-semibold text-brand-700 dark:text-violet-300"
                  : "text-text-secondary hover:bg-background hover:text-text-primary"
              }`
            }
          >
            <Settings size={18} strokeWidth={1.8} />
            <span>Configuración</span>
          </NavLink>
        )}

        <div className="flex items-center gap-2 rounded-lg p-2 bg-background/50">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700 dark:text-violet-300">
            {iniciales}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-text-primary">
              {user?.nombre || "Laura Marcelo"}
            </p>

            <p className="text-[10px] text-text-secondary">
              {etiquetaRol}
            </p>
          </div>

          <button
            type="button"
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            aria-haspopup="dialog"
            onClick={() => logoutDialog.current?.showModal()}
            className="rounded-md p-1 text-text-secondary transition-colors hover:bg-background hover:text-danger"
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>

      <dialog
        ref={logoutDialog}
        aria-labelledby="logout-title"
        aria-describedby="logout-description"
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-border bg-surface p-5 shadow-xl backdrop:bg-slate-900/40"
      >
        <h2 id="logout-title" className="text-base font-semibold text-text-primary">
          ¿Quieres cerrar sesión?
        </h2>
        <p id="logout-description" className="mt-2 text-sm text-text-secondary">
          Volverás a la pantalla de inicio de sesión.
        </p>
        <form method="dialog" className="mt-5 flex justify-end gap-2">
          <button
            type="submit"
            className="rounded-lg border border-border px-4 py-2 text-sm text-text-secondary hover:bg-background"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={confirmLogout}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Aceptar
          </button>
        </form>
      </dialog>
    </aside>
  );
}

export default Sidebar;
