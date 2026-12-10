import ExcelJS from "exceljs";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { registrarActividad } from "@/lib/auditoria";
import { quienRespalda } from "@/lib/respaldo-permiso";
import { hoyBolivia } from "@/lib/bolivia";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Fila = Record<string, unknown>;

/** [tabla, nombre de la hoja, solo dirección] */
const TABLAS: [string, string, boolean?][] = [
  ["estudiantes", "Estudiantes"],
  ["estudiante_telefonos", "Teléfonos"],
  ["estudiante_autorizados", "Autorizados"],
  ["estudiante_cursos", "Cursos adicionales"],
  ["inscripciones", "Cursos por estudiante"],
  ["pagos", "Pagos"],
  ["cursos", "Cursos"],
  ["curso_horarios", "Horarios de cursos"],
  ["listas_asistencia", "Listas creadas"],
  ["asistencias", "Asistencia estudiantes"],
  ["asistencia_docentes", "Asistencia docentes"],
  ["calificaciones", "Calificaciones"],
  ["docentes", "Docentes"],
  ["secretarias", "Secretarias", true],
  ["docente_sueldos", "Sueldos", true],
  ["solicitudes_material", "Solicitudes"],
  ["horarios_planificaciones", "Planificaciones"],
  ["horarios_aulas", "Plan - aulas"],
  ["horarios_cursos", "Plan - cursos"],
  ["horarios_bloques", "Plan - clases"],
];

/** Supabase entrega máximo 1000 filas por consulta: se pide por tandas para no dejar nada fuera. */
async function leerTodo(admin: ReturnType<typeof crearClienteAdmin>, tabla: string): Promise<Fila[] | null> {
  const filas: Fila[] = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await admin
      .from(tabla as "estudiantes")
      .select("*")
      .range(desde, desde + 999);
    if (error) {
      console.error("[respaldo]", tabla, error.message);
      return null;
    }
    filas.push(...((data ?? []) as unknown as Fila[]));
    if (!data || data.length < 1000) return filas;
  }
}

export async function GET() {
  const quien = await quienRespalda();
  if (!quien) return new Response("No autorizado.", { status: 401 });

  const admin = crearClienteAdmin();
  const tablas = TABLAS.filter(([, , soloDireccion]) => !soloDireccion || quien.rol !== "secretaria");
  const datos = new Map<string, Fila[] | null>();
  for (const [tabla] of tablas) datos.set(tabla, await leerTodo(admin, tabla));

  // Para que se entienda al leerlo: junto a cada identificador se pone el nombre
  const nombres = new Map<string, string>();
  for (const e of datos.get("estudiantes") ?? []) nombres.set(String(e.id), `${e.apellido_paterno} ${e.apellido_materno} ${e.nombres}`.replace(/\s+/g, " ").trim());
  for (const t of ["docentes", "cursos", "horarios_cursos", "horarios_aulas", "horarios_planificaciones"]) {
    for (const f of datos.get(t) ?? []) nombres.set(String(f.id), String(f.nombres ?? f.nombre ?? ""));
  }
  const REFERENCIAS: Record<string, string> = { estudiante_id: "estudiante", docente_id: "docente", curso_id: "curso", aula_id: "aula", planificacion_id: "planificación" };

  const libro = new ExcelJS.Workbook();
  libro.creator = "LUCIDEN";
  const resumen = libro.addWorksheet("Resumen");
  resumen.columns = [{ width: 28 }, { width: 42 }];
  resumen.addRow(["RESPALDO LUCIDEN", ""]).font = { bold: true, size: 14 };
  resumen.addRow(["Fecha", hoyBolivia()]);
  resumen.addRow(["Generado por", quien.nombre]);
  resumen.addRow([]);
  resumen.addRow(["Hoja", "Registros"]).font = { bold: true };

  for (const [tabla, titulo] of tablas) {
    const filas = datos.get(tabla) ?? null;
    resumen.addRow([titulo, filas === null ? "NO SE PUDO LEER" : filas.length]);
    if (!filas) continue;
    const hoja = libro.addWorksheet(titulo.slice(0, 31));
    if (filas.length === 0) {
      hoja.addRow(["Sin registros"]);
      continue;
    }
    const claves = Object.keys(filas[0]);
    const columnas = claves.flatMap((k) => (REFERENCIAS[k] ? [REFERENCIAS[k], k] : [k]));
    hoja.columns = columnas.map((c) => ({ header: c, key: c, width: c.endsWith("id") ? 38 : 22 }));
    for (const f of filas) {
      const fila: Fila = { ...f };
      for (const [k, etiqueta] of Object.entries(REFERENCIAS)) if (k in f) fila[etiqueta] = nombres.get(String(f[k])) ?? "";
      // Texto siempre como texto (nunca como fórmula)
      for (const [k, v] of Object.entries(fila)) if (v !== null && typeof v === "object") fila[k] = JSON.stringify(v);
      hoja.addRow(fila);
    }
    hoja.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    hoja.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0236A2" } };
    hoja.views = [{ state: "frozen", ySplit: 1 }];
  }

  await registrarActividad({ accion: "descargó", categoria: "Descargas", descripcion: `${quien.nombre || "Alguien"} descargó el respaldo completo (Excel).` });
  const contenido = await libro.xlsx.writeBuffer();
  return new Response(contenido as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="respaldo-luciden-${hoyBolivia()}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
