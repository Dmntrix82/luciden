import ExcelJS from "exceljs";
import { registrarActividad } from "@/lib/auditoria";
import { cargarLiquidacion, mesValido, quienPaga } from "@/lib/pagos-docentes";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const AZUL = "FF0236A2";
const BORDE: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FF9CB3D9" } },
  left: { style: "thin", color: { argb: "FF9CB3D9" } },
  bottom: { style: "thin", color: { argb: "FF9CB3D9" } },
  right: { style: "thin", color: { argb: "FF9CB3D9" } },
};
const FMT_HORA = "hh:mm";
const FMT_DURACION = "[h]:mm";
const FMT_BS = '"Bs" #,##0.00';
const dia = (min: number) => min / 1440; // Excel guarda las horas como fracción de día
const aHora = (h: string) => {
  const [hh, mm] = h.split(":").map(Number);
  return (hh * 60 + mm) / 1440;
};

function encabezado(hoja: ExcelJS.Worksheet, fila: number) {
  const f = hoja.getRow(fila);
  f.font = { bold: true, color: { argb: "FFFFFFFF" } };
  f.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  f.height = 30;
  f.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } };
    c.border = BORDE;
  });
}

export async function GET(pedido: Request) {
  const quien = await quienPaga();
  if (!quien) return new Response("No autorizado.", { status: 401 });
  const mes = mesValido(new URL(pedido.url).searchParams.get("mes") ?? undefined);
  const liq = await cargarLiquidacion(mes);

  const libro = new ExcelJS.Workbook();
  libro.creator = "LUCIDEN";

  // ---------- HOJA 1: COMISIONES (igual al Excel que ya usan en el instituto) ----------
  const NARANJA = "FFFFC000";
  const AMARILLO = "FFFFFF00";
  const ROSA = "FFFF3399";
  const NEGRO: Partial<ExcelJS.Borders> = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
  const rellenar = (c: ExcelJS.Cell, argb: string) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb } });
  const c1 = libro.addWorksheet("COMISIONES");
  const POR_FILA = 5; // docentes por franja, como en su hoja (4 columnas + 1 de separación)
  const filasPorDocente = Math.max(31, ...liq.docentes.map((d) => liq.registros.filter((r) => r.docenteId === d.id).length));
  for (let col = 1; col <= POR_FILA * 5; col++) c1.getColumn(col).width = col % 5 === 0 ? 3 : col % 5 === 1 ? 13 : 11;
  c1.mergeCells(1, 1, 1, 19);
  const titulo = c1.getCell(1, 1);
  titulo.value = `COMISIONES DEL MES DE ${liq.etiqueta.toUpperCase().replace(" ", " - ")}`;
  titulo.font = { name: "Times New Roman", bold: true, size: 20, underline: true };
  titulo.alignment = { horizontal: "center" };
  c1.getRow(1).height = 30;

  let fila0 = 3;
  for (let ini0 = 0; ini0 < liq.docentes.length; ini0 += POR_FILA) {
    const grupo = liq.docentes.slice(ini0, ini0 + POR_FILA);
    const ultimaDato = fila0 + 3 + filasPorDocente - 1;
    grupo.forEach((d, k) => {
      const c0 = k * 5 + 1;
      const f = (n: number) => c1.getCell(fila0 + n, c0 + 0);
      void f;
      const celda = (fila: number, col: number) => c1.getCell(fila, c0 + col);
      celda(fila0, 0).value = "Nombre:";
      celda(fila0, 0).font = { name: "Times New Roman", bold: true, underline: true };
      c1.mergeCells(fila0, c0 + 1, fila0, c0 + 3);
      celda(fila0, 1).value = d.nombre.toUpperCase();
      celda(fila0, 1).font = { name: "Times New Roman", bold: true, size: 12 };
      celda(fila0 + 1, 0).value = "Curso:";
      celda(fila0 + 1, 0).font = { name: "Times New Roman", bold: true, underline: true };
      c1.mergeCells(fila0 + 1, c0 + 1, fila0 + 1, c0 + 2);
      celda(fila0 + 1, 1).value = d.cursos.toUpperCase();
      celda(fila0 + 1, 1).font = { name: "Times New Roman", size: 9 };
      celda(fila0 + 1, 3).value = d.tarifa === null ? "Sin tarifa" : `Cat. ${d.tarifa}`;
      celda(fila0 + 1, 3).font = { name: "Times New Roman", bold: true };
      celda(fila0 + 1, 3).alignment = { horizontal: "right" };
      ["FECHA", "INGRESO", "SALIDA", "HORAS"].forEach((t, i) => {
        const c = celda(fila0 + 2, i);
        c.value = t;
        c.font = { name: "Times New Roman", bold: true, size: 12 };
        c.alignment = { horizontal: "center" };
        c.border = NEGRO;
        rellenar(c, NARANJA);
      });
      const mios = liq.registros.filter((r) => r.docenteId === d.id);
      for (let i = 0; i < filasPorDocente; i++) {
        const r = mios[i];
        const fila = fila0 + 3 + i;
        for (let i2 = 0; i2 < 4; i2++) {
          const c = celda(fila, i2);
          c.border = NEGRO;
          c.alignment = { horizontal: "center" };
          c.font = { name: "Arial", size: 10 };
        }
        if (!r) continue;
        const [a, m, dd] = r.fecha.split("-").map(Number);
        celda(fila, 0).value = new Date(Date.UTC(a, m - 1, dd));
        celda(fila, 0).numFmt = "dd/mm/yy";
        celda(fila, 1).value = aHora(r.ingreso);
        celda(fila, 1).numFmt = "h:mm";
        if (r.salida) {
          celda(fila, 2).value = aHora(r.salida);
          celda(fila, 2).numFmt = "h:mm";
        }
        if (r.incompleto) for (let i2 = 0; i2 < 4; i2++) rellenar(celda(fila, i2), ROSA); // sin salida: se ve igual que su fila rosada
        else {
          celda(fila, 3).value = dia(r.minutos);
          celda(fila, 3).numFmt = "h:mm";
        }
      }
      const filaH = ultimaDato + 1;
      const filaB = ultimaDato + 2;
      c1.mergeCells(filaH, c0, filaH, c0 + 2);
      c1.mergeCells(filaB, c0, filaB, c0 + 2);
      celda(filaH, 0).value = "TOTAL HORAS";
      celda(filaB, 0).value = "TOTAL A PAGAR";
      celda(filaH, 3).value = { formula: `SUM(${celda(fila0 + 3, 3).address}:${celda(ultimaDato, 3).address})`, result: dia(d.minutos) };
      celda(filaH, 3).numFmt = "[h]:mm";
      celda(filaB, 3).value = d.tarifa === null ? 0 : { formula: `ROUND(${celda(filaH, 3).address}*24*${d.tarifa},2)`, result: d.total };
      celda(filaB, 3).numFmt = FMT_BS;
      for (let i2 = 0; i2 < 4; i2++) {
        rellenar(celda(filaH, i2), NARANJA);
        rellenar(celda(filaB, i2), AMARILLO);
        for (const fx of [filaH, filaB]) {
          celda(fx, i2).border = NEGRO;
          celda(fx, i2).font = { name: "Times New Roman", bold: true };
          celda(fx, i2).alignment = { horizontal: i2 === 0 ? "right" : "center" };
        }
      }
    });
    fila0 = ultimaDato + 4;
  }

  // Lista final: a quién y cuánto se paga, con el total
  const encLista = c1.getRow(fila0);
  c1.mergeCells(fila0, 1, fila0, 4);
  encLista.getCell(1).value = "A PAGAR";
  encLista.getCell(1).font = { name: "Times New Roman", bold: true };
  encLista.getCell(1).alignment = { horizontal: "center" };
  for (let i = 1; i <= 4; i++) {
    rellenar(encLista.getCell(i), NARANJA);
    encLista.getCell(i).border = NEGRO;
  }
  const primeraLista = fila0 + 1;
  liq.docentes.forEach((d, i) => {
    const fila = primeraLista + i;
    c1.mergeCells(fila, 1, fila, 3);
    c1.getCell(fila, 1).value = `PROF. ${d.nombre.toUpperCase()}`;
    c1.getCell(fila, 4).value = d.tarifa === null ? 0 : d.total;
    c1.getCell(fila, 4).numFmt = FMT_BS;
    for (let k = 1; k <= 4; k++) {
      c1.getCell(fila, k).border = NEGRO;
      c1.getCell(fila, k).font = { name: "Times New Roman", bold: k === 4 };
    }
  });
  const filaTotal = primeraLista + liq.docentes.length;
  c1.mergeCells(filaTotal, 1, filaTotal, 3);
  c1.getCell(filaTotal, 1).value = "TOTAL:";
  c1.getCell(filaTotal, 4).value = liq.docentes.length > 0 ? { formula: `SUM(D${primeraLista}:D${filaTotal - 1})`, result: liq.totales.total } : 0;
  c1.getCell(filaTotal, 4).numFmt = FMT_BS;
  for (let k = 1; k <= 4; k++) {
    rellenar(c1.getCell(filaTotal, k), AMARILLO);
    c1.getCell(filaTotal, k).border = NEGRO;
    c1.getCell(filaTotal, k).font = { name: "Times New Roman", bold: true };
    c1.getCell(filaTotal, k).alignment = { horizontal: k === 1 ? "center" : "center" };
  }
  c1.getCell(filaTotal + 2, 1).value = "Total a pagar = horas trabajadas × tarifa por hora (llegar antes o salir después no paga extra). Las filas rosadas son registros sin hora de salida: no se pagan hasta corregirlos.";
  c1.getCell(filaTotal + 2, 1).font = { italic: true, size: 9, color: { argb: "FF555555" } };
  c1.views = [{ state: "frozen", ySplit: 1 }];
  c1.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };

  // ---------- HOJA 2: RESUMEN GENERAL (con tardanzas y anticipaciones) ----------
  const h1 = libro.addWorksheet("RESUMEN GENERAL");
  h1.columns = [{ width: 6 }, { width: 32 }, { width: 30 }, { width: 16 }, { width: 18 }, { width: 16 }, { width: 18 }, { width: 18 }];
  h1.mergeCells("A1:H1");
  h1.getCell("A1").value = `PAGOS A DOCENTES — ${liq.etiqueta.toUpperCase()}`;
  h1.getCell("A1").font = { bold: true, size: 14, color: { argb: AZUL } };
  h1.getCell("A1").alignment = { horizontal: "center" };
  h1.addRow([]);
  h1.addRow(["N°", "Docente", "Curso / materia", "Tarifa por hora", "Horas acumuladas", "Tardanzas", "Anticipaciones", "Total a pagar"]);
  encabezado(h1, 3);
  liq.docentes.forEach((d, i) => {
    const r = h1.addRow([i + 1, d.nombre, d.cursos, d.tarifa, dia(d.minutos), dia(d.tardanza), dia(d.anticipacion), null]);
    // Total = horas acumuladas × 24 × tarifa (la fórmula se ve y se puede verificar en Excel)
    r.getCell(8).value = { formula: `ROUND(E${r.number}*24*D${r.number},2)`, result: d.total };
    r.getCell(4).numFmt = FMT_BS;
    r.getCell(5).numFmt = FMT_DURACION;
    r.getCell(6).numFmt = FMT_DURACION;
    r.getCell(7).numFmt = FMT_DURACION;
    r.getCell(8).numFmt = FMT_BS;
    r.eachCell((c, n) => {
      c.border = BORDE;
      c.alignment = { vertical: "middle", horizontal: n === 2 || n === 3 ? "left" : "center" };
    });
  });
  const ini = 4;
  const fin = 3 + liq.docentes.length;
  const tot = h1.addRow(["", "TOTAL GENERAL", "", "", dia(liq.totales.minutos), dia(liq.totales.tardanza), dia(liq.totales.anticipacion), null]);
  if (liq.docentes.length > 0) {
    tot.getCell(5).value = { formula: `SUM(E${ini}:E${fin})`, result: dia(liq.totales.minutos) };
    tot.getCell(6).value = { formula: `SUM(F${ini}:F${fin})`, result: dia(liq.totales.tardanza) };
    tot.getCell(7).value = { formula: `SUM(G${ini}:G${fin})`, result: dia(liq.totales.anticipacion) };
    tot.getCell(8).value = { formula: `SUM(H${ini}:H${fin})`, result: liq.totales.total };
  } else tot.getCell(8).value = 0;
  [5, 6, 7].forEach((n) => (tot.getCell(n).numFmt = FMT_DURACION));
  tot.getCell(8).numFmt = FMT_BS;
  tot.font = { bold: true, color: { argb: "FF0A2A66" } };
  tot.eachCell({ includeEmpty: true }, (c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFDE9A8" } };
    c.border = BORDE;
    c.alignment = { horizontal: "center", vertical: "middle" };
  });
  tot.getCell(2).alignment = { horizontal: "left" };
  h1.addRow([]);
  h1.addRow(["", `Total a pagar = horas trabajadas × tarifa por hora. Registros incompletos (sin salida): ${liq.totales.incompletos}, no se pagan.`]).font = { italic: true, color: { argb: "FF555555" } };
  h1.views = [{ state: "frozen", ySplit: 3 }];
  h1.autoFilter = { from: "A3", to: `H${Math.max(fin, 3)}` };

  // ---------- HOJA 3: BASE DE DATOS DE ASISTENCIA (todos los docentes) ----------
  const h2 = libro.addWorksheet("BASE DE DATOS DE ASISTENCIA");
  h2.columns = [{ width: 6 }, { width: 32 }, { width: 14 }, { width: 12 }, { width: 12 }, { width: 16 }, { width: 14 }, { width: 14 }, { width: 22 }];
  h2.addRow(["N°", "Docente", "Fecha", "Ingreso", "Salida", "Horas trabajadas", "Tardanza", "Anticipación", "Observación"]);
  encabezado(h2, 1);
  liq.registros.forEach((g, i) => {
    const [a, m, d] = g.fecha.split("-").map(Number);
    const r = h2.addRow([
      i + 1,
      g.docente,
      new Date(Date.UTC(a, m - 1, d)),
      aHora(g.ingreso),
      g.salida ? aHora(g.salida) : null,
      g.incompleto ? null : dia(g.minutos),
      dia(g.tardanza),
      dia(g.anticipacion),
      g.incompleto ? "Incompleto (sin pago)" : g.minutosRepetidos > 0 ? "Se cruza con otro registro" : g.ultimaCorreccion ? `Corregido por ${g.ultimaCorreccion.por}` : "",
    ]);
    r.getCell(3).numFmt = "dd/mm/yyyy";
    r.getCell(4).numFmt = FMT_HORA;
    r.getCell(5).numFmt = FMT_HORA;
    r.getCell(6).numFmt = FMT_DURACION;
    r.getCell(7).numFmt = FMT_DURACION;
    r.getCell(8).numFmt = FMT_DURACION;
    r.eachCell({ includeEmpty: true }, (c, n) => {
      c.border = BORDE;
      c.alignment = { vertical: "middle", horizontal: n === 2 || n === 9 ? "left" : "center" };
    });
  });
  const nReg = liq.registros.length;
  const tot2 = h2.addRow(["", "TOTAL", "", "", "", null, null, null, ""]);
  if (nReg > 0) {
    tot2.getCell(6).value = { formula: `SUM(F2:F${nReg + 1})`, result: dia(liq.totales.minutos) };
    tot2.getCell(7).value = { formula: `SUM(G2:G${nReg + 1})`, result: dia(liq.totales.tardanza) };
    tot2.getCell(8).value = { formula: `SUM(H2:H${nReg + 1})`, result: dia(liq.totales.anticipacion) };
  }
  [6, 7, 8].forEach((n) => (tot2.getCell(n).numFmt = FMT_DURACION));
  tot2.font = { bold: true, color: { argb: "FF0A2A66" } };
  tot2.eachCell({ includeEmpty: true }, (c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFDE9A8" } };
    c.border = BORDE;
    c.alignment = { horizontal: "center" };
  });
  h2.views = [{ state: "frozen", ySplit: 1 }];
  h2.autoFilter = { from: "A1", to: `I${Math.max(nReg + 1, 1)}` };

  // ---------- Una hoja por docente, con más detalle ----------
  const usados = new Set(libro.worksheets.map((w) => w.name));
  for (const d of liq.docentes) {
    const base = d.nombre.replace(/[\\/?*[\]:]/g, "").slice(0, 28) || "Docente";
    let nombre = base;
    for (let n = 2; usados.has(nombre); n++) nombre = `${base.slice(0, 26)} ${n}`;
    usados.add(nombre);
    const h = libro.addWorksheet(nombre);
    h.columns = [{ width: 8 }, { width: 14 }, { width: 12 }, { width: 12 }, { width: 16 }, { width: 13 }, { width: 14 }, { width: 24 }, { width: 46 }];
    h.mergeCells("A1:I1");
    h.getCell("A1").value = `${d.nombre.toUpperCase()} — ${liq.etiqueta}`;
    h.getCell("A1").font = { bold: true, size: 14, color: { argb: AZUL } };
    h.getCell("A2").value = `Curso: ${d.cursos}`;
    h.getCell("A3").value = d.tarifa === null ? "Tarifa por hora: sin tarifa" : `Tarifa por hora: Bs ${d.tarifa.toFixed(2)}`;
    h.addRow([]);
    h.addRow(["N°", "Fecha", "Ingreso", "Salida", "Horas trabajadas", "Tardanza", "Anticipación", "Estado", "Observación / corrección"]);
    encabezado(h, 5);
    const mios = liq.registros.filter((r) => r.docenteId === d.id);
    mios.forEach((g, i) => {
      const [a, m, dd] = g.fecha.split("-").map(Number);
      const estado = g.incompleto ? "Incompleto (sin pago)" : "Completo";
      const obs = [
        g.minutosRepetidos > 0 ? `Se cruza con otro registro (${g.minutosRepetidos} min no se cuentan dos veces)` : "",
        g.origen === "manual" && !g.ultimaCorreccion ? "Anotado a mano" : "",
        g.ultimaCorreccion ? `${g.ultimaCorreccion.accion} por ${g.ultimaCorreccion.por}: «${g.ultimaCorreccion.motivo}»` : "",
      ]
        .filter(Boolean)
        .join(" · ");
      const r = h.addRow([i + 1, new Date(Date.UTC(a, m - 1, dd)), aHora(g.ingreso), g.salida ? aHora(g.salida) : null, g.incompleto ? null : dia(g.minutos), dia(g.tardanza), dia(g.anticipacion), estado, obs]);
      r.getCell(2).numFmt = "dd/mm/yyyy";
      r.getCell(3).numFmt = FMT_HORA;
      r.getCell(4).numFmt = FMT_HORA;
      [5, 6, 7].forEach((n) => (r.getCell(n).numFmt = FMT_DURACION));
      r.eachCell({ includeEmpty: true }, (c, n) => {
        c.border = BORDE;
        c.alignment = { vertical: "middle", horizontal: n === 9 ? "left" : "center", wrapText: n === 9 };
        if (g.incompleto) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFE0F0" } };
      });
    });
    const n = mios.length;
    const t = h.addRow(["", "TOTAL", "", "", null, null, null, "", ""]);
    if (n > 0) {
      t.getCell(5).value = { formula: `SUM(E6:E${5 + n})`, result: dia(d.minutos) };
      t.getCell(6).value = { formula: `SUM(F6:F${5 + n})`, result: dia(d.tardanza) };
      t.getCell(7).value = { formula: `SUM(G6:G${5 + n})`, result: dia(d.anticipacion) };
    }
    [5, 6, 7].forEach((k) => (t.getCell(k).numFmt = FMT_DURACION));
    const p = h.addRow(["", "TOTAL A PAGAR", "", "", null, "", "", "", ""]);
    p.getCell(5).value = d.tarifa === null ? 0 : { formula: `ROUND(E${t.number}*24*${d.tarifa},2)`, result: d.total };
    p.getCell(5).numFmt = FMT_BS;
    for (const [fila, color] of [[t, "FFFFC000"], [p, "FFFFFF00"]] as const) {
      fila.font = { bold: true, color: { argb: "FF0A2A66" } };
      fila.eachCell({ includeEmpty: true }, (c) => {
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: color } };
        c.border = BORDE;
        c.alignment = { horizontal: "center" };
      });
    }
    h.views = [{ state: "frozen", ySplit: 5 }];
  }

  await registrarActividad({ accion: "descargó", categoria: "Descargas", descripcion: `${quien.nombre || "Alguien"} descargó el Excel de pagos a docentes de ${liq.etiqueta}.` });
  const contenido = await libro.xlsx.writeBuffer();
  return new Response(contenido as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="pagos-docentes-${mes}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
