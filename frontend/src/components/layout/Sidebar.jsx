
import { useRef } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  ReceiptText,
  Settings,
  CircleHelp,
  LogOut,
  Store,
  ChevronDown,
  X,
} from "lucide-react";

const menuItems = [
  {
    label: "Resumen",
    path: "/resumen",
    icon: LayoutDashboard,
  },
  {
    label: "Punto de venta",
    path: "/punto-de-venta",
    icon: ShoppingCart,
  },
  {
    label: "Inventario",
    path: "/inventario",
    icon: Package,
  },
  {
    label: "Ventas",
    path: "/ventas",
    icon: ReceiptText,
  },
  {
    label: "Administración",
    path: "/administracion",
    icon: Settings,
  },
];

function Sidebar({
  isOpen = false,
  onClose = () => {},
}) {
  const logoutDialog = useRef(null);
  const navigate = useNavigate();

  function confirmLogout() {
    logoutDialog.current.close();
    navigate("/login", { replace: true });
  }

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

      {/* NEGOCIO */}
      <div className="px-3 pt-5">
        <div className="flex w-full items-center justify-between rounded-lg border border-border bg-surface p-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-text-primary">
              Bodega San Martín
            </p>

            <p className="mt-1 text-xs text-text-secondary">
              Pueblo Libre, Lima
            </p>
          </div>

          <ChevronDown
            size={16}
            className="shrink-0 text-text-secondary"
          />
        </div>
      </div>

      {/* MENÚ PRINCIPAL */}
      <div className="mt-6 flex-1 overflow-y-auto px-3">
        <p className="mb-3 px-2 text-[10px] font-bold uppercase tracking-wider text-text-secondary">
          Espacio de trabajo
        </p>

        <nav
          aria-label="Menú principal"
          className="space-y-1"
        >
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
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

      {/* PARTE INFERIOR */}
      <div className="shrink-0 border-t border-border px-3 py-4">
        <button
          type="button"
          className="mb-4 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-text-secondary hover:bg-background"
        >
          <CircleHelp size={18} />
          <span>Centro de ayuda</span>
        </button>

        <div className="flex items-center gap-2 rounded-lg p-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700 dark:text-violet-300">
            MQ
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-text-primary">
              Mariana Quiñupe
            </p>

            <p className="text-[10px] text-text-secondary">
              Administradora
            </p>
          </div>

          <button
            type="button"
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            aria-haspopup="dialog"
            onClick={() => logoutDialog.current.showModal()}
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
