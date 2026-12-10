import "server-only";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { crearClienteAdminLibre } from "@/lib/supabase/admin-libre";
import { todasLasFilas } from "@/lib/paginar";
import {
  NOTA_MINIMA_POR_DEFECTO,
  calcularFila,
  redondear2,
  resumirCurso,
  sumaPorcentajes,
  type Evaluacion,
  type FilaCalculada,
  type ResumenCurso,
} from "@/lib/notas-calculo";

const ROLES_VEN_NOTAS = ["secretaria", "admin_contenido", "admin_db"];

export interface CursoConNotas {
  id: string;
  nombre: string;
  activo: boolean;
  docenteId: string | null;
  docenteNombre: string;
  notaMinima: number;
  evaluaciones: Evaluacion[];
  sumaPorcentajes: number;
  filas: FilaCalculada[];
  resumen: ResumenCurso;
}

export interface DocenteConNotas {
  id: string;
  nombre: string;
  cursos: CursoConNotas[];
  resumen: ResumenCurso;
}

export interface PanoramaNotas {
  cursos: CursoConNotas[];
  docentes: DocenteConNotas[];
  faltaSql: boolean;
}

/** Notas de TODOS los cursos y docentes, para secretaría y dirección. Devuelve null si quien pregunta no puede verlas. */
export async function cargarPanoramaNotas(): Promise<PanoramaNotas | null> {
  const u = await obtenerUsuarioActual();
  if (!u?.perfil?.activo || !ROLES_VEN_NOTAS.includes(u.perfil.rol)) return null;

  const supabase = await crearClienteServidor();
  const admin = crearClienteAdminLibre();

  const [{ data: cursos }, { data: docentes }, estPrincipales, extras, evalsR, notasR, abandonoR, configR] = await Promise.all([
    supabase.from("cursos").select("id, nombre, docente_id, activo").order("nombre"),
    supabase.from("docentes").select("id, nombres").order("nombres"),
    todasLasFilas((i, f) =>
      supabase
        .from("estudiantes")
        .select("id, apellido_paterno, apellido_materno, nombres, curso_id")
        .eq("abandono", false)
        .neq("estado_pago", "desactivado")
        .order("id")
        .range(i, f),
    ),
    todasLasFilas((i, f) => supabase.from("estudiante_cursos").select("estudiante_id, curso_id").order("estudiante_id").range(i, f)),
    admin.from("evaluaciones").select("id, curso_id, nombre, porcentaje, orden").order("orden").order("created_at"),
    todasLasFilas((i, f) => admin.from("notas_evaluacion").select("evaluacion_id, estudiante_id, nota").order("id").range(i, f)),
    admin.from("notas_abandono").select("curso_id, estudiante_id"),
    admin.from("notas_config").select("curso_id, nota_minima"),
  ]);

  const faltaSql = !!evalsR.error;
  const estudiantes = new Map<string, { id: string; apellidos: string; nombres: string }>();
  for (const e of estPrincipales.data) {
    estudiantes.set(e.id, { id: e.id, apellidos: `${e.apellido_paterno} ${e.apellido_materno}`.trim(), nombres: e.nombres });
  }
  const delCurso = new Map<string, Set<string>>();
  const anotar = (cursoId: string | null, estId: string) => {
    if (!cursoId) return;
    const s = delCurso.get(cursoId) ?? new Set<string>();
    s.add(estId);
    delCurso.set(cursoId, s);
  };
  for (const e of estPrincipales.data) anotar(e.curso_id, e.id);
  for (const x of extras.data) if (estudiantes.has(x.estudiante_id)) anotar(x.curso_id, x.estudiante_id);

  const evalsPorCurso = new Map<string, Evaluacion[]>();
  const cursoDeEval = new Map<string, string>();
  for (const e of evalsR.data ?? []) {
    const lista = evalsPorCurso.get(e.curso_id) ?? [];
    lista.push({ id: e.id, nombre: e.nombre, porcentaje: Number(e.porcentaje), orden: e.orden });
    evalsPorCurso.set(e.curso_id, lista);
    cursoDeEval.set(e.id, e.curso_id);
  }
  const notasPor = new Map<string, Record<string, number>>();
  for (const n of notasR.data) {
    const c = cursoDeEval.get(n.evaluacion_id);
    if (!c) continue;
    const k = `${c}|${n.estudiante_id}`;
    const m = notasPor.get(k) ?? {};
    m[n.evaluacion_id] = Number(n.nota);
    notasPor.set(k, m);
  }
  const abandonos = new Set((abandonoR.data ?? []).map((a: { curso_id: string; estudiante_id: string }) => `${a.curso_id}|${a.estudiante_id}`));
  const minimas = new Map((configR.data ?? []).map((c: { curso_id: string; nota_minima: number }) => [c.curso_id, Number(c.nota_minima)]));
  const nombreDocente = new Map((docentes ?? []).map((d) => [d.id, d.nombres]));

  const resultado: CursoConNotas[] = (cursos ?? []).map((c) => {
    const evaluaciones = evalsPorCurso.get(c.id) ?? [];
    const minima = minimas.get(c.id) ?? NOTA_MINIMA_POR_DEFECTO;
    const filas = Array.from(delCurso.get(c.id) ?? [])
      .map((id) => estudiantes.get(id)!)
      .sort((a, b) => `${a.apellidos} ${a.nombres}`.localeCompare(`${b.apellidos} ${b.nombres}`, "es"))
      .map((e) => calcularFila({ ...e, abandono: abandonos.has(`${c.id}|${e.id}`), notas: notasPor.get(`${c.id}|${e.id}`) ?? {} }, evaluaciones, minima));
    return {
      id: c.id,
      nombre: c.nombre,
      activo: c.activo,
      docenteId: c.docente_id,
      docenteNombre: c.docente_id ? (nombreDocente.get(c.docente_id) ?? "—") : "Sin docente",
      notaMinima: minima,
      evaluaciones,
      sumaPorcentajes: sumaPorcentajes(evaluaciones),
      filas,
      resumen: resumirCurso(filas),
    };
  });

  const porDocente: DocenteConNotas[] = (docentes ?? []).map((d) => {
    const suyos = resultado.filter((c) => c.docenteId === d.id);
    return { id: d.id, nombre: d.nombres, cursos: suyos, resumen: resumirCurso(suyos.flatMap((c) => c.filas)) };
  });

  return { cursos: resultado, docentes: porDocente, faltaSql };
}

