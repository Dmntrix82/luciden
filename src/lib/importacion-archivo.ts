import "server-only";
import ExcelJS from "exceljs";
import { analizarCSV } from "@/lib/csv";

/** Convierte lo que haya en una celda de Excel a texto simple. */
function celdaATexto(c: unknown): string {
  if (c === null || c === undefined) return "";
  if (c instanceof Date) return c.toISOString().slice(0, 10); // Excel guarda las fechas en UTC
  if (typeof c === "object") {
    const o = c as { text?: unknown; result?: unknown; richText?: { text: string }[]; hyperlink?: string };
    if (Array.isArray(o.richText)) return o.richText.map((t) => t.text).join("");
    if (o.result !== undefined) return celdaATexto(o.result);
    if (o.text !== undefined) return String(o.text);
    return "";
  }
  return String(c);
}

/** Lee un .xlsx o .csv (con coma o punto y coma, en UTF-8 o ANSI) y devuelve las filas como texto. */
export async function leerTabla(archivo: File): Promise<string[][]> {
  const nombre = archivo.name.toLowerCase();
  const bytes = await archivo.arrayBuffer();

  if (nombre.endsWith(".xlsx")) {
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(bytes as unknown as ExcelJS.Buffer);
    const hoja = libro.getWorksheet("Plantilla") ?? libro.worksheets[0];
    if (!hoja) return [];
    const filas: string[][] = [];
    hoja.eachRow({ includeEmpty: false }, (fila) => {
      const valores = Array.isArray(fila.values) ? fila.values.slice(1) : [];
      filas.push(Array.from({ length: Math.max(valores.length, fila.cellCount) }, (_, i) => celdaATexto(valores[i]).trim()));
    });
    return filas.filter((f) => f.some((v) => v !== ""));
  }
  if (nombre.endsWith(".xls")) throw new Error("XLS_VIEJO");

  // CSV: Excel en español suele guardar con «;» y en codificación de Windows
  let texto: string;
  try {
    texto = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    texto = new TextDecoder("windows-1252").decode(bytes);
  }
  const primera = texto.split("\n", 1)[0] ?? "";
  const separador = primera.split(";").length > primera.split(",").length ? ";" : primera.split("\t").length > primera.split(",").length ? "\t" : ",";
  return analizarCSV(texto, separador);
}
