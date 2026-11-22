
import { Link } from "react-router-dom";
import {
  CalendarDays,
  Plus,
  Wallet,
  ReceiptText,
  ChartNoAxesCombined,
  Package,
  ArrowUpRight,
  ArrowRight,
  Cloud,
} from "lucide-react";
import { useEffect, useState } from "react";
const ventasPorHora = [
  { hora: "08:00", valor: 85 },
  { hora: "09:00", valor: 110 },
  { hora: "10:00", valor: 130 },
  { hora: "11:00", valor: 150 },
  { hora: "12:00", valor: 162 },
  { hora: "13:00", valor: 175 },
  { hora: "14:00", valor: 135 },
  { hora: "15:00", valor: 150 },
  { hora: "16:00", valor: 95 },
];
const mediosPago = [
  { nombre: "Efectivo", monto: 508.5, porcentaje: 41 },
  { nombre: "Yape", monto: 426, porcentaje: 34 },
  { nombre: "Tarjeta", monto: 214, porcentaje: 17 },
  { nombre: "Plin", monto: 100, porcentaje: 8 },
];
const ultimasVentas = [
  { codigo: "B001-000128", hora: "16:42", pago: "Yape", total: 22.5 },
  { codigo: "B001-000127", hora: "16:35", pago: "Efectivo", total: 15 },
  { codigo: "B001-000126", hora: "16:28", pago: "Tarjeta", total: 38 },
  { codigo: "B001-000125", hora: "16:20", pago: "Plin", total: 12.5 },
];
const alertas = [
  { nombre: "Leche Gloria 400 g", detalle: "4 un. disponibles", agotado: false },
  { nombre: "Aceite Primor 1 L", detalle: "3 un. disponibles", agotado: false },
  { nombre: "Azúcar rubia 1 kg", detalle: "Sin existencias", agotado: true },
];
function formatoSoles(valor) {
  return `S/ ${valor.toFixed(2)}`;
}
function TarjetaIndicador({ titulo, valor, detalle, icono: Icono, positivo }) {
  return (
    <div className="rounded-xl border border-gray-200 dark:border-border bg-surface p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-gray-500 dark:text-text-secondary">{titulo}</p>
        <Icono size={17} className="text-gray-400 dark:text-text-secondary" />
      </div>
      <h2 className="mt-3 text-2xl font-semibold text-gray-800 dark:text-text-primary">
        {valor}
      </h2>
      <p className={`mt-2 text-xs ${positivo ? "text-emerald-600 dark:text-emerald-300" : "text-gray-400 dark:text-text-secondary"}`}>
        {detalle}
      </p>
    </div>
  );
}
export default function DashboardPage() {
  const [animarGraficos, setAnimarGraficos] = useState(false);

  useEffect(() => {
    const temporizador = setTimeout(() => {
      setAnimarGraficos(true);
    }, 150);

    return () => clearTimeout(temporizador);
  }, []);
  return (
    <div className="space-y-5 pb-5">
      {/* ENCABEZADO */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-gray-800 dark:text-text-primary">
            Tu negocio, de un vistazo
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-text-secondary">
            Esto es lo que pasa hoy en Bodega San Martín.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-gray-200 dark:border-border bg-surface px-3 py-2 text-xs text-gray-600 dark:text-text-secondary">
            <CalendarDays size={15} />
            Hoy, 03 nov
          </div>
          <Link
            to="/punto-de-venta"
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-indigo-700"
          >
            <Plus size={16} />
            Nueva venta
          </Link>
        </div>
      </div>
      {/* INDICADORES */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <TarjetaIndicador
          titulo="Ventas de hoy"
          valor="S/ 1,248.50"
          detalle="↗ 12.4% vs. ayer"
          icono={Wallet}
          positivo
        />
        <TarjetaIndicador
          titulo="Ventas completadas"
          valor="68"
          detalle="8 ventas más que ayer"
          icono={ReceiptText}
          positivo
        />
        <TarjetaIndicador
          titulo="Ticket promedio"
          valor="S/ 18.36"
          detalle="Por venta completada"
          icono={ChartNoAxesCombined}
        />
        <TarjetaIndicador
          titulo="Productos por reponer"
          valor="8"
          detalle="6 con stock bajo · 2 agotados"
          icono={Package}
        />
      </div>
      {/* GRAFICO Y MEDIOS DE PAGO */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <section className="rounded-xl border border-gray-200 dark:border-border bg-surface p-4 shadow-sm xl:col-span-2">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-sm font-semibold text-gray-800 dark:text-text-primary">
                Ventas del día
              </h2>
              <p className="mt-1 text-xs text-gray-400 dark:text-text-secondary">
                Importe vendido por hora
              </p>
            </div>
            <span className="rounded bg-indigo-50 dark:bg-indigo-950 px-2 py-1 text-xs text-indigo-600 dark:text-indigo-300">
              Hoy
            </span>
          </div>
          <div className="mt-5 flex h-56 gap-3">
            <div className="flex w-9 flex-col justify-between pb-6 text-[10px] text-gray-400 dark:text-text-secondary">
              <span>S/ 200</span>
              <span>150</span>
              <span>100</span>
              <span>50</span>
              <span>0</span>
            </div>
            <div className="flex min-w-0 flex-1 items-end justify-between gap-2 border-b border-gray-100 dark:border-border pb-6">
              {ventasPorHora.map((venta, indice) => (
                <div
                  key={venta.hora}
                  className="relative flex h-full min-w-0 flex-1 items-end"
                  title={`${venta.hora} - ${formatoSoles(venta.valor)}`}
                >
                  <div
                    className={`w-full rounded-t-sm transition-[height] duration-1000 ease-out motion-reduce:transition-none ${
                      indice === ventasPorHora.length - 1
                        ? "bg-indigo-600"
                        : "bg-indigo-200 dark:bg-indigo-800"
                    }`}
                    style={{
                      height: animarGraficos ? `${(venta.valor / 200) * 100}%` : "0%",
                      transitionDelay: `${indice * 70}ms`,
                    }}
                  />
                  <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[9px] text-gray-400 dark:text-text-secondary">
                    {venta.hora.slice(0, 2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="rounded-xl border border-gray-200 dark:border-border bg-surface p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-800 dark:text-text-primary">
            Medios de pago
          </h2>
          <div className="mt-6 space-y-5">
            {mediosPago.map((medio, indice) => (
              <div key={medio.nombre}>
                <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                  <span className="text-gray-500 dark:text-text-secondary">{medio.nombre}</span>
                  <span className="font-medium text-gray-700 dark:text-text-primary">
                    {formatoSoles(medio.monto)}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-background">
                  <div
                    className="h-full rounded-full bg-indigo-500 transition-[width] duration-1000 ease-out motion-reduce:transition-none"
                    style={{
                      width: animarGraficos ? `${medio.porcentaje}%` : "0%",
                      transitionDelay: `${indice * 120}ms`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
      {/* ULTIMAS VENTAS E INVENTARIO */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <section className="overflow-hidden rounded-xl border border-gray-200 dark:border-border bg-surface shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between gap-2 p-4">
            <h2 className="text-sm font-semibold text-gray-800 dark:text-text-primary">
              Últimas ventas
            </h2>
            <Link
              to="/ventas"
              className="flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-300 hover:underline"
            >
              Ver historial <ArrowRight size={13} />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="bg-gray-50 dark:bg-background text-gray-400 dark:text-text-secondary">
                <tr>
                  <th className="px-4 py-3 font-medium">Comprobante</th>
                  <th className="px-4 py-3 font-medium">Hora</th>
                  <th className="px-4 py-3 font-medium">Pago</th>
                  <th className="px-4 py-3 font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody>
                {ultimasVentas.map((venta) => (
                  <tr key={venta.codigo} className="border-t border-gray-100 dark:border-border">
                    <td className="px-4 py-3 font-medium text-gray-700 dark:text-text-primary">
                      {venta.codigo}
                    </td>
                    <td className="px-4 py-3 text-gray-500 dark:text-text-secondary">{venta.hora}</td>
                    <td className="px-4 py-3 text-gray-500 dark:text-text-secondary">{venta.pago}</td>
                    <td className="px-4 py-3 text-gray-500 dark:text-text-secondary">
                      {formatoSoles(venta.total)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-emerald-50 dark:bg-emerald-950 px-2 py-1 text-emerald-600 dark:text-emerald-300">
                        Completada
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="self-start rounded-xl border border-gray-200 dark:border-border bg-surface p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-800 dark:text-text-primary">
              Atención al inventario
            </h2>
            <Package size={16} className="text-gray-400 dark:text-text-secondary" />
          </div>
          <div className="mt-4 space-y-4">
            {alertas.map((alerta) => (
              <div key={alerta.nombre} className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-gray-700 dark:text-text-primary">
                    {alerta.nombre}
                  </p>
                  <p className="mt-1 text-[11px] text-gray-400 dark:text-text-secondary">
                    {alerta.detalle}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded px-2 py-1 text-[10px] ${
                    alerta.agotado
                      ? "bg-red-50 text-red-500 dark:bg-red-950 dark:text-red-300"
                      : "bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-300"
                  }`}
                >
                  {alerta.agotado ? "Agotado" : "Stock bajo"}
                </span>
              </div>
            ))}
          </div>
          <Link
            to="/inventario"
            className="mt-5 flex items-center gap-1 border-t border-gray-100 dark:border-border pt-4 text-xs text-indigo-600 dark:text-indigo-300 hover:underline"
          >
            Revisar los 8 productos <ArrowUpRight size={13} />
          </Link>
        </section>
      </div>
      {/* PIE */}
      <div className="flex flex-col justify-between gap-2 text-[11px] text-gray-400 dark:text-text-secondary sm:flex-row">
        <span className="flex items-center gap-2">
          <Cloud size={14} className="text-emerald-500" />
          Todo al día · Última sincronización 16:43
        </span>
        <span>Los importes incluyen IGV.</span>
      </div>
    </div>
  );
}
