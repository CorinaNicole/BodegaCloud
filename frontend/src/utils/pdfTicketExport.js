import { jsPDF } from "jspdf";

const soles = (valor) =>
  `S/ ${Number(valor || 0).toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function formatearFechaHora(fechaStr) {
  if (!fechaStr) return new Date().toLocaleString("es-PE");
  try {
    const d = new Date(fechaStr);
    return new Intl.DateTimeFormat("es-PE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }).format(d);
  } catch {
    return String(fechaStr);
  }
}

export function descargarTicketPDF(venta, negocio = null) {
  if (!venta) return;

  const items = Array.isArray(venta.detalles)
    ? venta.detalles
    : Array.isArray(venta.productos)
    ? venta.productos
    : [];

  const pagos = Array.isArray(venta.pagos) ? venta.pagos : [];
  const primerPago = pagos[0] || null;
  const metodoPago = primerPago?.metodo_pago || venta.pago || "EFECTIVO";
  const esAnulada = venta.estado === "ANULADA";

  // Calcular altura dinámica del ticket en mm según cantidad de productos y datos del negocio
  const tieneRuc = Boolean(negocio?.ruc && String(negocio.ruc).trim());
  const tieneDir = Boolean(negocio?.direccion && String(negocio.direccion).trim());
  const tieneTel = Boolean(negocio?.telefono && String(negocio.telefono).trim());
  const extraNegocio = (tieneRuc ? 3.5 : 0) + (tieneDir ? 3.5 : 0) + (tieneTel ? 3.5 : 0);
  const altoEstimado = Math.max(140, 120 + extraNegocio + items.length * 9);

  // Crear documento térmico 80mm
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [80, altoEstimado],
  });

  const ancho = 80;
  const margen = 5;
  let y = 8;

  const lineaDivisoria = () => {
    doc.setFont("courier", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    doc.text("-".repeat(43), ancho / 2, y, { align: "center" });
    y += 4;
  };

  // ENCABEZADO
  const nombreNegocio = (negocio?.nombre_comercial?.trim() || "BodegaCloud").toUpperCase();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(nombreNegocio, ancho / 2, y, { align: "center" });
  y += 4;

  if (tieneRuc) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text(`RUC: ${String(negocio.ruc).trim()}`, ancho / 2, y, { align: "center" });
    y += 3.5;
  }

  if (tieneDir) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(String(negocio.direccion).trim().slice(0, 45), ancho / 2, y, { align: "center" });
    y += 3.5;
  }

  if (tieneTel) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(`Tel: ${String(negocio.telefono).trim()}`, ancho / 2, y, { align: "center" });
    y += 3.5;
  }

  lineaDivisoria();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(0, 0, 0);
  doc.text("TICKET INTERNO DE VENTA", ancho / 2, y, { align: "center" });
  y += 4;

  if (esAnulada) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(220, 38, 38);
    doc.text("*** OPERACIÓN ANULADA ***", ancho / 2, y, { align: "center" });
    y += 4;
  }

  lineaDivisoria();

  // DATOS GENERALES
  doc.setFont("courier", "bold");
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  doc.text("Venta N.º:", margen, y);
  doc.text(`${String(venta.id).padStart(6, "0")}`, ancho - margen, y, { align: "right" });
  y += 3.8;

  doc.setFont("courier", "normal");
  doc.setFontSize(7.5);
  doc.text("Fecha:", margen, y);
  doc.text(formatearFechaHora(venta.fecha_venta || venta.creado_en), ancho - margen, y, { align: "right" });
  y += 3.8;

  doc.text("CAJERO:", margen, y);
  const cajero = String(venta.usuario || "Laura Marcelo").slice(0, 20);
  doc.text(cajero, ancho - margen, y, { align: "right" });
  y += 3.8;

  const cliente = venta.cliente ||
    (typeof venta.observaciones === "string" && venta.observaciones.startsWith("Cliente:")
      ? venta.observaciones.replace("Cliente:", "").trim()
      : "Cliente general");
  doc.text("CLIENTE:", margen, y);
  doc.text(String(cliente).slice(0, 20), ancho - margen, y, { align: "right" });
  y += 3.8;

  if (venta.sesion_caja_id) {
    doc.text("SESIÓN CAJA:", margen, y);
    doc.text(`Sesión #${venta.sesion_caja_id}`, ancho - margen, y, { align: "right" });
    y += 3.8;
  }

  lineaDivisoria();

  // CABECERA DE PRODUCTOS
  doc.setFont("courier", "bold");
  doc.setFontSize(7.5);
  doc.text("DESCRIPCIÓN", margen, y);
  doc.text("CANT", ancho - margen - 16, y, { align: "right" });
  doc.text("TOTAL", ancho - margen, y, { align: "right" });
  y += 3.5;

  doc.setFont("courier", "normal");
  doc.setFontSize(7);

  items.forEach((item) => {
    const nombre = item.producto || item.presentacion || item.nombre || "Artículo";
    const cant = Number(item.cantidad || 1);
    const pUnit = Number(item.precio_unitario || item.precio || 0);
    const sub = item.subtotal != null ? Number(item.subtotal) : cant * pUnit;

    // Nombre truncado a 30 caracteres
    doc.setFont("courier", "bold");
    doc.text(nombre.slice(0, 28), margen, y);
    y += 3.2;

    doc.setFont("courier", "normal");
    doc.text(` ${cant} x ${soles(pUnit)}`, margen, y);
    doc.text(cant.toString(), ancho - margen - 16, y, { align: "right" });
    doc.text(soles(sub), ancho - margen, y, { align: "right" });
    y += 4;
  });

  lineaDivisoria();

  // TOTALES
  doc.setFont("courier", "normal");
  doc.setFontSize(8);

  if (Number(venta.descuento || 0) > 0) {
    doc.text("SUBTOTAL:", margen, y);
    doc.text(soles(venta.subtotal), ancho - margen, y, { align: "right" });
    y += 3.8;

    doc.setTextColor(220, 38, 38);
    doc.text("DESCUENTO:", margen, y);
    doc.text(`-${soles(venta.descuento)}`, ancho - margen, y, { align: "right" });
    doc.setTextColor(0, 0, 0);
    y += 3.8;
  }

  doc.setFont("courier", "bold");
  doc.setFontSize(10);
  doc.text("TOTAL A PAGAR:", margen, y + 1);
  doc.text(soles(venta.total), ancho - margen, y + 1, { align: "right" });
  y += 6;

  lineaDivisoria();

  // INFORMACIÓN DE PAGO
  doc.setFont("courier", "normal");
  doc.setFontSize(7.5);
  doc.text("MÉTODO DE PAGO:", margen, y);
  doc.setFont("courier", "bold");
  doc.text(metodoPago, ancho - margen, y, { align: "right" });
  y += 3.8;

  if (pagos.length > 1) {
    pagos.forEach((p) => {
      doc.setFont("courier", "normal");
      doc.text(`  • ${p.metodo_pago}:`, margen, y);
      doc.text(soles(p.monto), ancho - margen, y, { align: "right" });
      y += 3.4;
    });
  }

  if (primerPago?.referencia) {
    doc.setFont("courier", "normal");
    doc.text("REF / OPERACIÓN:", margen, y);
    doc.text(String(primerPago.referencia).slice(0, 16), ancho - margen, y, { align: "right" });
    y += 3.8;
  }

  lineaDivisoria();

  // PIE DE PÁGINA
  lineaDivisoria();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(0, 0, 0);
  const pieTexto = String(
    negocio?.texto_ticket?.trim() || "TICKET INTERNO DE VENTA — NO VÁLIDO COMO COMPROBANTE TRIBUTARIO"
  );
  doc.text(pieTexto, ancho / 2, y, { align: "center" });
  y += 3.8;

  doc.setFont("helvetica", "italic");
  doc.setFontSize(6.5);
  doc.setTextColor(100, 100, 100);
  doc.text("(Control interno de venta sin validez fiscal)", ancho / 2, y, { align: "center" });
  y += 3.8;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  doc.text("¡GRACIAS POR SU COMPRA!", ancho / 2, y, { align: "center" });
  y += 3.5;

  // Guardar archivo PDF
  const numTicket = String(venta.id).padStart(6, "0");
  doc.save(`Ticket_Interno_${numTicket}.pdf`);
}