export interface NotaCursoEstudiante {
  cursoId: string;
  curso: string;
  docente: string;
  notaMinima: number;
  evaluaciones: { nombre: string; porcentaje: number; nota: number | null }[];
  promedio: number | null;
  estado: FilaCalculada["estado"];
  faltan: number;
}

/** Todas las notas de un estudiante en todos sus cursos (para el reporte a padres de familia). */
export async function cargarNotasEstudiante(estudianteId: string): Promise<NotaCursoEstudiante[] | null> {
  const pan = await cargarPanoramaNotas();
  if (!pan) return null;
  const salida: NotaCursoEstudiante[] = [];
  for (const c of pan.cursos) {
    const f = c.filas.find((x) => x.id === estudianteId);
    if (!f) continue;
    salida.push({
      cursoId: c.id,
      curso: c.nombre,
      docente: c.docenteNombre,
      notaMinima: c.notaMinima,
      evaluaciones: c.evaluaciones.map((e) => ({ nombre: e.nombre, porcentaje: e.porcentaje, nota: f.notas[e.id] ?? null })),
      promedio: f.promedio,
      estado: f.estado,
      faltan: f.faltan,
    });
  }
  return salida;
}

export const promedioDe = (valores: number[]) => (valores.length === 0 ? null : redondear2(valores.reduce((a, b) => a + b, 0) / valores.length));
