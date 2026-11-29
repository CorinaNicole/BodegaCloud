import { useState } from "react";
import { flushSync } from "react-dom";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import AppRoutes from "./routes/AppRoutes";

function App() {
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem("bodegacloud-theme") === "dark";
    } catch {
      return false;
    }
  });

  function applyTheme(nextDarkMode) {
    setDarkMode(nextDarkMode);
    try {
      localStorage.setItem("bodegacloud-theme", nextDarkMode ? "dark" : "light");
    } catch {
      // El tema sigue disponible mientras la aplicación está abierta.
    }
  }

  function toggleTheme() {
    const nextDarkMode = !darkMode;
    if (
      !document.startViewTransition ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      applyTheme(nextDarkMode);
      return;
    }

    document.startViewTransition(() => {
      flushSync(() => applyTheme(nextDarkMode));
    });
  }

  return (
    <BrowserRouter>
      <AuthProvider>
        <div data-theme={darkMode ? "dark" : undefined}>
          <AppRoutes darkMode={darkMode} onToggleTheme={toggleTheme} />
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
