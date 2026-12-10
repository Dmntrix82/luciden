import ExcelJS from "exceljs";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { quienRespalda } from "@/lib/respaldo-permiso";
import { COLUMNAS, LIMITE_FILAS, type TipoImportacion } from "@/lib/importacion";

export const dynamic = "force-dynamic";

const AZUL = "FF0236A2";
const FILAS_CON_LISTA = 500;

/** Plantilla para subir estudiantes o docentes: Excel (con listas desplegables) o CSV. */
export async function GET(pedido: Request, { params }: { params: Promise<{ tipo: string }> }) {
  if (!(await quienRespalda())) return new Response("No autorizado.", { status: 401 });
  const { tipo: t } = await params;
  if (t !== "estudiantes" && t !== "docentes") return new Response("No existe.", { status: 404 });
  const tipo: TipoImportacion = t;
  const columnas = COLUMNAS[tipo];
  const formato = new URL(pedido.url).searchParams.get("formato");

  if (formato === "csv") {
    // Con BOM y «;» para que Excel en español lo abra con tildes y en columnas
    const csv = "﻿" + columnas.map((c) => c.etiqueta).join(";") + "\r\n";
    return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="plantilla-${tipo}-luciden.csv"`, "Cache-Control": "no-store" } });
  }

  const { data: cursos } = await crearClienteAdmin().from("cursos").select("nombre").eq("activo", true).order("nombre");
  const nombresCursos = (cursos ?? []).map((c) => c.nombre);

  const libro = new ExcelJS.Workbook();
  libro.creator = "LUCIDEN";

  // Hoja 1: la que se llena (solo encabezados: lo que se escriba aquí es lo que se sube)
  const h = libro.addWorksheet("Plantilla");
  h.addRow(columnas.map((c) => c.etiqueta));
  h.getRow(1).height = 32;
  columnas.forEach((c, i) => {
    const celda = h.getRow(1).getCell(i + 1);
    celda.font = { bold: true, color: { argb: "FFFFFFFF" } };
    celda.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: c.obligatoria ? "FFC2410C" : AZUL } };
    h.getColumn(i + 1).width = Math.max(16, c.etiqueta.length + 4);
    if (c.texto) h.getColumn(i + 1).numFmt = "@";
    if (c.clave.startsWith("fecha")) h.getColumn(i + 1).numFmt = "dd/mm/yyyy";
  });
  h.views = [{ state: "frozen", ySplit: 1 }];

  // Cursos disponibles (alimenta la lista desplegable de «Curso»)
  const hc = libro.addWorksheet("Cursos disponibles");
  hc.getColumn(1).width = 40;
  hc.addRow(["Cursos activos en el sistema"]).font = { bold: true };
  for (const n of nombresCursos) hc.addRow([n]);

  columnas.forEach((c, i) => {
    const letra = h.getColumn(i + 1).letter;
    const regla =
      c.clave === "sexo"
        ? { type: "list" as const, allowBlank: true, formulae: ['"Masculino,Femenino"'] }
        : c.clave === "curso" && nombresCursos.length > 0
          ? { type: "list" as const, allowBlank: true, formulae: [`'Cursos disponibles'!$A$2:$A$${nombresCursos.length + 1}`], showErrorMessage: false }
          : null;
    if (!regla) return;
    for (let f = 2; f <= FILAS_CON_LISTA + 1; f++) h.getCell(`${letra}${f}`).dataValidation = regla;
  });

  // Instrucciones y significado de cada columna
  const hi = libro.addWorksheet("Instrucciones", { views: [{ showGridLines: false }] });
  hi.getColumn(1).width = 26;
  hi.getColumn(2).width = 22;
  hi.getColumn(3).width = 80;
  hi.mergeCells("A1:C1");
  hi.getCell("A1").value = `Cómo subir ${tipo === "estudiantes" ? "estudiantes" : "docentes"} desde Excel`;
  hi.getCell("A1").font = { bold: true, size: 16, color: { argb: AZUL } };
  const pasos = [
    "1. Llena la hoja «Plantilla»: una fila por persona. No cambies los títulos de arriba.",
    "2. Las columnas de título naranja son obligatorias; las azules son opcionales.",
    "3. Guarda el archivo (Excel .xlsx o CSV) y súbelo en el sistema con el botón «Subir lista».",
    "4. El sistema primero te muestra qué entendió (sin guardar nada). Si todo está bien, confirmas y se registran todos.",
    `5. Máximo ${LIMITE_FILAS[tipo]} filas por archivo. Quien ya esté registrado no se duplica.`,
    tipo === "docentes" ? "6. Cada docente recibe su usuario y contraseña al terminar: se muestran UNA sola vez, guárdalas." : "6. Si pones el curso, se inscribe automáticamente y ya aparece para cobrarle y en la lista de asistencia.",
  ];
  pasos.forEach((p, i) => (hi.getCell(`A${i + 3}`).value = p));
  const base = pasos.length + 4;
  hi.getRow(base).values = ["Columna", "Ejemplo", "Qué escribir"];
  hi.getRow(base).font = { bold: true, color: { argb: "FFFFFFFF" } };
  hi.getRow(base).eachCell((c) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } }));
  columnas.forEach((c, i) => {
    const r = hi.getRow(base + 1 + i);
    r.values = [`${c.etiqueta}${c.obligatoria ? " *" : ""}`, c.ejemplo, c.ayuda];
    r.getCell(1).font = { bold: true, color: { argb: c.obligatoria ? "FFC2410C" : "FF000000" } };
    r.getCell(3).alignment = { wrapText: true, vertical: "top" };
  });
  hi.addRow([]);
  hi.addRow(["* obligatorio"]).font = { italic: true };

  const contenido = await libro.xlsx.writeBuffer();
  return new Response(contenido as ArrayBuffer, {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="plantilla-${tipo}-luciden.xlsx"`, "Cache-Control": "no-store" },
  });
}
