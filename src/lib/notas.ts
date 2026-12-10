import "server-only";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { crearClienteAdminLibre } from "@/lib/supabase/admin-libre";
import { esEditorActivo } from "@/lib/personal-estado";
import { estudiantesDelCurso } from "@/lib/lista-asistencia";
import {
  NOTA_MINIMA_POR_DEFECTO,
  calcularFila,
  resumirCurso,
  sumaPorcentajes,
  type Evaluacion,
  type FilaCalculada,
  type ResumenCurso,
} from "@/lib/notas-calculo";

export interface AccesoCurso {
  userId: string;
  docenteId: string;
  docenteNombre: string;
  cursoId: string;
  cursoNombre: string;
  /** Contrato vigente: si venció, solo puede mirar. */
  puedeEditar: boolean;
}

/** El docente solo entra a sus propios cursos. Cualquier otro caso devuelve null. */
export async function accesoACurso(cursoId: string): Promise<AccesoCurso | null> {
  const u = await obtenerUsuarioActual();
  if (!u || u.perfil?.rol !== "docente" || !u.perfil.activo) return null;
  const supabase = await crearClienteServidor();
  const { data: docente } = await supabase.from("docentes").select("id, nombres, fecha_final").eq("perfil_id", u.id).maybeSingle();
  if (!docente) return null;
  const { data: curso } = await supabase.from("cursos").select("id, nombre, docente_id").eq("id", cursoId).maybeSingle();
  if (!curso || curso.docente_id !== docente.id) return null;
  return { userId: u.id, docenteId: docente.id, docenteNombre: docente.nombres, cursoId: curso.id, cursoNombre: curso.nombre, puedeEditar: esEditorActivo(docente.fecha_final) };
}

export interface DatosNotas {
  acceso: AccesoCurso;
  evaluaciones: Evaluacion[];
  notaMinima: number;
  cerrada: boolean;
  sumaPorcentajes: number;
  filas: FilaCalculada[];
  resumen: ResumenCurso;
  /** Falta ejecutar aplicar_pagos_notas.sql */
  faltaSql: boolean;
}

export async function cargarDatosNotas(acceso: AccesoCurso): Promise<DatosNotas> {
  const admin = crearClienteAdminLibre();
  const [estudiantes, configR, evalsR, abandonoR] = await Promise.all([
    estudiantesDelCurso(acceso.cursoId),
    admin.from("notas_config").select("nota_minima, cerrada").eq("curso_id", acceso.cursoId).maybeSingle(),
    admin.from("evaluaciones").select("id, nombre, porcentaje, orden").eq("curso_id", acceso.cursoId).order("orden").order("created_at"),
    admin.from("notas_abandono").select("estudiante_id").eq("curso_id", acceso.cursoId),
  ]);
  const faltaSql = !!evalsR.error;
  const evaluaciones: Evaluacion[] = (evalsR.data ?? []).map((e) => ({ id: e.id, nombre: e.nombre, porcentaje: Number(e.porcentaje), orden: e.orden }));

  const notasPor = new Map<string, Record<string, number>>();
  if (evaluaciones.length > 0) {
    const { data } = await admin.from("notas_evaluacion").select("evaluacion_id, estudiante_id, nota").in("evaluacion_id", evaluaciones.map((e) => e.id)).limit(50000);
    for (const n of data ?? []) {
      const m = notasPor.get(n.estudiante_id) ?? {};
      m[n.evaluacion_id] = Number(n.nota);
      notasPor.set(n.estudiante_id, m);
    }
  }
  const abandonaron = new Set((abandonoR.data ?? []).map((a) => a.estudiante_id));
  const minima = Number(configR.data?.nota_minima ?? NOTA_MINIMA_POR_DEFECTO);
  const filas = estudiantes.map((e) => calcularFila({ ...e, abandono: abandonaron.has(e.id), notas: notasPor.get(e.id) ?? {} }, evaluaciones, minima));

  return { acceso, evaluaciones, notaMinima: minima, cerrada: !!configR.data?.cerrada, sumaPorcentajes: sumaPorcentajes(evaluaciones), filas, resumen: resumirCurso(filas), faltaSql };
}

/**
 * Deja las notas finales al día en la tabla `calificaciones`, que usan los indicadores (KPIs) y la vista de
 * secretaría. Se hace con la sesión del propio docente, así queda su nombre en el historial de cambios.
 */
export async function sincronizarCalificaciones(datos: DatosNotas): Promise<void> {
  const supabase = await crearClienteServidor();
  const filas = datos.filas.map((f) => ({
    estudiante_id: f.id,
    curso_id: datos.acceso.cursoId,
    nota_final: f.promedio,
    estado: (f.estado === "aprobado" ? "aprobado" : f.estado === "reprobado" ? "reprobado" : "en_curso") as "aprobado" | "reprobado" | "en_curso",
    registrado_por: datos.acceso.userId,
  }));
  if (filas.length === 0) return;
  const { error } = await supabase.from("calificaciones").upsert(filas, { onConflict: "estudiante_id,curso_id" });
  if (error) console.error("[notas] no se pudo sincronizar calificaciones:", error.message);
}
