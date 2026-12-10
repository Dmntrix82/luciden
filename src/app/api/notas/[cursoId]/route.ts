import ExcelJS from "exceljs";
import { accesoACurso, cargarDatosNotas } from "@/lib/notas";
import { formatoNota } from "@/lib/notas-calculo";
import { hoyBolivia } from "@/lib/bolivia";

export const dynamic = "force-dynamic";

const AZUL = "FF0236A2";
const BORDE: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FF9CB3D9" } },
  left: { style: "thin", color: { argb: "FF9CB3D9" } },
  bottom: { style: "thin", color: { argb: "FF9CB3D9" } },
  right: { style: "thin", color: { argb: "FF9CB3D9" } },
};
const TEXTO_ESTADO = { aprobado: "Aprobado", reprobado: "Reprobado", pendiente: "Pendiente", abandono: "Abandono" } as const;
const COLOR_ESTADO = { aprobado: "FFD1FAE5", reprobado: "FFFFE4E6", pendiente: "FFF3F4F6", abandono: "FFEDE9FE" } as const;

export async function GET(_pedido: Request, { params }: { params: Promise<{ cursoId: string }> }) {
  const { cursoId } = await params;
  const acceso = await accesoACurso(cursoId);
  if (!acceso) return new Response("No autorizado.", { status: 401 });
  const d = await cargarDatosNotas(acceso);

  const libro = new ExcelJS.Workbook();
  libro.creator = "LUCIDEN";

  // ---- Hoja 1: calificaciones
  const h = libro.addWorksheet("Calificaciones");
  const nCols = 2 + d.evaluaciones.length + 2; // N°, estudiante, evaluaciones, promedio, estado
  h.mergeCells(1, 1, 1, nCols);
  h.getCell(1, 1).value = `${acceso.cursoNombre} — Docente: ${acceso.docenteNombre}`;
  h.getCell(1, 1).font = { bold: true, size: 14, color: { argb: AZUL } };
  h.mergeCells(2, 1, 2, nCols);
  h.getCell(2, 1).value = `Nota mínima de aprobación: ${formatoNota(d.notaMinima)} · Emitido: ${hoyBolivia()}`;
  h.getCell(2, 1).font = { italic: true, color: { argb: "FF555555" } };
  const enc = h.addRow(["N°", "Estudiante", ...d.evaluaciones.map((e) => `${e.nombre} (${e.porcentaje}%)`), `Promedio final (${d.sumaPorcentajes}%)`, "Estado"]);
  enc.font = { bold: true, color: { argb: "FFFFFFFF" } };
  enc.height = 34;
  enc.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } };
    c.border = BORDE;
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  });
  h.getColumn(1).width = 6;
  h.getColumn(2).width = 34;
  for (let i = 0; i < d.evaluaciones.length; i++) h.getColumn(3 + i).width = 16;
  h.getColumn(3 + d.evaluaciones.length).width = 18;
  h.getColumn(4 + d.evaluaciones.length).width = 14;
  d.filas.forEach((f, i) => {
    const r = h.addRow([i + 1, `${f.apellidos} ${f.nombres}`, ...d.evaluaciones.map((e) => f.notas[e.id] ?? null), f.promedio, TEXTO_ESTADO[f.estado]]);
    r.eachCell({ includeEmpty: true }, (c, n) => {
      c.border = BORDE;
      c.alignment = { horizontal: n === 2 ? "left" : "center", vertical: "middle" };
    });
    const celdaPromedio = r.getCell(3 + d.evaluaciones.length);
    celdaPromedio.numFmt = "0.##";
    celdaPromedio.font = { bold: true };
    r.getCell(4 + d.evaluaciones.length).fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLOR_ESTADO[f.estado] } };
    celdaPromedio.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLOR_ESTADO[f.estado] } };
  });
  h.views = [{ state: "frozen", xSplit: 2, ySplit: 3 }];
  h.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3 + d.filas.length, column: nCols } };

  // ---- Hoja 2: resumen del curso
  const r = d.resumen;
  const s = libro.addWorksheet("Resumen del curso");
  s.columns = [{ width: 34 }, { width: 14 }, { width: 14 }];
  s.addRow(["Resumen estadístico", "Cantidad", "Porcentaje"]);
  s.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  s.getRow(1).eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } };
    c.border = BORDE;
  });
  const filas: (string | number | null)[][] = [
    ["Estudiantes inscritos", r.total, null],
    ["Promedio general (estudiantes evaluables)", r.promedio, null],
    ["Aprobados", r.aprobados, r.pctAprobados / 100],
    ["Reprobados", r.reprobados, r.pctReprobados / 100],
    ["Abandonos", r.abandonos, r.pctAbandonos / 100],
    ["Pendientes de evaluación", r.pendientes, r.pctPendientes / 100],
  ];
  for (const f of filas) {
    const fila = s.addRow(f);
    fila.eachCell({ includeEmpty: true }, (c) => (c.border = BORDE));
    fila.getCell(3).numFmt = "0%";
    fila.getCell(2).numFmt = "0.##";
  }
  s.addRow([]);
  s.addRow(["Evaluaciones y porcentajes"]).font = { bold: true };
  for (const e of d.evaluaciones) s.addRow([e.nombre, null, e.porcentaje / 100]).getCell(3).numFmt = "0%";
  s.addRow(["Total repartido", null, d.sumaPorcentajes / 100]).getCell(3).numFmt = "0%";

  const contenido = await libro.xlsx.writeBuffer();
  const nombre = acceso.cursoNombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase();
  return new Response(contenido as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="notas-${nombre}-${hoyBolivia()}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
