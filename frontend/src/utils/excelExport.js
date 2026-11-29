import ExcelJS from "exceljs";

export async function exportarVentasExcel({
  ventas = [],
  filtros = {},
  usuario = "Laura Marcelo",
}) {
  if (!ventas.length) {
    throw new Error("No hay ventas para exportar con los filtros seleccionados.");
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "BodegaCloud";
  workbook.lastModifiedBy = usuario;
  workbook.created = new Date();
  workbook.modified = new Date();

  const worksheet = workbook.addWorksheet("Historial de Ventas", {
    views: [{ state: "frozen", ySplit: 6 }],
    properties: { defaultRowHeight: 22 },
  });

  // Configuración de columnas
  worksheet.columns = [
    { key: "ticket", width: 14 },
    { key: "fecha", width: 22 },
    { key: "cajero", width: 22 },
    { key: "articulos", width: 18 },
    { key: "metodos", width: 20 },
    { key: "subtotal", width: 16 },
    { key: "descuento", width: 16 },
    { key: "total", width: 18 },
    { key: "estado", width: 16 },
    { key: "observaciones", width: 32 },
  ];

  // FILA 1: Título principal
  const row1 = worksheet.addRow(["BODEGACLOUD — REPORTE DE VENTAS"]);
  worksheet.mergeCells("A1:J1");
  row1.height = 30;
  row1.getCell(1).font = {
    name: "Segoe UI",
    size: 15,
    bold: true,
    color: { argb: "FFFFFFFF" },
  };
  row1.getCell(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF4F46E5" }, // Morado / Índigo BodegaCloud
  };
  row1.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  // FILA 2: Subtítulo
  const row2 = worksheet.addRow(["Historial y control de operaciones de venta"]);
  worksheet.mergeCells("A2:J2");
  row2.height = 20;
  row2.getCell(1).font = {
    name: "Segoe UI",
    size: 10,
    italic: true,
    color: { argb: "FFE0E7FF" },
  };
  row2.getCell(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF4338CA" },
  };
  row2.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  // FILA 3: Metadatos de generación
  const ahora = new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(new Date());

  const row3 = worksheet.addRow([
    `Fecha de generación: ${ahora}   |   Generado por: ${usuario}`,
  ]);
  worksheet.mergeCells("A3:J3");
  row3.height = 18;
  row3.getCell(1).font = { name: "Segoe UI", size: 9, color: { argb: "FF475569" } };
  row3.getCell(1).alignment = { vertical: "middle" };

  // FILA 4: Filtros aplicados
  const textoFiltros = [
    `Período: ${filtros.periodo || "Todas las fechas"}`,
    `Método de pago: ${filtros.metodo || "Todos"}`,
    `Estado: ${filtros.estado || "Todos"}`,
    filtros.busqueda ? `Búsqueda: "${filtros.busqueda}"` : null,
    `Total registros: ${ventas.length}`,
  ]
    .filter(Boolean)
    .join("   •   ");

  const row4 = worksheet.addRow([`Filtros aplicados: ${textoFiltros}`]);
  worksheet.mergeCells("A4:J4");
  row4.height = 18;
  row4.getCell(1).font = { name: "Segoe UI", size: 9, color: { argb: "FF64748B" } };
  row4.getCell(1).alignment = { vertical: "middle" };

  // FILA 5: Separador en blanco
  const row5 = worksheet.addRow([]);
  row5.height = 8;

  // FILA 6: Encabezados de tabla
  const encabezados = [
    "Ticket N°",
    "Fecha y hora",
    "Cajero",
    "Cant. Artículos",
    "Método(s) de pago",
    "Subtotal",
    "Descuento",
    "Total",
    "Estado",
    "Observaciones / Ref.",
  ];
  const headerRow = worksheet.addRow(encabezados);
  headerRow.height = 24;

  headerRow.eachCell((cell, colNum) => {
    cell.font = {
      name: "Segoe UI",
      size: 10,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF4F46E5" }, // Índigo BodegaCloud
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: colNum === 4 || (colNum >= 6 && colNum <= 8) ? "right" : "left",
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF4338CA" } },
      bottom: { style: "medium", color: { argb: "FF312E81" } },
      left: { style: "thin", color: { argb: "FF6366F1" } },
      right: { style: "thin", color: { argb: "FF6366F1" } },
    };
  });

  // Habilitar autofiltro en la fila de encabezados
  worksheet.autoFilter = {
    from: { row: 6, column: 1 },
    to: { row: 6, column: 10 },
  };

  // FILAS DE DATOS (a partir de la fila 7)
  const inicioDatos = 7;
  let filaActual = inicioDatos;

  ventas.forEach((v, index) => {
    // Normalizar fecha
    const fechaObj = v.fecha_venta || v.creado_en ? new Date(v.fecha_venta || v.creado_en) : new Date();
    const fechaFormateada = new Intl.DateTimeFormat("es-PE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(fechaObj);

    // Métodos de pago
    const pagosLista = Array.isArray(v.pagos) ? v.pagos : [];
    const metodosTexto = pagosLista.length
      ? pagosLista.map((p) => p.metodo_pago).join(", ")
      : v.pago || "EFECTIVO";

    // Cantidad de artículos
    const articulos = Number(v.cantidad_articulos || v.articulos || 0);

    // Valores monetarios
    const subtotal = Number(v.subtotal || 0);
    const descuento = Number(v.descuento || 0);
    const total = Number(v.total || 0);
    const esAnulada = v.estado === "ANULADA";

    const dataRow = worksheet.addRow([
      `#${String(v.id).padStart(6, "0")}`,
      fechaFormateada,
      v.usuario || "Laura Marcelo",
      articulos,
      metodosTexto,
      subtotal,
      descuento,
      total,
      esAnulada ? "ANULADA" : "REGISTRADA",
      v.observaciones || "",
    ]);

    dataRow.height = 20;

    // Coloreado alternado
    const bgArgb = index % 2 === 0 ? "FFFFFFFF" : "FFF8FAFC";

    dataRow.eachCell((cell, colNum) => {
      cell.font = {
        name: "Segoe UI",
        size: 9.5,
        color: esAnulada ? { argb: "FF991B1B" } : { argb: "FF1E293B" },
      };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: bgArgb },
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };

      // Alineación y formatos
      if (colNum === 1) {
        // Ticket N°
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.font = {
          name: "Consolas",
          size: 9.5,
          bold: true,
          color: { argb: "FF4F46E5" },
        };
      } else if (colNum === 4) {
        // Artículos
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "#,##0";
      } else if (colNum === 6 || colNum === 7 || colNum === 8) {
        // Monedas S/
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = '"S/" #,##0.00';
        if (colNum === 8) {
          cell.font = {
            name: "Segoe UI",
            size: 9.5,
            bold: true,
            color: esAnulada ? { argb: "FF991B1B" } : { argb: "FF0F172A" },
          };
        }
      } else if (colNum === 9) {
        // Estado
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.font = {
          name: "Segoe UI",
          size: 9,
          bold: true,
          color: esAnulada ? { argb: "FFDC2626" } : { argb: "FF16A34A" },
        };
      } else {
        cell.alignment = { vertical: "middle", horizontal: "left" };
      }
    });

    filaActual++;
  });

  // FILA DE TOTALES
  const finDatos = filaActual - 1;
  const totalRow = worksheet.addRow([
    "TOTALES GENERALES",
    "",
    "",
    { formula: `SUM(D${inicioDatos}:D${finDatos})` },
    "",
    { formula: `SUM(F${inicioDatos}:F${finDatos})` },
    { formula: `SUM(G${inicioDatos}:G${finDatos})` },
    { formula: `SUM(H${inicioDatos}:H${finDatos})` },
    "",
    "",
  ]);

  worksheet.mergeCells(`A${filaActual}:C${filaActual}`);
  totalRow.height = 24;

  totalRow.eachCell((cell, colNum) => {
    cell.font = {
      name: "Segoe UI",
      size: 10,
      bold: true,
      color: { argb: "FF0F172A" },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF1F5F9" },
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF94A3B8" } },
      bottom: { style: "double", color: { argb: "FF0F172A" } },
      left: { style: "thin", color: { argb: "FFE2E8F0" } },
      right: { style: "thin", color: { argb: "FFE2E8F0" } },
    };

    if (colNum === 1) {
      cell.alignment = { vertical: "middle", horizontal: "center" };
    } else if (colNum === 4) {
      cell.alignment = { vertical: "middle", horizontal: "right" };
      cell.numFmt = "#,##0";
    } else if (colNum === 6 || colNum === 7 || colNum === 8) {
      cell.alignment = { vertical: "middle", horizontal: "right" };
      cell.numFmt = '"S/" #,##0.00';
    }
  });

  // Generar buffer y descargar archivo en el navegador
  const buffer = await workbook.xlsx.writeBuffer();
  const fechaStr = new Date().toISOString().slice(0, 10);
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Reporte_Ventas_BodegaCloud_${fechaStr}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function exportarProveedoresExcel({
  proveedores = [],
  filtros = {},
  usuario = "Laura Marcelo",
}) {
  if (!proveedores.length) {
    throw new Error("No hay proveedores para exportar con los filtros seleccionados.");
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "BodegaCloud";
  workbook.lastModifiedBy = usuario;
  workbook.created = new Date();
  workbook.modified = new Date();

  const worksheet = workbook.addWorksheet("Directorio de Proveedores", {
    views: [{ state: "frozen", ySplit: 6 }],
    properties: { defaultRowHeight: 22 },
  });

  // Configuración de columnas
  worksheet.columns = [
    { key: "id", width: 10 },
    { key: "nombre", width: 32 },
    { key: "ruc", width: 16 },
    { key: "telefono", width: 18 },
    { key: "email", width: 28 },
    { key: "direccion", width: 34 },
    { key: "productos", width: 20 },
    { key: "total_compras", width: 16 },
    { key: "total_comprado", width: 20 },
    { key: "ultima_compra", width: 20 },
    { key: "estado", width: 14 },
  ];

  // FILA 1: Título principal
  const row1 = worksheet.addRow(["BODEGACLOUD — DIRECTORIO DE PROVEEDORES"]);
  worksheet.mergeCells("A1:K1");
  row1.height = 30;
  row1.getCell(1).font = {
    name: "Segoe UI",
    size: 15,
    bold: true,
    color: { argb: "FFFFFFFF" },
  };
  row1.getCell(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF4F46E5" }, // Morado / Índigo BodegaCloud
  };
  row1.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  // FILA 2: Subtítulo
  const row2 = worksheet.addRow(["Directorio de distribuidores comerciales, contactos y abastecimiento"]);
  worksheet.mergeCells("A2:K2");
  row2.height = 20;
  row2.getCell(1).font = {
    name: "Segoe UI",
    size: 10,
    italic: true,
    color: { argb: "FFE0E7FF" },
  };
  row2.getCell(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF4338CA" },
  };
  row2.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  // FILA 3: Metadatos de generación
  const ahora = new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(new Date());

  const row3 = worksheet.addRow([
    `Fecha de exportación: ${ahora}   |   Generado por: ${usuario}`,
  ]);
  worksheet.mergeCells("A3:K3");
  row3.height = 18;
  row3.getCell(1).font = { name: "Segoe UI", size: 9, color: { argb: "FF475569" } };
  row3.getCell(1).alignment = { vertical: "middle" };

  // FILA 4: Filtros aplicados
  const textoFiltros = [
    `Estado: ${filtros.estado || "Todos"}`,
    filtros.busqueda ? `Búsqueda: "${filtros.busqueda}"` : null,
    `Total exportados: ${proveedores.length}`,
  ]
    .filter(Boolean)
    .join("   •   ");

  const row4 = worksheet.addRow([`Filtros aplicados:  ${textoFiltros}`]);
  worksheet.mergeCells("A4:K4");
  row4.height = 18;
  row4.getCell(1).font = {
    name: "Segoe UI",
    size: 9,
    italic: true,
    color: { argb: "FF64748B" },
  };
  row4.getCell(1).alignment = { vertical: "middle" };

  // FILA 5: Separador en blanco
  const row5 = worksheet.addRow([]);
  row5.height = 8;

  // FILA 6: Encabezados de tabla
  const encabezados = [
    "ID",
    "Razón Social / Proveedor",
    "RUC",
    "Teléfono",
    "Correo Electrónico",
    "Dirección / Ubicación",
    "Productos Asociados",
    "Cant. Compras",
    "Total Comprado (S/)",
    "Última Compra",
    "Estado",
  ];
  const headerRow = worksheet.addRow(encabezados);
  headerRow.height = 24;

  headerRow.eachCell((cell) => {
    cell.font = {
      name: "Segoe UI",
      size: 9.5,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF4F46E5" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: false };
    cell.border = {
      top: { style: "thin", color: { argb: "FF4338CA" } },
      bottom: { style: "medium", color: { argb: "FF312E81" } },
      left: { style: "thin", color: { argb: "FF6366F1" } },
      right: { style: "thin", color: { argb: "FF6366F1" } },
    };
  });

  // Habilitar autofiltro en la fila de encabezados
  worksheet.autoFilter = "A6:K6";

  const inicioDatos = 7;
  let filaActual = inicioDatos;

  // FILAS DE DATOS
  proveedores.forEach((p, idx) => {
    const esPar = idx % 2 === 0;
    const fondoColor = esPar ? "FFFFFFFF" : "FFF8FAFC";

    let ultimaCompraStr = "Sin compras";
    if (p.ultima_compra) {
      try {
        const d = new Date(p.ultima_compra);
        ultimaCompraStr = new Intl.DateTimeFormat("es-PE", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        }).format(d);
      } catch {
        ultimaCompraStr = "Sin compras";
      }
    }

    const totalCompradoNum = Number(p.total_comprado || 0);
    const cantComprasNum = Number(p.total_compras || p.cantidad_compras || 0);
    const prodAsociadosNum = Number(p.productos_asociados || 0);
    const estadoStr = p.activo ? "Activo" : "Inactivo";

    const dataRow = worksheet.addRow([
      `#${p.id}`,
      p.nombre || "—",
      p.ruc || "Sin RUC",
      p.telefono || "No registrado",
      p.email || "No registrado",
      p.direccion || "Sin dirección",
      prodAsociadosNum > 0 ? `${prodAsociadosNum} productos` : "0 productos",
      cantComprasNum,
      totalCompradoNum,
      ultimaCompraStr,
      estadoStr,
    ]);

    dataRow.height = 20;

    dataRow.eachCell((cell, colNum) => {
      cell.font = { name: "Segoe UI", size: 9, color: { argb: "FF1E293B" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: fondoColor },
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };

      if (colNum === 1 || colNum === 3) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
      } else if (colNum === 7 || colNum === 8) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
      } else if (colNum === 9) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = '"S/" #,##0.00';
      } else if (colNum === 10) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
      } else if (colNum === 11) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.font = {
          name: "Segoe UI",
          size: 9,
          bold: true,
          color: p.activo ? { argb: "FF16A34A" } : { argb: "FF64748B" },
        };
      } else {
        cell.alignment = { vertical: "middle", horizontal: "left" };
      }
    });

    filaActual++;
  });

  // FILA DE TOTALES GENERALES
  const finDatos = filaActual - 1;
  const totalRow = worksheet.addRow([
    "TOTALES GENERALES",
    "",
    "",
    "",
    "",
    "",
    "",
    { formula: `SUM(H${inicioDatos}:H${finDatos})` },
    { formula: `SUM(I${inicioDatos}:I${finDatos})` },
    "",
    "",
  ]);

  worksheet.mergeCells(`A${filaActual}:G${filaActual}`);
  totalRow.height = 24;

  totalRow.eachCell((cell, colNum) => {
    cell.font = {
      name: "Segoe UI",
      size: 10,
      bold: true,
      color: { argb: "FF0F172A" },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF1F5F9" },
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF94A3B8" } },
      bottom: { style: "double", color: { argb: "FF0F172A" } },
      left: { style: "thin", color: { argb: "FFE2E8F0" } },
      right: { style: "thin", color: { argb: "FFE2E8F0" } },
    };

    if (colNum === 1) {
      cell.alignment = { vertical: "middle", horizontal: "center" };
    } else if (colNum === 8) {
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.numFmt = "#,##0";
    } else if (colNum === 9) {
      cell.alignment = { vertical: "middle", horizontal: "right" };
      cell.numFmt = '"S/" #,##0.00';
    }
  });

  // Generar buffer y descargar archivo en el navegador
  const buffer = await workbook.xlsx.writeBuffer();
  const fechaStr = new Date().toISOString().slice(0, 10);
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Directorio_Proveedores_BodegaCloud_${fechaStr}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Exportación multi-hoja profesional para el módulo Cajas y cierres
 * Hoja 1: Resumen de caja (indicadores, arqueo, totales)
 * Hoja 2: Ventas del turno (comprobante, hora, cliente, cajero, método, total, estado)
 * Hoja 3: Movimientos de caja (ingresos y retiros de efectivo)
 */
