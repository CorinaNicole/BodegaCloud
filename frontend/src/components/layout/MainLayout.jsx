
import { useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import Header from "./Header";

function MainLayout({ darkMode, onToggleTheme }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const openMenu = () => setMenuOpen(true);
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="flex min-h-screen bg-background">
      {/* Fondo oscuro en dispositivos móviles */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={closeMenu}
          aria-hidden="true"
        />
      )}

      {/* Menú lateral */}
      <Sidebar
        isOpen={menuOpen}
        onClose={closeMenu}
      />

      {/* Contenido principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          onMenuClick={openMenu}
          onToggleTheme={onToggleTheme}
          darkMode={darkMode}
        />

        <main className="min-w-0 flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default MainLayout;
