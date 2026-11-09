
import { useState } from "react";
import {
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  LogIn,
  Store,
  Box,
  ShoppingCart,
  ChartNoAxesColumnIncreasing,
} from "lucide-react";


import logo from "../../../assets/images/BodegaCloud_ Gestión y Punto de Venta.png";
import fondo from "../../../assets/images/fondobodega.jpg";

function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);

  const handleSubmit = (event) => {
    event.preventDefault();
    // La autenticación real se implementará después.
    console.log("Formulario validado");
  };

  return (
    <div className="flex min-h-screen bg-white">
      {/* COLUMNA IZQUIERDA */}
      <section className="flex min-h-screen w-full flex-col bg-gradient-to-b from-violet-50 via-white to-white px-6 py-8 md:w-[46%] md:px-10 lg:px-12">

        {/* LOGOTIPO */}
        <div className="flex justify-center pt-5">
          <img
            src={logo}
            alt="BodegaCloud"
            className="w-[500px] max-w-none h-auto object-contain"
          />
        </div>

        {/* FORMULARIO */}
        <div className="mx-auto flex w-full max-w-[360px] flex-1 flex-col justify-center py-12">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Bienvenido de nuevo 👋
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Inicia sesión para acceder a tu bodega.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-3">
            {/* CORREO */}
            <div className="relative">
              <Mail
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="Correo electrónico"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-100"
              />
            </div>

            {/* CONTRASEÑA */}
            <div className="relative">
              <LockKeyhole
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="Contraseña"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-11 text-sm outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-100"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            {/* RECORDAR Y RECUPERAR */}
            <div className="flex flex-wrap items-center justify-between gap-2 py-1 text-xs">
              <label className="flex cursor-pointer items-center gap-2 text-slate-600">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="accent-violet-700"
                />
                Recordar mi sesión
              </label>

              <a href="#recuperar" className="font-medium text-violet-700 hover:underline">
                ¿Olvidaste tu contraseña?
              </a>
            </div>

            {/* INICIAR SESIÓN */}
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-violet-800"
            >
              <LogIn size={17} />
              Iniciar sesión
            </button>
          </form>

          {/* SEPARADOR */}
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[10px] uppercase text-slate-400">
              O continúa con
            </span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          {/* GOOGLE */}
          <button
            type="button"
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            <span className="text-lg font-bold text-blue-500">G</span>
            Acceder con Google
          </button>
        </div>

        {/* REGISTRO */}
        <div className="mx-auto flex w-full max-w-[360px] items-center justify-between gap-3 border-t border-slate-100 py-5 text-xs">
          <span className="flex items-center gap-2 text-slate-600">
            <Store size={16} className="text-violet-700" />
            ¿Eres nuevo en la bodega?
          </span>
          <a href="#registro" className="font-semibold text-violet-700 hover:underline">
            Registrar usuario
          </a>
        </div>
      </section>

      {/* COLUMNA DERECHA */}
      <section
        className="relative hidden min-h-screen flex-1 items-center justify-center bg-cover bg-center md:flex"
        style={{ backgroundImage: `url("${fondo}")` }}
      >
        <div className="absolute inset-0 bg-black/30" />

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
