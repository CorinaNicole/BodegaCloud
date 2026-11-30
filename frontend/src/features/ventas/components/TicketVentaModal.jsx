import { useEffect, useState } from "react";
import { Printer, Plus, X, CheckCircle2, Share2, Send, MessageCircle, FileDown } from "lucide-react";
import { configuracionService } from "../../../services/configuracionService";
import { descargarTicketPDF } from "../../../utils/pdfTicketExport";

export default function TicketVentaModal({
  isOpen,
  onClose,
  venta,
  pagoInfo = null,
  onNuevaVenta = null,
  esReimpresion = false,
}) {
  const [telefono, setTelefono] = useState("");
  const [negocio, setNegocio] = useState(null);

  useEffect(() => {
    let activo = true;
    configuracionService.obtener().then((data) => {
      if (activo && data) {
        setNegocio(data);
      }
    }).catch(() => {});
    return () => { activo = false; };
  }, []);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    if (isOpen) {
      setTelefono("");
      window.addEventListener("keydown", onKeyDown);
    }
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !venta) return null;

  const soles = (valor) =>
    `S/ ${Number(valor || 0).toLocaleString("es-PE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const fechaFormateada = () => {
    const d = venta.fecha_venta || venta.creado_en || venta.fecha;
    if (!d) {
      return new Intl.DateTimeFormat("es-PE", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }).format(new Date());
    }
    try {
      const fechaObj = new Date(d);
      return new Intl.DateTimeFormat("es-PE", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }).format(fechaObj);
    } catch {
      return String(d);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDescargarPDF = () => {
    if (!venta) return;
    try {
      descargarTicketPDF(venta, negocio);
    } catch (err) {
      console.error("Error al descargar ticket en PDF:", err);
    }
  };

  const handleEnviarWhatsApp = (numeroDestino = "") => {
    const separador = "--------------------------------";
    const nombreNegocio = (negocio?.nombre_comercial?.trim() || "BodegaCloud").toUpperCase();
    let texto = `🧾 *${nombreNegocio}*\n`;
    texto += `*TICKET INTERNO DE VENTA*\n`;
    texto += `*Venta N.º ${String(venta.id).padStart(6, "0")}*\n`;
    if (negocio?.ruc && negocio.ruc.trim()) texto += `RUC: ${negocio.ruc.trim()}\n`;
    if (negocio?.direccion && negocio.direccion.trim()) texto += `📍 ${negocio.direccion.trim()}\n`;
    if (negocio?.telefono && negocio.telefono.trim()) texto += `📞 ${negocio.telefono.trim()}\n`;
    texto += `${separador}\n`;
    texto += `📅 *Fecha:* ${fechaFormateada()}\n`;
    if (cajeroNombre) {
      texto += `👤 *Atendido por:* ${cajeroNombre}\n`;
    }
    texto += `${separador}\n`;
    texto += `🛒 *DETALLE DE COMPRA:*\n`;

    items.forEach((item) => {
      const nombreItem =
        item.presentacion || item.nombre || item.producto || "Producto";
      const cant = Number(item.cantidad || 1);
      const sub = Number(
        item.subtotal ||
          item.total ||
          cant * Number(item.precio_unitario || item.precio || 0)
      );
      texto += `• ${cant}x ${nombreItem} - S/ ${sub.toFixed(2)}\n`;
    });

    texto += `${separador}\n`;
    texto += `💰 *TOTAL A PAGAR: ${soles(venta.total)}*\n`;
    if (metodoPago) {
      texto += `💳 *Método de pago:* ${metodoPago}\n`;
    }
    if (recibido != null && recibido > 0) {
      texto += `💵 *Monto recibido:* ${soles(recibido)}\n`;
    }
    if (vuelto != null && vuelto > 0) {
      texto += `🪙 *Vuelto:* ${soles(vuelto)}\n`;
    }
    texto += `${separador}\n`;
    texto += `${negocio?.texto_ticket || "TICKET INTERNO DE VENTA — NO VÁLIDO COMO COMPROBANTE TRIBUTARIO"}\n`;
    texto += `¡Muchas gracias por su compra! 🙏✨\n`;

    const textoCodificado = encodeURIComponent(texto);
    const telLimpio = numeroDestino ? numeroDestino.replace(/\D/g, "") : "";
    const url = telLimpio
      ? `https://api.whatsapp.com/send?phone=51${telLimpio}&text=${textoCodificado}`
      : `https://api.whatsapp.com/send?text=${textoCodificado}`;

    window.open(url, "_blank");
  };

  // Normalizar detalles / items
  const items = Array.isArray(venta.detalles)
    ? venta.detalles
    : Array.isArray(venta.productos)
    ? venta.productos
    : [];

  // Normalizar pagos
  const pagos = Array.isArray(venta.pagos) ? venta.pagos : [];
  const primerPago = pagos[0] || null;
  const metodoPago =
    primerPago?.metodo_pago || venta.pago || "EFECTIVO";

  const recibido =
    pagoInfo?.recibido != null
      ? Number(pagoInfo.recibido)
      : metodoPago === "EFECTIVO"
      ? Number(venta.total)
      : null;

  const vuelto =
    pagoInfo?.vuelto != null
      ? Number(pagoInfo.vuelto)
      : recibido != null && recibido > Number(venta.total)
      ? recibido - Number(venta.total)
      : 0;

  const clienteNombre =
    venta.cliente ||
    (typeof venta.observaciones === "string" &&
    venta.observaciones.startsWith("Cliente:")
      ? venta.observaciones.replace("Cliente:", "").trim()
      : venta.observaciones || "Cliente general");

  const cajeroNombre =
    venta.usuario || venta.cajero || "Laura Marcelo";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #ticket-termico, #ticket-termico * {
            visibility: visible !important;
          }
          #ticket-termico {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 80mm !important;
            max-width: 80mm !important;
            margin: 0 !important;
            padding: 4mm !important;
            box-shadow: none !important;
            border: none !important;
            background: white !important;
            color: black !important;
          }
          .ticket-no-print {
            display: none !important;
          }
        }
      `}</style>

      <div
        className="relative my-4 sm:my-8 flex w-full max-w-md flex-col items-center rounded-2xl bg-surface p-3.5 sm:p-6 shadow-2xl transition dark:bg-slate-900 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Banner de éxito en caso de nueva venta */}
        {!esReimpresion && (
          <div className="ticket-no-print mb-4 flex w-full items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            <span className="flex items-center gap-2 font-medium">
              <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
              ¡Venta #{venta.id} registrada con éxito!
            </span>
          </div>
        )}

        {/* Encabezado del modal */}
        <div className="ticket-no-print mb-4 flex w-full items-center justify-between border-b border-border pb-3">
          <div>
            <h2 className="text-base font-semibold text-text-primary">
              {esReimpresion ? "Reimpresión de Ticket" : "Ticket de Venta"}
            </h2>
            <p className="text-xs text-text-secondary">
              Formato térmico estándar de 80 mm
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ticket"
            className="rounded-lg p-1.5 text-text-secondary hover:bg-background hover:text-text-primary"
          >
            <X size={18} />
          </button>
        </div>

        {/* CONTENEDOR DEL TICKET TÉRMICO (80mm) */}
        <div
          id="ticket-termico"
          className="w-full max-w-[320px] rounded-lg border border-dashed border-slate-300 bg-white p-4 font-mono text-[11px] leading-tight text-black shadow-sm"
        >
          {/* ENCABEZADO DE LA BODEGA */}
          <div className="text-center">
            <h1 className="text-base font-extrabold uppercase tracking-wider">
              {negocio?.nombre_comercial?.trim() || "BodegaCloud"}
            </h1>
            {negocio?.ruc && negocio.ruc.trim() && (
              <p className="text-[10px] text-slate-700 font-semibold">RUC: {negocio.ruc.trim()}</p>
            )}
            {negocio?.direccion && negocio.direccion.trim() && (
              <p className="text-[9px] text-slate-600">{negocio.direccion.trim()}</p>
            )}
            {negocio?.telefono && negocio.telefono.trim() && (
              <p className="text-[9px] text-slate-600">Tel: {negocio.telefono.trim()}</p>
            )}
            {negocio?.email && negocio.email.trim() && (
              <p className="text-[8.5px] text-slate-500">{negocio.email.trim()}</p>
            )}
            <div className="my-1.5 border-t border-dashed border-slate-400" />
            <p className="text-[10.5px] font-extrabold tracking-tight text-black uppercase">
              TICKET INTERNO DE VENTA
            </p>
            <div className="my-1.5 border-t border-dashed border-slate-400" />
          </div>

          {/* DATOS DE LA OPERACIÓN */}
          <div className="space-y-0.5 text-[10.5px]">
            <div className="flex justify-between">
              <span className="font-bold">Venta N.º:</span>
              <span className="font-bold">
                {String(venta.id).padStart(6, "0")}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Fecha:</span>
              <span>{fechaFormateada()}</span>
            </div>
            <div className="flex justify-between">
              <span>Cajero:</span>
              <span className="truncate max-w-[170px] text-right font-medium">
                {cajeroNombre}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Cliente:</span>
              <span className="truncate max-w-[170px] text-right">
                {clienteNombre}
              </span>
            </div>
          </div>

          <div className="my-2 border-t border-dashed border-slate-400" />

          {/* CABECERA DE ITEMS */}
          <div className="flex justify-between font-bold text-[10px] uppercase">
            <span className="flex-1">DESCRIPCIÓN</span>
            <span className="w-14 text-right">CANT</span>
            <span className="w-14 text-right">TOTAL</span>
          </div>

          <div className="my-1 border-t border-slate-300" />

          {/* LISTA DE ITEMS */}
          <div className="space-y-1.5 py-1">
            {items.map((item, idx) => {
              const nombreProducto =
                item.presentacion || item.nombre || item.producto || `Item #${idx + 1}`;
              const cant = Number(item.cantidad || 1);
              const pUnit = Number(item.precio_unitario || item.precio || 0);
              const sub =
                item.subtotal != null
                  ? Number(item.subtotal)
                  : cant * pUnit;

              return (
                <div key={idx} className="text-[10px]">
                  <div className="font-semibold">{nombreProducto}</div>
                  <div className="flex justify-between text-slate-700">
                    <span className="text-[9.5px]">
                      {cant} x {soles(pUnit)}
                    </span>
                    <span className="font-medium text-black">{soles(sub)}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="my-2 border-t border-dashed border-slate-400" />

          {/* TOTALES */}
          <div className="space-y-0.5 text-[10.5px]">
            {Number(venta.descuento || 0) > 0 && (
              <>
                <div className="flex justify-between">
                  <span>SUBTOTAL:</span>
                  <span>{soles(venta.subtotal)}</span>
                </div>
                <div className="flex justify-between text-rose-700">
                  <span>DESCUENTO:</span>
                  <span>- {soles(venta.descuento)}</span>
                </div>
              </>
            )}
            <div className="flex justify-between items-baseline pt-1 text-xs font-black">
              <span>TOTAL A PAGAR:</span>
              <span className="text-sm">{soles(venta.total)}</span>
            </div>
          </div>

          <div className="my-2 border-t border-dashed border-slate-400" />

          {/* DESGLOSE DE PAGO */}
          <div className="space-y-0.5 text-[10px]">
            <div className="flex justify-between">
              <span>FORMA DE PAGO:</span>
              <span className="font-bold">{metodoPago}</span>
            </div>
            {metodoPago === "EFECTIVO" ? (
              <>
                {recibido != null && (
                  <div className="flex justify-between">
                    <span>EFECTIVO RECIBIDO:</span>
                    <span>{soles(recibido)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold">
                  <span>VUELTO:</span>
                  <span>{soles(vuelto)}</span>
                </div>
              </>
            ) : (
              primerPago?.referencia && (
                <div className="flex justify-between">
                  <span>REF / OPERACIÓN:</span>
                  <span className="font-mono">{primerPago.referencia}</span>
                </div>
              )
            )}
          </div>

          <div className="my-2 border-t border-dashed border-slate-400" />

          {/* PIE DE PÁGINA */}
          <div className="text-center space-y-1 text-[9.5px] text-slate-700">
            <p className="font-bold text-[9.5px] text-black">
              {negocio?.texto_ticket?.trim() || "TICKET INTERNO DE VENTA — NO VÁLIDO COMO COMPROBANTE TRIBUTARIO"}
            </p>
            <p className="text-[8px] italic text-slate-500">
              (Control interno de venta sin validez fiscal)
            </p>
            <p className="font-semibold text-[9px] pt-1">¡GRACIAS POR SU COMPRA!</p>
          </div>
        </div>

        {/* ENVIAR POR WHATSAPP */}
        <div className="ticket-no-print mt-4 w-full rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <div className="flex items-center justify-between mb-2">
            <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-200">
              <Share2 size={14} className="text-emerald-600 dark:text-emerald-400" />
              Enviar ticket por WhatsApp
            </span>
            <span className="text-[10.5px] text-emerald-700 dark:text-emerald-400">
              Directo al cliente
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="tel"
              maxLength={15}
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleEnviarWhatsApp(telefono);
                }
              }}
              placeholder="N° celular (opcional, ej. 987654321)"
              className="flex-1 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-400 dark:border-emerald-800 dark:bg-[#141529] dark:text-white"
            />
            <button
              type="button"
              onClick={() => handleEnviarWhatsApp(telefono)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-500 active:scale-95 transition"
              title="Abrir WhatsApp con el detalle del comprobante"
            >
              <Send size={13} />
              <span>Enviar</span>
            </button>
          </div>
        </div>

        {/* ACCIONES DEL MODAL */}
        <div className="ticket-no-print mt-6 flex w-full flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={handlePrint}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-500"
          >
            <Printer size={15} />
            Imprimir
          </button>

          <button
            type="button"
            onClick={handleDescargarPDF}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-border bg-surface px-4 py-2.5 text-xs font-semibold text-text-primary shadow-xs transition hover:bg-background"
          >
            <FileDown size={15} />
            Descargar PDF
          </button>

          {!esReimpresion && onNuevaVenta && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onNuevaVenta();
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-border bg-surface px-4 py-2.5 text-xs font-medium text-text-primary transition hover:bg-background"
            >
              <Plus size={15} />
              Nueva venta
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 dark:border-border px-3 py-2.5 text-xs font-medium text-text-secondary transition hover:bg-background sm:shrink-0"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
