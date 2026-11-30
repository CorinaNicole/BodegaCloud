import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  LogIn,
  Box,
  ShoppingCart,
  ChartNoAxesColumnIncreasing,
  CircleAlert,
} from "lucide-react";

import { useAuth } from "../../../hooks/useAuth";
import logo from "../../../assets/images/BodegaCloud_ Gestión y Punto de Venta.png";
import fondo from "../../../assets/images/fondobodega.jpg";

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isAuthenticated, user, loading: authLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  const defaultDestination = user?.rol === "CAJERO" ? "/punto-de-venta" : "/resumen";
  const from = location.state?.from?.pathname || defaultDestination;

  useEffect(() => {
    if (isAuthenticated && !authLoading) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, authLoading, navigate, from]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setCargando(true);

    try {
      const data = await login(email, password, remember);
      const destino =
        location.state?.from?.pathname ||
        (data.usuario?.rol === "CAJERO" ? "/punto-de-venta" : "/resumen");
      navigate(destino, { replace: true });
    } catch (err) {
      setError(err.message || "Credenciales incorrectas o error en el servidor");
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-surface">
      {/* COLUMNA IZQUIERDA */}
      <section className="login-panel relative isolate flex min-h-screen w-full flex-col bg-gradient-to-b from-violet-50 via-white to-white px-4 sm:px-6 py-6 sm:py-8 dark:from-[#211934] dark:via-surface dark:to-surface md:w-[46%] md:px-10 lg:px-12">
        {/* LOGOTIPO */}
        <div className="flex justify-center pt-3 sm:pt-5">
          <img
            src={logo}
            alt="BodegaCloud"
            className="w-[500px] max-w-full h-auto translate-x-0 md:-translate-x-4 object-contain dark:invert dark:hue-rotate-180"
          />
        </div>

        {/* FORMULARIO */}
        <div className="mx-auto flex w-full max-w-[480px] translate-x-0 md:translate-x-[10px] flex-1 flex-col justify-center pt-2 sm:pt-4 pb-8 sm:pb-12">
          <form
            onSubmit={handleSubmit}
            className="space-y-4 sm:space-y-6 rounded-3xl border border-violet-100 bg-surface p-4 sm:p-9 shadow-xl shadow-violet-950/5 dark:border-border dark:shadow-black/25"
          >
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-text-primary">
              Bienvenido de nuevo
            </h1>

            {error && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
              >
                <CircleAlert size={16} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* CORREO */}
            <div>
              <label
                htmlFor="login-email"
                className="mb-2 block text-sm font-medium text-text-primary"
              >
                Correo electrónico
              </label>
              <div className="relative">
                <Mail
                  size={17}
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-text-secondary"
                />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="Correo electrónico"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background py-3.5 pl-10 pr-3 text-sm text-text-primary outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-100 dark:focus:ring-violet-900"
                />
              </div>
            </div>

            {/* CONTRASEÑA */}
            <div>
              <label
                htmlFor="login-password"
                className="mb-2 block text-sm font-medium text-text-primary"
              >
                Contraseña
              </label>
              <div className="relative">
                <LockKeyhole
                  size={17}
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-text-secondary"
                />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="Contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background py-3.5 pl-10 pr-11 text-sm text-text-primary outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-100 dark:focus:ring-violet-900"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={
                    showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-text-secondary"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {/* RECORDAR Y RECUPERAR */}
            <div className="flex flex-wrap items-center justify-between gap-2 py-1 text-xs">
              <label className="flex cursor-pointer items-center gap-2 text-slate-600 dark:text-text-secondary">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="accent-violet-700"
                />
                Recordar mi sesión
              </label>

              <a
                href="#recuperar"
                className="font-medium text-violet-700 dark:text-violet-300 hover:underline"
              >
                ¿Olvidaste tu contraseña?
              </a>
            </div>

            {/* INICIAR SESIÓN */}
            <button
              type="submit"
              disabled={cargando}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-4 text-sm font-semibold text-white shadow-md transition hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {cargando ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Iniciando sesión...</span>
                </>
              ) : (
                <>
                  <LogIn size={17} />
                  <span>Iniciar sesión</span>
                </>
              )}
            </button>
          </form>
        </div>
      </section>

      {/* COLUMNA DERECHA */}
      <section
        className="relative hidden min-h-screen flex-1 items-center justify-center bg-cover bg-center md:flex"
        style={{ backgroundImage: `url("${fondo}")` }}
      >
        <div className="absolute inset-0 bg-black/30 dark:bg-black/55" />

        {/* PANEL INFORMATIVO */}
        <div className="relative z-10 w-[85%] max-w-[340px] space-y-5 rounded-2xl border border-white/10 bg-[#251d2b]/90 p-6 text-white shadow-xl">
          {[
            {
              icon: Box,
              title: "Control de inventario",
              description: "Gestiona tus productos y stock",
            },
            {
              icon: ShoppingCart,
              title: "Punto de venta",
              description: "Registra tus ventas de forma rápida",
            },
            {
              icon: ChartNoAxesColumnIncreasing,
              title: "Reportes",
              description: "Consulta ventas y movimientos de tu bodega",
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div key={item.title} className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-800">
                  <Icon size={19} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold">{item.title}</h3>
                  <p className="mt-0.5 text-xs text-white/65">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default LoginPage;