export async function exportarCajaExcel({
  sesion,
  ventas = [],
  movimientos = [],
  usuario = "Laura Marcelo",
}) {
  if (!sesion) {
    throw new Error("No hay información de sesión de caja para exportar.");
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "BodegaCloud";
  workbook.lastModifiedBy = usuario;
  workbook.created = new Date();
  workbook.modified = new Date();

  const ahora = new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(new Date());

  const moradoPrincipal = "FF4F46E5";
  const moradoOscuro = "FF4338CA";
  const cabeceraMorada = "FF6D28D9";
  const fondoZebra = "FFF8FAFC";
  const bordeColor = { style: "thin", color: { argb: "FFE2E8F0" } };

  // ==========================================
  // HOJA 1: RESUMEN DE CAJA
  // ==========================================
  const wsResumen = workbook.addWorksheet("Resumen de caja", {
    views: [{ state: "frozen", ySplit: 5 }],
    properties: { defaultRowHeight: 22 },
  });

  wsResumen.columns = [
    { key: "concepto", width: 34 },
    { key: "valor", width: 26 },
    { key: "notas", width: 44 },
  ];

  const r1 = wsResumen.addRow(["BODEGACLOUD — REPORTE DE CIERRE Y ARQUEO DE CAJA"]);
  wsResumen.mergeCells("A1:C1");
  r1.height = 30;
  r1.getCell(1).font = { name: "Segoe UI", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
  r1.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: moradoPrincipal } };
  r1.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  const subtexto = `Sesión #${sesion.id}   •   ${sesion.estado === "ABIERTA" ? "Sesión en curso" : "Sesión cerrada"}   •   Turno de: ${sesion.cajero || usuario}`;
  const r2 = wsResumen.addRow([subtexto]);
  wsResumen.mergeCells("A2:C2");
  r2.height = 20;
  r2.getCell(1).font = { name: "Segoe UI", size: 10, italic: true, color: { argb: "FFE0E7FF" } };
  r2.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: moradoOscuro } };
  r2.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  const r3 = wsResumen.addRow([`Fecha de generación: ${ahora}   |   Generado por: ${usuario}`]);
  wsResumen.mergeCells("A3:C3");
  r3.height = 18;
  r3.getCell(1).font = { name: "Segoe UI", size: 9, color: { argb: "FF475569" } };
  r3.getCell(1).alignment = { vertical: "middle" };

  wsResumen.addRow([]);

  const rHeadResumen = wsResumen.addRow(["CONCEPTO / INDICADOR", "VALOR / IMPORTE", "NOTAS DE CONTROL"]);
  rHeadResumen.height = 24;
  rHeadResumen.eachCell((cell) => {
    cell.font = { name: "Segoe UI", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: cabeceraMorada } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = bordeColor;
  });

  // Ventas válidas de la sesión
  const ventasValidas = ventas.filter(
    (v) => String(v.sesion_caja_id) === String(sesion.id) && v.estado === "REGISTRADA"
  );
  const totalVentasValidas = ventasValidas.reduce((s, v) => s + Number(v.total || 0), 0);

  let ventasEfectivo = 0;
  let ventasYape = 0;
  let ventasPlin = 0;

  ventasValidas.forEach((v) => {
    if (Array.isArray(v.pagos) && v.pagos.length > 0) {
      v.pagos.forEach((p) => {
        const monto = Number(p.monto || 0);
        if (p.metodo_pago === "EFECTIVO") ventasEfectivo += monto;
        else if (p.metodo_pago === "YAPE") ventasYape += monto;
        else if (p.metodo_pago === "PLIN") ventasPlin += monto;
      });
    } else {
      const monto = Number(v.total || 0);
      if (v.metodo_pago === "EFECTIVO") ventasEfectivo += monto;
      else if (v.metodo_pago === "YAPE") ventasYape += monto;
      else if (v.metodo_pago === "PLIN") ventasPlin += monto;
    }
  });

  // Movimientos de efectivo
  const movsSesion = movimientos.filter((m) => String(m.sesion_caja_id) === String(sesion.id));
  const totalIngresos = movsSesion
    .filter((m) => m.tipo_movimiento === "INGRESO")
    .reduce((s, m) => s + Number(m.monto || 0), 0);
  const totalRetiros = movsSesion
    .filter((m) => m.tipo_movimiento === "RETIRO")
    .reduce((s, m) => s + Number(m.monto || 0), 0);

  const fondoInicial = Number(sesion.monto_inicial || 0);
  const efectivoEsperado = fondoInicial + ventasEfectivo + totalIngresos - totalRetiros;

  const filasResumen = [
    { concepto: "Identificador de sesión", valor: `#${sesion.id}`, notas: "Código único de sesión en PostgreSQL", esMoneda: false },
    { concepto: "Cajero responsable", valor: sesion.cajero || usuario, notas: "Usuario autenticado que abrió la sesión", esMoneda: false },
    { concepto: "Fecha y hora de apertura", valor: sesion.fecha_apertura ? new Date(sesion.fecha_apertura).toLocaleString("es-PE") : "No registrada", notas: "Inicio de operaciones de turno", esMoneda: false },
    { concepto: "Fecha y hora de cierre", valor: sesion.fecha_cierre ? new Date(sesion.fecha_cierre).toLocaleString("es-PE") : "Sesión en curso", notas: sesion.fecha_cierre ? "Cierre definitivo realizado" : "Pendiente de cierre", esMoneda: false },
    { concepto: "Estado de la sesión", valor: sesion.estado === "ABIERTA" ? "ABIERTA (Operativa)" : "CERRADA", notas: sesion.estado === "ABIERTA" ? "Admite cobros y movimientos" : "Bloqueada tras arqueo", esMoneda: false },
    { concepto: "Fondo inicial de apertura", valor: fondoInicial, notas: "Efectivo inicial en caja para vuelto", esMoneda: true },
    { concepto: "Total de ventas válidas", valor: totalVentasValidas, notas: `${ventasValidas.length} ventas válidas registradas`, esMoneda: true },
    { concepto: "• Ventas cobradas en efectivo", valor: ventasEfectivo, notas: "Efectivo físico ingresado por ventas", esMoneda: true },
    { concepto: "• Ventas cobradas por Yape", valor: ventasYape, notas: "Billetera digital (no suma a gaveta física)", esMoneda: true },
    { concepto: "• Ventas cobradas por Plin", valor: ventasPlin, notas: "Billetera digital (no suma a gaveta física)", esMoneda: true },
    { concepto: "Ingresos de efectivo adicionales", valor: totalIngresos, notas: "Aportes y sencillos adicionales durante el turno", esMoneda: true },
    { concepto: "Retiros de efectivo de caja", valor: totalRetiros, notas: "Pagos y retiros de seguridad realizados", esMoneda: true },
    { concepto: "Efectivo esperado en caja", valor: Number(sesion.efectivo_esperado || efectivoEsperado), notas: "Fondo + Efectivo ventas + Ingresos − Retiros", esMoneda: true, destacado: true },
    {
      concepto: "Efectivo físico contado",
      valor: sesion.efectivo_contado !== null && sesion.efectivo_contado !== undefined ? Number(sesion.efectivo_contado) : (sesion.estado === "ABIERTA" ? "Pendiente de arqueo" : 0),
      notas: sesion.estado === "ABIERTA" ? "Se registrará al cerrar y cuadrar turno" : "Monto físico digitado por el cajero",
      esMoneda: sesion.efectivo_contado !== null && sesion.efectivo_contado !== undefined,
    },
    {
      concepto: "Diferencia de arqueo",
      valor: sesion.diferencia !== null && sesion.diferencia !== undefined ? Number(sesion.diferencia) : (sesion.estado === "ABIERTA" ? "Pendiente" : 0),
      notas: sesion.diferencia !== null && sesion.diferencia !== undefined
        ? Number(sesion.diferencia) === 0
          ? "Caja cuadrada exactamente (sin diferencias)"
          : Number(sesion.diferencia) > 0
          ? "Sobrante de efectivo en gaveta"
          : "Faltante de efectivo en gaveta"
        : "Pendiente de cierre de turno",
      esMoneda: sesion.diferencia !== null && sesion.diferencia !== undefined,
      destacado: sesion.diferencia !== null && sesion.diferencia !== undefined,
    },
    { concepto: "Observaciones del turno", valor: sesion.observaciones || "Sin observaciones", notas: "Notas registradas durante el cierre", esMoneda: false },
  ];

  filasResumen.forEach((f, idx) => {
    const row = wsResumen.addRow([f.concepto, f.valor, f.notas]);
    row.height = 22;
    const esZebra = idx % 2 === 1;

    row.eachCell((cell, colNum) => {
      cell.border = bordeColor;
      if (esZebra && !f.destacado) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fondoZebra } };
      }

      if (f.destacado) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3E8FF" } }; // Morado clarito
        cell.font = { name: "Segoe UI", size: 10, bold: true, color: { argb: "FF4C1D95" } };
      } else {
        cell.font = { name: "Segoe UI", size: 9, color: { argb: "FF0F172A" } };
      }

      if (colNum === 1) {
        cell.alignment = { vertical: "middle", horizontal: "left" };
        if (f.destacado) cell.font = { name: "Segoe UI", size: 10, bold: true, color: { argb: "FF4C1D95" } };
      } else if (colNum === 2) {
        if (f.esMoneda && typeof f.valor === "number") {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.numFmt = '"S/" #,##0.00';
        } else {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        }
      } else {
        cell.alignment = { vertical: "middle", horizontal: "left" };
      }
    });
  });

  // ==========================================
  // HOJA 2: VENTAS DEL TURNO
  // ==========================================
  const wsVentas = workbook.addWorksheet("Ventas del turno", {
    views: [{ state: "frozen", ySplit: 5 }],
    properties: { defaultRowHeight: 22 },
  });

  wsVentas.columns = [
    { key: "comprobante", width: 18 },
    { key: "fecha", width: 16 },
    { key: "hora", width: 14 },
    { key: "cliente", width: 26 },
    { key: "cajero", width: 22 },
    { key: "metodo", width: 18 },
    { key: "total", width: 18 },
    { key: "estado", width: 16 },
  ];

  const rV1 = wsVentas.addRow(["BODEGACLOUD — VENTAS DEL TURNO"]);
  wsVentas.mergeCells("A1:H1");
  rV1.height = 30;
  rV1.getCell(1).font = { name: "Segoe UI", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
  rV1.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: moradoPrincipal } };
  rV1.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  const rV2 = wsVentas.addRow([`Sesión #${sesion.id}   •   Total registradas: ${ventas.length} ventas`]);
  wsVentas.mergeCells("A2:H2");
  rV2.height = 20;
  rV2.getCell(1).font = { name: "Segoe UI", size: 10, italic: true, color: { argb: "FFE0E7FF" } };
  rV2.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: moradoOscuro } };
  rV2.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  const rV3 = wsVentas.addRow([`Fecha de generación: ${ahora}   |   Generado por: ${usuario}`]);
  wsVentas.mergeCells("A3:H3");
  rV3.height = 18;
  rV3.getCell(1).font = { name: "Segoe UI", size: 9, color: { argb: "FF475569" } };
  rV3.getCell(1).alignment = { vertical: "middle" };

  wsVentas.addRow([]);

  const rHeadVentas = wsVentas.addRow([
    "COMPROBANTE",
    "FECHA",
    "HORA",
    "CLIENTE",
    "CAJERO",
    "MÉTODO DE PAGO",
    "TOTAL",
    "ESTADO",
  ]);
  rHeadVentas.height = 24;
  rHeadVentas.eachCell((cell) => {
    cell.font = { name: "Segoe UI", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: cabeceraMorada } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = bordeColor;
  });

  const todasVentasSesion = ventas.filter((v) => String(v.sesion_caja_id) === String(sesion.id));
  const inicioFilaVentas = 6;
  let filaActualVentas = inicioFilaVentas;

  if (todasVentasSesion.length === 0) {
    const rowVacia = wsVentas.addRow(["No se registraron ventas en esta sesión", "", "", "", "", "", 0, ""]);
    wsVentas.mergeCells(`A${filaActualVentas}:F${filaActualVentas}`);
    rowVacia.height = 22;
    filaActualVentas++;
  } else {
    todasVentasSesion.forEach((v, idx) => {
      const fechaObj = v.fecha_venta ? new Date(v.fecha_venta) : new Date();
      const fechaFmt = fechaObj.toLocaleDateString("es-PE");
      const horaFmt = fechaObj.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });

      const metodoTexto = Array.isArray(v.pagos) && v.pagos.length > 0
        ? v.pagos.map((p) => p.metodo_pago).join(", ")
        : (v.metodo_pago || "EFECTIVO");

      const row = wsVentas.addRow([
        `#${String(v.id).padStart(5, "0")}`,
        fechaFmt,
        horaFmt,
        v.cliente || "Cliente general",
        v.usuario || sesion.cajero || usuario,
        metodoTexto,
        Number(v.total || 0),
        v.estado || "REGISTRADA",
      ]);

      row.height = 22;
      const esZebra = idx % 2 === 1;

      row.eachCell((cell, colNum) => {
        cell.border = bordeColor;
        if (esZebra) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fondoZebra } };
        }

        cell.font = { name: "Segoe UI", size: 9, color: { argb: "FF0F172A" } };

        if (colNum === 1) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
          cell.font = { name: "Consolas", size: 9, bold: true, color: { argb: "FF334155" } };
        } else if (colNum === 2 || colNum === 3) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        } else if (colNum === 4 || colNum === 5) {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        } else if (colNum === 6) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        } else if (colNum === 7) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FF0F172A" } };
          cell.numFmt = '"S/" #,##0.00';
        } else if (colNum === 8) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
          cell.font = {
            name: "Segoe UI",
            size: 9,
            bold: true,
            color: v.estado === "REGISTRADA" ? { argb: "FF16A34A" } : { argb: "FFE11D48" },
          };
        }
      });

      filaActualVentas++;
    });
  }

  // Fila de totales de ventas
  const finFilaVentas = filaActualVentas - 1;
  const rowTotalesVentas = wsVentas.addRow([
    "TOTAL DE VENTAS VÁLIDAS",
    "",
    "",
    "",
    "",
    "",
    { formula: `SUMIF(H${inicioFilaVentas}:H${finFilaVentas}, "REGISTRADA", G${inicioFilaVentas}:G${finFilaVentas})` },
    "",
  ]);
  wsVentas.mergeCells(`A${filaActualVentas}:F${filaActualVentas}`);
  rowTotalesVentas.height = 24;
  rowTotalesVentas.eachCell((cell, colNum) => {
    cell.font = { name: "Segoe UI", size: 10, bold: true, color: { argb: "FF0F172A" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
    cell.border = {
      top: { style: "thin", color: { argb: "FF94A3B8" } },
      bottom: { style: "double", color: { argb: "FF0F172A" } },
      left: { style: "thin", color: { argb: "FFE2E8F0" } },
      right: { style: "thin", color: { argb: "FFE2E8F0" } },
    };
    if (colNum === 1) cell.alignment = { vertical: "middle", horizontal: "center" };
    if (colNum === 7) {
      cell.alignment = { vertical: "middle", horizontal: "right" };
      cell.numFmt = '"S/" #,##0.00';
    }
  });

  // ==========================================
  // HOJA 3: MOVIMIENTOS DE CAJA
  // ==========================================
  const wsMovs = workbook.addWorksheet("Movimientos de caja", {
    views: [{ state: "frozen", ySplit: 5 }],
    properties: { defaultRowHeight: 22 },
  });

  wsMovs.columns = [
    { key: "fecha", width: 22 },
    { key: "tipo", width: 18 },
    { key: "motivo", width: 36 },
    { key: "importe", width: 18 },
    { key: "usuario", width: 22 },
    { key: "observaciones", width: 30 },
  ];

  const rM1 = wsMovs.addRow(["BODEGACLOUD — MOVIMIENTOS DE EFECTIVO EN CAJA"]);
  wsMovs.mergeCells("A1:F1");
  rM1.height = 30;
  rM1.getCell(1).font = { name: "Segoe UI", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
  rM1.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: moradoPrincipal } };
  rM1.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  const rM2 = wsMovs.addRow([`Sesión #${sesion.id}   •   Ingresos y retiros de gaveta`]);
  wsMovs.mergeCells("A2:F2");
  rM2.height = 20;
  rM2.getCell(1).font = { name: "Segoe UI", size: 10, italic: true, color: { argb: "FFE0E7FF" } };
  rM2.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: moradoOscuro } };
  rM2.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  const rM3 = wsMovs.addRow([`Fecha de generación: ${ahora}   |   Generado por: ${usuario}`]);
  wsMovs.mergeCells("A3:F3");
  rM3.height = 18;
  rM3.getCell(1).font = { name: "Segoe UI", size: 9, color: { argb: "FF475569" } };
  rM3.getCell(1).alignment = { vertical: "middle" };

  wsMovs.addRow([]);

  const rHeadMovs = wsMovs.addRow([
    "FECHA Y HORA",
    "TIPO DE MOVIMIENTO",
    "MOTIVO",
    "IMPORTE",
    "USUARIO RESPONSABLE",
    "OBSERVACIONES",
  ]);
  rHeadMovs.height = 24;
  rHeadMovs.eachCell((cell) => {
    cell.font = { name: "Segoe UI", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: cabeceraMorada } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = bordeColor;
  });

  const inicioFilaMovs = 6;
  let filaActualMovs = inicioFilaMovs;

  if (movsSesion.length === 0) {
    const rowVacia = wsMovs.addRow(["No se registraron movimientos de efectivo en esta sesión", "", "", 0, "", ""]);
    wsMovs.mergeCells(`A${filaActualMovs}:C${filaActualMovs}`);
    rowVacia.height = 22;
    filaActualMovs++;
  } else {
    movsSesion.forEach((m, idx) => {
      const fechaObj = m.creado_en || m.fecha ? new Date(m.creado_en || m.fecha) : new Date();
      const fechaFmt = fechaObj.toLocaleString("es-PE");

      const row = wsMovs.addRow([
        fechaFmt,
        m.tipo_movimiento,
        m.motivo,
        Number(m.monto || 0),
        m.usuario || sesion.cajero || usuario,
        m.observaciones || "—",
      ]);

      row.height = 22;
      const esZebra = idx % 2 === 1;

      row.eachCell((cell, colNum) => {
        cell.border = bordeColor;
        if (esZebra) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fondoZebra } };
        }
        cell.font = { name: "Segoe UI", size: 9, color: { argb: "FF0F172A" } };

        if (colNum === 1) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        } else if (colNum === 2) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
          cell.font = {
            name: "Segoe UI",
            size: 9,
            bold: true,
            color: m.tipo_movimiento === "INGRESO" ? { argb: "FF16A34A" } : { argb: "FFE11D48" },
          };
        } else if (colNum === 3) {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        } else if (colNum === 4) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FF0F172A" } };
          cell.numFmt = '"S/" #,##0.00';
        } else {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
      });

      filaActualMovs++;
    });
  }

  // Fila de totales de movimientos
  const finFilaMovs = filaActualMovs - 1;
  const rowTotalesMovs = wsMovs.addRow([
    "BALANCE DE MOVIMIENTOS (INGRESOS − RETIROS)",
    "",
    "",
    {
      formula: `SUMIF(B${inicioFilaMovs}:B${finFilaMovs}, "INGRESO", D${inicioFilaMovs}:D${finFilaMovs}) - SUMIF(B${inicioFilaMovs}:B${finFilaMovs}, "RETIRO", D${inicioFilaMovs}:D${finFilaMovs})`,
    },
    "",
    "",
  ]);
  wsMovs.mergeCells(`A${filaActualMovs}:C${filaActualMovs}`);
  rowTotalesMovs.height = 24;
  rowTotalesMovs.eachCell((cell, colNum) => {
    cell.font = { name: "Segoe UI", size: 10, bold: true, color: { argb: "FF0F172A" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
    cell.border = {
      top: { style: "thin", color: { argb: "FF94A3B8" } },
      bottom: { style: "double", color: { argb: "FF0F172A" } },
      left: { style: "thin", color: { argb: "FFE2E8F0" } },
      right: { style: "thin", color: { argb: "FFE2E8F0" } },
    };
    if (colNum === 1) cell.alignment = { vertical: "middle", horizontal: "center" };
    if (colNum === 4) {
      cell.alignment = { vertical: "middle", horizontal: "right" };
      cell.numFmt = '"S/" #,##0.00';
    }
  });

  // Descargar archivo Excel
  const buffer = await workbook.xlsx.writeBuffer();
  const fechaNombre = new Date().toISOString().slice(0, 10);
  const nombreArchivo = `BodegaCloud_Caja_${sesion.id}_${fechaNombre}.xlsx`;

  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Exportación a Excel para el Historial de Sesiones de Caja
 */
export async function exportarHistorialCajasExcel({
  sesiones = [],
  filtros = {},
  usuario = "Laura Marcelo",
}) {
  if (!sesiones.length) {
    throw new Error("No hay sesiones de caja para exportar con los filtros seleccionados.");
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "BodegaCloud";
  workbook.lastModifiedBy = usuario;
  workbook.created = new Date();
  workbook.modified = new Date();

  const worksheet = workbook.addWorksheet("Historial de Cajas", {
    views: [{ state: "frozen", ySplit: 6 }],
    properties: { defaultRowHeight: 22 },
  });

  worksheet.columns = [
    { key: "id", width: 14 },
    { key: "cajero", width: 24 },
    { key: "fecha_apertura", width: 22 },
    { key: "fecha_cierre", width: 22 },
    { key: "monto_inicial", width: 18 },
    { key: "total_ventas", width: 18 },
    { key: "cantidad_ventas", width: 16 },
    { key: "efectivo_esperado", width: 20 },
    { key: "efectivo_contado", width: 20 },
    { key: "diferencia", width: 18 },
    { key: "estado", width: 16 },
    { key: "observaciones", width: 34 },
  ];

  // FILA 1: Título principal
  const row1 = worksheet.addRow(["BODEGACLOUD — HISTORIAL DE SESIONES DE CAJA"]);
  worksheet.mergeCells("A1:L1");
  row1.height = 30;
  row1.getCell(1).font = { name: "Segoe UI", size: 15, bold: true, color: { argb: "FFFFFFFF" } };
  row1.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4F46E5" } };
  row1.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  // FILA 2: Subtítulo
  const row2 = worksheet.addRow(["Control de aperturas, cierres, arqueos de efectivo y diferencias por turno"]);
  worksheet.mergeCells("A2:L2");
  row2.height = 20;
  row2.getCell(1).font = { name: "Segoe UI", size: 10, italic: true, color: { argb: "FFE0E7FF" } };
  row2.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4338CA" } };
  row2.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  // FILA 3: Metadatos
  const ahora = new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(new Date());

  const row3 = worksheet.addRow([`Fecha de generación: ${ahora}   |   Generado por: ${usuario}`]);
  worksheet.mergeCells("A3:L3");
  row3.height = 18;
  row3.getCell(1).font = { name: "Segoe UI", size: 9, color: { argb: "FF475569" } };
  row3.getCell(1).alignment = { vertical: "middle" };

  // FILA 4: Filtros
  const textoFiltros = [
    filtros.periodo ? `Período: ${filtros.periodo}` : "Todas las fechas",
    filtros.estado ? `Estado: ${filtros.estado}` : null,
    `Total sesiones exportadas: ${sesiones.length}`,
  ].filter(Boolean).join("   •   ");

  const row4 = worksheet.addRow([`Filtros aplicados: ${textoFiltros}`]);
  worksheet.mergeCells("A4:L4");
  row4.height = 18;
  row4.getCell(1).font = { name: "Segoe UI", size: 9, color: { argb: "FF64748B" } };
  row4.getCell(1).alignment = { vertical: "middle" };

  // FILA 5: Separador
  const row5 = worksheet.addRow([]);
  row5.height = 8;

  // FILA 6: Encabezados
  const encabezados = [
    "Sesión N°",
    "Cajero responsable",
    "Fecha apertura",
    "Fecha cierre",
    "Fondo apertura",
    "Ventas turno",
    "Cant. ventas",
    "Efectivo esperado",
    "Efectivo contado",
    "Diferencia arqueo",
    "Estado",
    "Observaciones",
  ];
  const headerRow = worksheet.addRow(encabezados);
  headerRow.height = 24;

  headerRow.eachCell((cell, colNum) => {
    cell.font = { name: "Segoe UI", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4F46E5" } };
    cell.alignment = {
      vertical: "middle",
      horizontal: colNum === 1 || colNum === 7 || (colNum >= 5 && colNum <= 10) ? "right" : "left",
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF4338CA" } },
      bottom: { style: "medium", color: { argb: "FF312E81" } },
      left: { style: "thin", color: { argb: "FF6366F1" } },
      right: { style: "thin", color: { argb: "FF6366F1" } },
    };
  });

  let filaActual = 7;
  const inicioFilaDatos = filaActual;

  for (const s of sesiones) {
    const fApertura = s.fecha_apertura ? new Date(s.fecha_apertura).toLocaleString("es-PE") : "—";
    const fCierre = s.fecha_cierre ? new Date(s.fecha_cierre).toLocaleString("es-PE") : (s.estado === "ABIERTA" ? "En curso" : "—");
    const mInicial = Number(s.monto_inicial || 0);
    const tVentas = Number(s.total_ventas || 0);
    const cVentas = Number(s.cantidad_ventas || 0);
    const eEsperado = s.efectivo_esperado != null ? Number(s.efectivo_esperado) : null;
    const eContado = s.efectivo_contado != null ? Number(s.efectivo_contado) : null;
    const dif = s.diferencia != null ? Number(s.diferencia) : null;
    const estado = s.estado || "ABIERTA";

    const dataRow = worksheet.addRow([
      `#${s.id}`,
      s.cajero || usuario,
      fApertura,
      fCierre,
      mInicial,
      tVentas,
      cVentas,
      eEsperado != null ? eEsperado : "—",
      eContado != null ? eContado : (estado === "ABIERTA" ? "Pendiente" : 0),
      dif != null ? dif : (estado === "ABIERTA" ? "Pendiente" : 0),
      estado === "ABIERTA" ? "ABIERTA" : "CERRADA",
      s.observaciones || "—",
    ]);

    dataRow.height = 20;
    const esPar = (filaActual - inicioFilaDatos) % 2 === 1;

    dataRow.eachCell((cell, colNum) => {
      cell.font = { name: "Segoe UI", size: 9.5 };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };

      if (esPar) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      }

      if (colNum === 1) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.font = { name: "Segoe UI", size: 9.5, bold: true, color: { argb: "FF4F46E5" } };
      } else if (colNum === 3 || colNum === 4) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
      } else if (colNum === 5 || colNum === 6 || colNum === 8 || colNum === 9 || colNum === 10) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        if (typeof cell.value === "number") {
          cell.numFmt = '"S/" #,##0.00';
          if (colNum === 10) {
            cell.font = {
              name: "Segoe UI",
              size: 9.5,
              bold: true,
              color: cell.value < 0 ? { argb: "FFE11D48" } : cell.value > 0 ? { argb: "FFD97706" } : { argb: "FF059669" },
            };
          }
        }
      } else if (colNum === 7) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "#,##0";
      } else if (colNum === 11) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
        if (estado === "ABIERTA") {
          cell.font = { name: "Segoe UI", size: 9.5, bold: true, color: { argb: "FF059669" } };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD1FAE5" } };
        } else {
          cell.font = { name: "Segoe UI", size: 9.5, bold: true, color: { argb: "FF475569" } };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
        }
      } else {
        cell.alignment = { vertical: "middle", horizontal: "left" };
      }
    });

    filaActual++;
  }

  const finFilaDatos = filaActual - 1;

  // Fila de totales
  const rowTotales = worksheet.addRow([
    "TOTALES GENERALES",
    "",
    "",
    "",
    { formula: `SUM(E${inicioFilaDatos}:E${finFilaDatos})` },
    { formula: `SUM(F${inicioFilaDatos}:F${finFilaDatos})` },
    { formula: `SUM(G${inicioFilaDatos}:G${finFilaDatos})` },
    "",
    "",
    "",
    "",
    "",
  ]);
  worksheet.mergeCells(`A${filaActual}:D${filaActual}`);
  rowTotales.height = 24;

  rowTotales.eachCell((cell, colNum) => {
    cell.font = { name: "Segoe UI", size: 10, bold: true, color: { argb: "FF0F172A" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
    cell.border = {
      top: { style: "thin", color: { argb: "FF94A3B8" } },
      bottom: { style: "double", color: { argb: "FF0F172A" } },
      left: { style: "thin", color: { argb: "FFE2E8F0" } },
      right: { style: "thin", color: { argb: "FFE2E8F0" } },
    };

    if (colNum === 1) cell.alignment = { vertical: "middle", horizontal: "center" };
    if (colNum === 5 || colNum === 6) {
      cell.alignment = { vertical: "middle", horizontal: "right" };
      cell.numFmt = '"S/" #,##0.00';
    }
    if (colNum === 7) {
      cell.alignment = { vertical: "middle", horizontal: "right" };
      cell.numFmt = "#,##0";
    }
  });

  worksheet.autoFilter = { from: "A6", to: `L${finFilaDatos}` };

  const buffer = await workbook.xlsx.writeBuffer();
  const fechaNombre = new Date().toISOString().slice(0, 10);
  const nombreArchivo = `BodegaCloud_Historial_Cajas_${fechaNombre}.xlsx`;

  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}


/**
 * Exportación a Excel para el módulo de Compras y Abastecimiento
 */
export async function exportarComprasExcel({
  compras = [],
  filtros = {},
  usuario = "Laura Marcelo",
}) {
  if (!compras.length) {
    throw new Error("No hay compras para exportar con los filtros seleccionados.");
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "BodegaCloud";
  workbook.lastModifiedBy = usuario;
  workbook.created = new Date();
  workbook.modified = new Date();

  const worksheet = workbook.addWorksheet("Historial de Compras", {
    views: [{ state: "frozen", ySplit: 6 }],
    properties: { defaultRowHeight: 22 },
  });

  // Configuración de columnas
  worksheet.columns = [
    { key: "id", width: 14 },
    { key: "fecha", width: 22 },
    { key: "proveedor", width: 32 },
    { key: "tipo_comprobante", width: 18 },
    { key: "numero_comprobante", width: 20 },
    { key: "items", width: 16 },
    { key: "usuario", width: 22 },
    { key: "total", width: 18 },
    { key: "estado", width: 16 },
    { key: "observaciones", width: 34 },
  ];

  // FILA 1: Título principal
  const row1 = worksheet.addRow(["BODEGACLOUD — REPORTE DE COMPRAS Y ABASTECIMIENTO"]);
  worksheet.mergeCells("A1:J1");
  row1.height = 30;
  row1.getCell(1).font = { name: "Segoe UI", size: 15, bold: true, color: { argb: "FFFFFFFF" } };
  row1.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4F46E5" } };
  row1.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  // FILA 2: Subtítulo
  const row2 = worksheet.addRow(["Control de compras a proveedores, comprobantes y abastecimiento"]);
  worksheet.mergeCells("A2:J2");
  row2.height = 20;
  row2.getCell(1).font = { name: "Segoe UI", size: 10, italic: true, color: { argb: "FFE0E7FF" } };
  row2.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4338CA" } };
  row2.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  // FILA 3: Metadatos de generación
  const ahora = new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(new Date());

  const row3 = worksheet.addRow([`Fecha de generación: ${ahora}   |   Generado por: ${usuario}`]);
  worksheet.mergeCells("A3:J3");
  row3.height = 18;
  row3.getCell(1).font = { name: "Segoe UI", size: 9, color: { argb: "FF475569" } };
  row3.getCell(1).alignment = { vertical: "middle" };

  // FILA 4: Filtros aplicados
  const textoFiltros = [
    filtros.busqueda ? `Búsqueda: "${filtros.busqueda}"` : "Todas las compras",
    filtros.proveedor ? `Proveedor: ${filtros.proveedor}` : null,
    filtros.estado ? `Estado: ${filtros.estado}` : null,
    `Total compras exportadas: ${compras.length}`,
  ].filter(Boolean).join("   •   ");

  const row4 = worksheet.addRow([`Filtros aplicados: ${textoFiltros}`]);
  worksheet.mergeCells("A4:J4");
  row4.height = 18;
  row4.getCell(1).font = { name: "Segoe UI", size: 9, color: { argb: "FF64748B" } };
  row4.getCell(1).alignment = { vertical: "middle" };

  // FILA 5: Separador
  const row5 = worksheet.addRow([]);
  row5.height = 8;

  // FILA 6: Encabezados de tabla
  const encabezados = [
    "Compra N°",
    "Fecha y hora",
    "Proveedor",
    "Tipo doc.",
    "N° Comprobante",
    "Cant. Ítems",
    "Registrado por",
    "Total",
    "Estado",
    "Observaciones / Ref.",
  ];
  const headerRow = worksheet.addRow(encabezados);
  headerRow.height = 24;

  headerRow.eachCell((cell, colNum) => {
    cell.font = { name: "Segoe UI", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4F46E5" } };
    cell.alignment = {
      vertical: "middle",
      horizontal: colNum === 1 || colNum === 6 || colNum === 8 ? "right" : "left",
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF4338CA" } },
      bottom: { style: "medium", color: { argb: "FF312E81" } },
      left: { style: "thin", color: { argb: "FF6366F1" } },
      right: { style: "thin", color: { argb: "FF6366F1" } },
    };
  });

  // Filas de datos
  let filaActual = 7;
  const inicioFilaDatos = filaActual;

  for (const c of compras) {
    const fechaTexto = c.fecha_compra
      ? new Intl.DateTimeFormat("es-PE", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date(c.fecha_compra))
      : "—";

    const cantItems = Number(c.total_items || c.cantidad_productos || 0);
    const montoTotal = Number(c.total || 0);
    const estado = c.estado || "REGISTRADA";

    const dataRow = worksheet.addRow([
      `#${c.id}`,
      fechaTexto,
      c.proveedor || "—",
      c.tipo_comprobante || "NINGUNO",
      c.numero_comprobante || "—",
      cantItems,
      c.usuario || "—",
      montoTotal,
      estado,
      c.observaciones || "—",
    ]);

    dataRow.height = 20;
    const esPar = (filaActual - inicioFilaDatos) % 2 === 1;

    dataRow.eachCell((cell, colNum) => {
      cell.font = { name: "Segoe UI", size: 9.5 };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };

      if (esPar) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      }

      // Alineación y formatos
      if (colNum === 1) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.font = { name: "Segoe UI", size: 9.5, bold: true, color: { argb: "FF4F46E5" } };
      } else if (colNum === 6) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "#,##0";
      } else if (colNum === 8) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = '"S/" #,##0.00';
        cell.font = { name: "Segoe UI", size: 9.5, bold: true };
      } else if (colNum === 9) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
        if (estado === "ANULADA") {
          cell.font = { name: "Segoe UI", size: 9.5, bold: true, color: { argb: "FFE11D48" } };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFE4E6" } };
        } else {
          cell.font = { name: "Segoe UI", size: 9.5, bold: true, color: { argb: "FF059669" } };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD1FAE5" } };
        }
      } else {
        cell.alignment = { vertical: "middle", horizontal: "left" };
      }
    });

    filaActual++;
  }

  const finFilaDatos = filaActual - 1;

  // Fila de totales
  const rowTotales = worksheet.addRow([
    "TOTALES GENERALES",
    "",
    "",
    "",
    "",
    { formula: `SUM(F${inicioFilaDatos}:F${finFilaDatos})` },
    "",
    { formula: `SUM(H${inicioFilaDatos}:H${finFilaDatos})` },
    "",
    "",
  ]);
  worksheet.mergeCells(`A${filaActual}:E${filaActual}`);
  rowTotales.height = 24;

  rowTotales.eachCell((cell, colNum) => {
    cell.font = { name: "Segoe UI", size: 10, bold: true, color: { argb: "FF0F172A" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
    cell.border = {
      top: { style: "thin", color: { argb: "FF94A3B8" } },
      bottom: { style: "double", color: { argb: "FF0F172A" } },
      left: { style: "thin", color: { argb: "FFE2E8F0" } },
      right: { style: "thin", color: { argb: "FFE2E8F0" } },
    };

    if (colNum === 1) cell.alignment = { vertical: "middle", horizontal: "center" };
    if (colNum === 6) {
      cell.alignment = { vertical: "middle", horizontal: "right" };
      cell.numFmt = "#,##0";
    }
    if (colNum === 8) {
      cell.alignment = { vertical: "middle", horizontal: "right" };
      cell.numFmt = '"S/" #,##0.00';
    }
  });

  // Habilitar autofiltro en los encabezados
  worksheet.autoFilter = { from: "A6", to: `J${finFilaDatos}` };

  // Descargar archivo Excel
  const buffer = await workbook.xlsx.writeBuffer();
  const fechaNombre = new Date().toISOString().slice(0, 10);
  const nombreArchivo = `BodegaCloud_Compras_${fechaNombre}.xlsx`;

  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Exportación a Excel para el Historial de Sesiones de Caja
 */
export async function exportarInventarioExcel({
  inventario = [],
  filtros = {},
  usuario = "Laura Marcelo",
}) {
  if (!inventario.length) {
    throw new Error("No hay productos en inventario para exportar con los filtros seleccionados.");
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "BodegaCloud";
  workbook.lastModifiedBy = usuario;
  workbook.created = new Date();
  workbook.modified = new Date();

  const worksheet = workbook.addWorksheet("Existencias de Inventario", {
    views: [{ state: "frozen", ySplit: 6 }],
    properties: { defaultRowHeight: 22 },
  });

  // Configuración de columnas
  worksheet.columns = [
    { key: "id", width: 10 },
    { key: "nombre", width: 34 },
    { key: "categoria", width: 22 },
    { key: "unidad", width: 16 },
    { key: "stock_actual", width: 16 },
    { key: "stock_minimo", width: 16 },
    { key: "nivel_stock", width: 18 },
    { key: "costo_unitario", width: 18 },
    { key: "valor_total", width: 20 },
    { key: "estado", width: 14 },
  ];

  // FILA 1: Título principal
  const row1 = worksheet.addRow(["BODEGACLOUD — CONTROL DE INVENTARIO Y STOCK"]);
  worksheet.mergeCells("A1:J1");
  row1.height = 30;
  row1.getCell(1).font = { name: "Segoe UI", size: 15, bold: true, color: { argb: "FFFFFFFF" } };
  row1.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4F46E5" } };
  row1.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  // FILA 2: Subtítulo
  const row2 = worksheet.addRow(["Control de existencias físicas, unidades de medida y reposición"]);
  worksheet.mergeCells("A2:J2");
  row2.height = 20;
  row2.getCell(1).font = { name: "Segoe UI", size: 10, italic: true, color: { argb: "FFE0E7FF" } };
  row2.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4338CA" } };
  row2.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  // FILA 3: Metadatos
  const ahora = new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(new Date());

  const row3 = worksheet.addRow([`Fecha de generación: ${ahora}   |   Generado por: ${usuario}`]);
  worksheet.mergeCells("A3:J3");
  row3.height = 18;
  row3.getCell(1).font = { name: "Segoe UI", size: 9, color: { argb: "FF475569" } };
  row3.getCell(1).alignment = { vertical: "middle" };

  // FILA 4: Filtros
  const textoFiltros = [
    filtros.busqueda ? `Búsqueda: "${filtros.busqueda}"` : "Todos los productos",
    filtros.categoria && filtros.categoria !== "TODAS" ? `Categoría: ${filtros.categoria}` : null,
    filtros.nivelStock && filtros.nivelStock !== "todos" ? `Nivel: ${filtros.nivelStock}` : null,
    `Total artículos: ${inventario.length}`,
  ].filter(Boolean).join("   •   ");

  const row4 = worksheet.addRow([`Filtros aplicados: ${textoFiltros}`]);
  worksheet.mergeCells("A4:J4");
  row4.height = 18;
  row4.getCell(1).font = { name: "Segoe UI", size: 9, color: { argb: "FF64748B" } };
  row4.getCell(1).alignment = { vertical: "middle" };

  // FILA 5: Separador
  const row5 = worksheet.addRow([]);
  row5.height = 8;

  // FILA 6: Encabezados
  const encabezados = [
    "ID",
    "Nombre del producto",
    "Categoría",
    "Unidad base",
    "Stock actual",
    "Stock mínimo",
    "Nivel de stock",
    "Costo unitario",
    "Valor estimado",
    "Estado",
  ];
  const headerRow = worksheet.addRow(encabezados);
  headerRow.height = 24;

  headerRow.eachCell((cell, colNum) => {
    cell.font = { name: "Segoe UI", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4F46E5" } };
    cell.alignment = {
      vertical: "middle",
      horizontal: colNum === 1 || colNum === 5 || colNum === 6 || colNum === 8 || colNum === 9 ? "right" : "left",
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF4338CA" } },
      bottom: { style: "medium", color: { argb: "FF312E81" } },
      left: { style: "thin", color: { argb: "FF6366F1" } },
      right: { style: "thin", color: { argb: "FF6366F1" } },
    };
  });

  // Filas de datos
  let filaActual = 7;
  const inicioFilaDatos = filaActual;

  for (const p of inventario) {
    const stockActual = Number(p.stock_actual || 0);
    const stockMinimo = Number(p.stock_minimo || 0);
    const costoUnitario = p.costo_unitario != null && Number(p.costo_unitario) > 0 ? Number(p.costo_unitario) : null;
    const valorEstimado = costoUnitario != null ? Number((stockActual * costoUnitario).toFixed(2)) : null;

    let nivelStock = "Stock normal";
    if (stockActual <= 0) {
      nivelStock = "Agotado";
    } else if (stockActual <= stockMinimo) {
      nivelStock = "Stock bajo";
    }

    const estadoTexto = p.activo !== false ? "Activo" : "Inactivo";

    const dataRow = worksheet.addRow([
      `#${p.id}`,
      p.nombre || "—",
      p.categoria || "Sin categoría",
      p.unidad_base || "UND",
      stockActual,
      stockMinimo,
      nivelStock,
      costoUnitario != null ? costoUnitario : "—",
      valorEstimado != null ? valorEstimado : "—",
      estadoTexto,
    ]);

    dataRow.height = 20;
    const esPar = (filaActual - inicioFilaDatos) % 2 === 1;

    dataRow.eachCell((cell, colNum) => {
      cell.font = { name: "Segoe UI", size: 9.5 };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };

      if (esPar) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      }

      if (colNum === 1) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.font = { name: "Segoe UI", size: 9.5, bold: true, color: { argb: "FF4F46E5" } };
      } else if (colNum === 5 || colNum === 6) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "#,##0.00";
        if (colNum === 5 && stockActual <= 0) {
          cell.font = { name: "Segoe UI", size: 9.5, bold: true, color: { argb: "FFE11D48" } };
        }
      } else if (colNum === 7) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
        if (nivelStock === "Agotado") {
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FFE11D48" } };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFE4E6" } };
        } else if (nivelStock === "Stock bajo") {
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FFD97706" } };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
        } else {
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FF059669" } };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD1FAE5" } };
        }
      } else if (colNum === 8 || colNum === 9) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        if (typeof cell.value === "number") {
          cell.numFmt = '"S/" #,##0.00';
        }
      } else if (colNum === 10) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.font = {
          name: "Segoe UI",
          size: 9,
          color: { argb: p.activo !== false ? "FF059669" : "FF64748B" },
        };
      } else {
        cell.alignment = { vertical: "middle", horizontal: "left" };
      }
    });

    filaActual++;
  }

  const finFilaDatos = filaActual - 1;

  // Fila de totales
  const rowTotales = worksheet.addRow([
    "TOTALES GENERALES",
    "",
    "",
    "",
    { formula: `SUM(E${inicioFilaDatos}:E${finFilaDatos})` },
    "",
    "",
    "",
    { formula: `SUM(I${inicioFilaDatos}:I${finFilaDatos})` },
    "",
  ]);
  worksheet.mergeCells(`A${filaActual}:D${filaActual}`);
  rowTotales.height = 24;

  rowTotales.eachCell((cell, colNum) => {
    cell.font = { name: "Segoe UI", size: 10, bold: true, color: { argb: "FF0F172A" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
    cell.border = {
      top: { style: "thin", color: { argb: "FF94A3B8" } },
      bottom: { style: "double", color: { argb: "FF0F172A" } },
      left: { style: "thin", color: { argb: "FFE2E8F0" } },
      right: { style: "thin", color: { argb: "FFE2E8F0" } },
    };

    if (colNum === 1) cell.alignment = { vertical: "middle", horizontal: "center" };
    if (colNum === 5) {
      cell.alignment = { vertical: "middle", horizontal: "right" };
      cell.numFmt = "#,##0.00";
    }
    if (colNum === 9) {
      cell.alignment = { vertical: "middle", horizontal: "right" };
      cell.numFmt = '"S/" #,##0.00';
    }
  });

  worksheet.autoFilter = { from: "A6", to: `J${finFilaDatos}` };

  const buffer = await workbook.xlsx.writeBuffer();
  const fechaNombre = new Date().toISOString().slice(0, 10);
  const nombreArchivo = `BodegaCloud_Inventario_${fechaNombre}.xlsx`;

  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Exportación a Excel para el Historial de Sesiones de Caja
 */
export async function exportarProductosExcel({
  productos = [],
  presentaciones = [],
  filtros = {},
  usuario = "Laura Marcelo",
}) {
  if (!presentaciones.length && !productos.length) {
    throw new Error("No hay productos o presentaciones para exportar con los filtros seleccionados.");
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "BodegaCloud";
  workbook.lastModifiedBy = usuario;
  workbook.created = new Date();
  workbook.modified = new Date();

  // Hoja 1: Catálogo de Presentaciones Comerciales (con precio y código de barras)
  const worksheet = workbook.addWorksheet("Catálogo Comercial", {
    views: [{ state: "frozen", ySplit: 6 }],
    properties: { defaultRowHeight: 22 },
  });

  worksheet.columns = [
    { key: "codigo_barras", width: 18 },
    { key: "producto", width: 34 },
    { key: "categoria", width: 22 },
    { key: "presentacion", width: 22 },
    { key: "factor", width: 16 },
    { key: "precio_venta", width: 18 },
    { key: "costo", width: 18 },
    { key: "margen", width: 16 },
    { key: "stock_actual", width: 18 },
    { key: "estado", width: 14 },
  ];

  // FILA 1: Título principal
  const row1 = worksheet.addRow(["BODEGACLOUD — CATÁLOGO COMERCIAL DE PRODUCTOS"]);
  worksheet.mergeCells("A1:J1");
  row1.height = 30;
  row1.getCell(1).font = { name: "Segoe UI", size: 15, bold: true, color: { argb: "FFFFFFFF" } };
  row1.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4F46E5" } };
  row1.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  // FILA 2: Subtítulo
  const row2 = worksheet.addRow(["Listado de presentaciones comerciales, precios al público y códigos de barras"]);
  worksheet.mergeCells("A2:J2");
  row2.height = 20;
  row2.getCell(1).font = { name: "Segoe UI", size: 10, italic: true, color: { argb: "FFE0E7FF" } };
  row2.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4338CA" } };
  row2.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

  // FILA 3: Metadatos
  const ahora = new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(new Date());

  const row3 = worksheet.addRow([`Fecha de generación: ${ahora}   |   Generado por: ${usuario}`]);
  worksheet.mergeCells("A3:J3");
  row3.height = 18;
  row3.getCell(1).font = { name: "Segoe UI", size: 9, color: { argb: "FF475569" } };
  row3.getCell(1).alignment = { vertical: "middle" };

  // FILA 4: Filtros
  const textoFiltros = [
    filtros.busqueda ? `Búsqueda: "${filtros.busqueda}"` : "Todas las presentaciones",
    filtros.categoria && filtros.categoria !== "TODAS" ? `Categoría: ${filtros.categoria}` : null,
    filtros.estado && filtros.estado !== "TODOS" ? `Estado: ${filtros.estado}` : null,
    `Total presentaciones: ${presentaciones.length}`,
  ].filter(Boolean).join("   •   ");

  const row4 = worksheet.addRow([`Filtros aplicados: ${textoFiltros}`]);
  worksheet.mergeCells("A4:J4");
  row4.height = 18;
  row4.getCell(1).font = { name: "Segoe UI", size: 9, color: { argb: "FF64748B" } };
  row4.getCell(1).alignment = { vertical: "middle" };

  // FILA 5: Separador
  const row5 = worksheet.addRow([]);
  row5.height = 8;

  // FILA 6: Encabezados
  const encabezados = [
    "Código de barras",
    "Nombre del producto",
    "Categoría",
    "Presentación comercial",
    "Factor conversión",
    "Precio de venta",
    "Costo registrado",
    "Margen est.",
    "Stock producto (UND)",
    "Estado",
  ];
  const headerRow = worksheet.addRow(encabezados);
  headerRow.height = 24;

  headerRow.eachCell((cell, colNum) => {
    cell.font = { name: "Segoe UI", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4F46E5" } };
    cell.alignment = {
      vertical: "middle",
      horizontal: colNum === 5 || colNum === 6 || colNum === 7 || colNum === 8 || colNum === 9 ? "right" : "left",
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF4338CA" } },
      bottom: { style: "medium", color: { argb: "FF312E81" } },
      left: { style: "thin", color: { argb: "FF6366F1" } },
      right: { style: "thin", color: { argb: "FF6366F1" } },
    };
  });

  // Mapa de productos por ID para acceso rápido
  const prodMap = new Map();
  for (const prod of productos) {
    prodMap.set(String(prod.id), prod);
  }

  let filaActual = 7;
  const inicioFilaDatos = filaActual;

  for (const pr of presentaciones) {
    const prod = prodMap.get(String(pr.producto_id)) || {};
    const precioVenta = Number(pr.precio_venta || 0);
    const costoUnit = pr.costo != null && Number(pr.costo) > 0
      ? Number(pr.costo)
      : prod.costo_unitario != null && Number(prod.costo_unitario) > 0
        ? Number(prod.costo_unitario)
        : null;

    let margenTexto = "—";
    if (costoUnit != null && precioVenta > 0) {
      const margenPorc = ((precioVenta - costoUnit) / precioVenta) * 100;
      margenTexto = `${margenPorc.toFixed(1)}%`;
    }

    const stockActual = prod.stock_actual != null ? Number(prod.stock_actual) : "—";
    const estadoTexto = pr.activo !== false ? "Activo" : "Inactivo";

    const dataRow = worksheet.addRow([
      pr.codigo_barras || "—",
      pr.producto || prod.nombre || "—",
      prod.categoria || "—",
      pr.nombre || "—",
      Number(pr.factor_conversion || 1),
      precioVenta,
      costoUnit != null ? costoUnit : "—",
      margenTexto,
      stockActual,
      estadoTexto,
    ]);

    dataRow.height = 20;
    const esPar = (filaActual - inicioFilaDatos) % 2 === 1;

    dataRow.eachCell((cell, colNum) => {
      cell.font = { name: "Segoe UI", size: 9.5 };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };

      if (esPar) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      }

      if (colNum === 1) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.font = { name: "Segoe UI", size: 9.5, fontCourier: true, color: { argb: "FF334155" } };
      } else if (colNum === 5) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "#,##0.00";
      } else if (colNum === 6) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = '"S/" #,##0.00';
        cell.font = { name: "Segoe UI", size: 9.5, bold: true, color: { argb: "FF4F46E5" } };
      } else if (colNum === 7) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        if (typeof cell.value === "number") {
          cell.numFmt = '"S/" #,##0.00';
        }
      } else if (colNum === 8) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FF059669" } };
      } else if (colNum === 9) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        if (typeof cell.value === "number") {
          cell.numFmt = "#,##0.00";
        }
      } else if (colNum === 10) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.font = {
          name: "Segoe UI",
          size: 9,
          color: { argb: pr.activo !== false ? "FF059669" : "FF64748B" },
        };
      } else {
        cell.alignment = { vertical: "middle", horizontal: "left" };
      }
    });

    filaActual++;
  }

  const finFilaDatos = filaActual - 1;

  // Fila de resumen
  const rowTotales = worksheet.addRow([
    `TOTAL PRESENTACIONES: ${presentaciones.length}`,
    "",
    "",
    "",
    "",
    { formula: `AVERAGE(F${inicioFilaDatos}:F${finFilaDatos})` },
    "",
    "",
    "",
    "",
  ]);
  worksheet.mergeCells(`A${filaActual}:E${filaActual}`);
  worksheet.mergeCells(`G${filaActual}:J${filaActual}`);
  rowTotales.height = 24;

  rowTotales.eachCell((cell, colNum) => {
    cell.font = { name: "Segoe UI", size: 10, bold: true, color: { argb: "FF0F172A" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
    cell.border = {
      top: { style: "thin", color: { argb: "FF94A3B8" } },
      bottom: { style: "double", color: { argb: "FF0F172A" } },
      left: { style: "thin", color: { argb: "FFE2E8F0" } },
      right: { style: "thin", color: { argb: "FFE2E8F0" } },
    };

    if (colNum === 1) cell.alignment = { vertical: "middle", horizontal: "left" };
    if (colNum === 6) {
      cell.alignment = { vertical: "middle", horizontal: "right" };
      cell.numFmt = '"S/" #,##0.00';
    }
  });

  worksheet.autoFilter = { from: "A6", to: `J${finFilaDatos}` };

  const buffer = await workbook.xlsx.writeBuffer();
  const fechaNombre = new Date().toISOString().slice(0, 10);
  const nombreArchivo = `BodegaCloud_Catalogo_Productos_${fechaNombre}.xlsx`;

  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Exportación a Excel para el Historial de Sesiones de Caja
 */
