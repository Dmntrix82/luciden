"use server";

import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { AULAS_POR_DEFECTO, PALETA, bloqueQueChoca, duracionDe } from "@/lib/horarios";
import type { EstadoPlanificacion, HorarioAula, HorarioBloque, HorarioCurso } from "@/types/database";

type Cliente = Awaited<ReturnType<typeof crearClienteServidor>>;
type Resultado<T = object> = ({ error: string } | ({ error?: undefined } & T));

const ESTADOS: EstadoPlanificacion[] = ["borrador", "planificacion", "vigente", "archivado"];
const REGEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const texto = (v: unknown, max: number) =>
  String(v ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

function refrescar(id?: string) {
  revalidatePath("/secretaria/planificacion", "layout");
  revalidatePath("/admin-contenido/planificacion", "layout");
  if (id) revalidatePath(`/imprimir-horario/${id}`);
}

/** Quién es y si puede planificar. La base de datos vuelve a comprobarlo con sus reglas (RLS). */
async function contexto(): Promise<{ ok: true; supabase: Cliente; id: string } | { ok: false; error: string }> {
  const usuario = await obtenerUsuarioActual();
  const rol = usuario?.perfil?.rol;
  if (!usuario?.perfil?.activo || !rol || !["secretaria", "admin_contenido", "admin_db"].includes(rol)) {
    return { ok: false, error: "No tienes permiso para planificar horarios." };
  }
  return { ok: true, supabase: await crearClienteServidor(), id: usuario.id };
}

/** Un horario archivado no se modifica: se duplica para usarlo como base. */
async function planModificable(supabase: Cliente, planId: string): Promise<string | null> {
  const { data } = await supabase.from("horarios_planificaciones").select("estado").eq("id", planId).maybeSingle();
  if (!data) return "No se encontró esa planificación.";
  if (data.estado === "archivado") return "Este horario está archivado: duplícalo para editar una copia.";
  return null;
}

/* ============================ Planificaciones ============================ */

/** Crea una planificación vacía (con las aulas de siempre) o una copia de otra para usarla de base. */
export async function crearPlanificacion(datos: { nombre: string; periodo: string; base: string | null }): Promise<Resultado<{ id: string }>> {
  const c = await contexto();
  if (!c.ok) return { error: c.error };
  const nombre = texto(datos.nombre, 90);
  if (nombre.length < 2) return { error: "Escribe un nombre para el horario." };

  const { data: plan, error } = await c.supabase
    .from("horarios_planificaciones")
    .insert({ nombre, periodo: texto(datos.periodo, 90) || null, estado: "borrador" })
    .select("id")
    .single();
  if (error || !plan) {
    console.error("[planificacion] crear:", error);
    return { error: `No se pudo crear la planificación${error ? `: ${error.message}` : ""}` };
  }

  if (!datos.base) {
    await c.supabase
      .from("horarios_aulas")
      .insert(AULAS_POR_DEFECTO.map((n, i) => ({ planificacion_id: plan.id, nombre: n, orden: i })));
    refrescar();
    return { id: plan.id };
  }

  // Copia: aulas, cursos (con sus mismos colores) y bloques
  const [{ data: aulas }, { data: cursos }, { data: bloques }] = await Promise.all([
    c.supabase.from("horarios_aulas").select("*").eq("planificacion_id", datos.base).order("orden"),
    c.supabase.from("horarios_cursos").select("*").eq("planificacion_id", datos.base).order("orden"),
    c.supabase.from("horarios_bloques").select("*").eq("planificacion_id", datos.base),
  ]);

  const mapaAulas = new Map<string, string>();
  for (const a of aulas ?? []) {
    const { data: nueva } = await c.supabase
      .from("horarios_aulas")
      .insert({ planificacion_id: plan.id, nombre: a.nombre, orden: a.orden })
      .select("id")
      .single();
    if (nueva) mapaAulas.set(a.id, nueva.id);
  }
  const mapaCursos = new Map<string, string>();
  for (const cu of cursos ?? []) {
    const { data: nuevo } = await c.supabase
      .from("horarios_cursos")
      .insert({ planificacion_id: plan.id, nombre: cu.nombre, duracion_min: cu.duracion_min, color: cu.color, grupo: cu.grupo, docente_id: cu.docente_id, orden: cu.orden })
      .select("id")
      .single();
    if (nuevo) mapaCursos.set(cu.id, nuevo.id);
  }
  const filas = (bloques ?? [])
    .map((b) => ({ planificacion_id: plan.id, curso_id: mapaCursos.get(b.curso_id), aula_id: mapaAulas.get(b.aula_id), dia: b.dia, inicio_min: b.inicio_min, duracion_min: b.duracion_min }))
    .filter((f): f is { planificacion_id: string; curso_id: string; aula_id: string; dia: number; inicio_min: number; duracion_min: number | null } => !!f.curso_id && !!f.aula_id);
  if (filas.length > 0) await c.supabase.from("horarios_bloques").insert(filas);

  refrescar();
  return { id: plan.id };
}

export async function actualizarPlanificacion(
  id: string,
  cambios: { nombre?: string; periodo?: string; estado?: EstadoPlanificacion; notas?: string }
): Promise<Resultado> {
  const c = await contexto();
  if (!c.ok) return { error: c.error };

  const fila: { nombre?: string; periodo?: string | null; estado?: EstadoPlanificacion; notas?: string | null } = {};
  if (cambios.nombre !== undefined) {
    const nombre = texto(cambios.nombre, 90);
    if (nombre.length < 2) return { error: "Escribe un nombre para el horario." };
    fila.nombre = nombre;
  }
  if (cambios.periodo !== undefined) fila.periodo = texto(cambios.periodo, 90) || null;
  if (cambios.notas !== undefined) fila.notas = texto(cambios.notas, 500) || null;
  if (cambios.estado !== undefined) {
    if (!ESTADOS.includes(cambios.estado)) return { error: "Estado no válido." };
    fila.estado = cambios.estado;
  }

  // Un horario archivado solo se puede «reabrir» (cambiar su estado), no editar su contenido
  if (cambios.estado === undefined) {
    const bloqueo = await planModificable(c.supabase, id);
    if (bloqueo) return { error: bloqueo };
  }
  const { error } = await c.supabase.from("horarios_planificaciones").update(fila).eq("id", id);
  if (error) return { error: "No se pudo guardar el cambio." };
  refrescar(id);
  return {};
}

export async function eliminarPlanificacion(id: string): Promise<Resultado> {
  const c = await contexto();
  if (!c.ok) return { error: c.error };
  const { data } = await c.supabase.from("horarios_planificaciones").select("estado").eq("id", id).maybeSingle();
  if (data?.estado === "vigente") return { error: "No se puede borrar el horario vigente. Archívalo o cámbiale el estado primero." };
  const { error } = await c.supabase.from("horarios_planificaciones").delete().eq("id", id);
  if (error) return { error: "No se pudo borrar." };
  refrescar();
  return {};
}

/* ================================ Aulas ================================ */

export async function crearAula(planId: string, nombre: string): Promise<Resultado<{ aula: HorarioAula }>> {
  const c = await contexto();
  if (!c.ok) return { error: c.error };
  const bloqueo = await planModificable(c.supabase, planId);
  if (bloqueo) return { error: bloqueo };
  const limpio = texto(nombre, 40);
  if (limpio.length < 1) return { error: "Escribe el nombre del aula." };

  const { data: ultima } = await c.supabase.from("horarios_aulas").select("orden").eq("planificacion_id", planId).order("orden", { ascending: false }).limit(1);
  const { data, error } = await c.supabase
    .from("horarios_aulas")
    .insert({ planificacion_id: planId, nombre: limpio, orden: (ultima?.[0]?.orden ?? -1) + 1 })
    .select("*")
    .single();
  if (error || !data) return { error: "No se pudo agregar el aula." };
  refrescar(planId);
  return { aula: data };
}

export async function renombrarAula(planId: string, aulaId: string, nombre: string): Promise<Resultado> {
  const c = await contexto();
  if (!c.ok) return { error: c.error };
  const bloqueo = await planModificable(c.supabase, planId);
  if (bloqueo) return { error: bloqueo };
  const limpio = texto(nombre, 40);
  if (limpio.length < 1) return { error: "Escribe el nombre del aula." };
  const { error } = await c.supabase.from("horarios_aulas").update({ nombre: limpio }).eq("id", aulaId).eq("planificacion_id", planId);
  if (error) return { error: "No se pudo cambiar el nombre." };
  refrescar(planId);
  return {};
}

export async function eliminarAula(planId: string, aulaId: string): Promise<Resultado> {
  const c = await contexto();
  if (!c.ok) return { error: c.error };
  const bloqueo = await planModificable(c.supabase, planId);
  if (bloqueo) return { error: bloqueo };
  const { error } = await c.supabase.from("horarios_aulas").delete().eq("id", aulaId).eq("planificacion_id", planId);
  if (error) return { error: "No se pudo quitar el aula." };
  refrescar(planId);
  return {};
}

/* ================================ Cursos ================================ */

interface DatosCurso {
  nombre: string;
  duracion_min: number;
  color: string;
  grupo: string;
  docente_id: string | null;
}

function validarCurso(d: DatosCurso): { fila: { nombre: string; duracion_min: number; color: string; grupo: string | null; docente_id: string | null } } | { error: string } {
  const nombre = texto(d.nombre, 80);
  if (nombre.length < 2) return { error: "Escribe el nombre del curso." };
  const duracion = Math.round(Number(d.duracion_min));
  if (!Number.isFinite(duracion) || duracion < 15 || duracion > 720) return { error: "La duración debe ser de 15 minutos a 12 horas." };
  if (!REGEX_COLOR.test(d.color) || !PALETA.some((p) => p.hex.toLowerCase() === d.color.toLowerCase())) return { error: "Elige un color de la paleta." };
  return { fila: { nombre, duracion_min: duracion, color: d.color.toLowerCase(), grupo: texto(d.grupo, 60) || null, docente_id: d.docente_id || null } };
}

export async function crearCursoPlan(planId: string, datos: DatosCurso): Promise<Resultado<{ curso: HorarioCurso }>> {
  const c = await contexto();
  if (!c.ok) return { error: c.error };
  const bloqueo = await planModificable(c.supabase, planId);
  if (bloqueo) return { error: bloqueo };
  const v = validarCurso(datos);
  if ("error" in v) return v;

  const { data: ultimo } = await c.supabase.from("horarios_cursos").select("orden").eq("planificacion_id", planId).order("orden", { ascending: false }).limit(1);
  const { data, error } = await c.supabase
    .from("horarios_cursos")
    .insert({ planificacion_id: planId, ...v.fila, orden: (ultimo?.[0]?.orden ?? -1) + 1 })
    .select("*")
    .single();
  if (error?.code === "23505") return { error: "Otro curso de este horario ya usa ese color. Elige uno distinto." };
  if (error || !data) return { error: "No se pudo guardar el curso." };
  refrescar(planId);
  return { curso: data };
}

export async function actualizarCursoPlan(planId: string, cursoId: string, datos: DatosCurso): Promise<Resultado<{ curso: HorarioCurso }>> {
  const c = await contexto();
  if (!c.ok) return { error: c.error };
  const bloqueo = await planModificable(c.supabase, planId);
  if (bloqueo) return { error: bloqueo };
  const v = validarCurso(datos);
  if ("error" in v) return v;

  // Si se alarga el curso, sus bloques no deben pisarse con otros
  const [{ data: bloques }, { data: cursos }] = await Promise.all([
    c.supabase.from("horarios_bloques").select("*").eq("planificacion_id", planId),
    c.supabase.from("horarios_cursos").select("*").eq("planificacion_id", planId),
  ]);
  const mapa = new Map((cursos ?? []).map((x) => [x.id, x]));
  const actual = mapa.get(cursoId);
  if (!actual) return { error: "No se encontró el curso." };
  mapa.set(cursoId, { ...actual, duracion_min: v.fila.duracion_min });
  for (const b of (bloques ?? []).filter((x) => x.curso_id === cursoId && x.duracion_min === null)) {
    const choque = bloqueQueChoca(bloques ?? [], mapa, b, v.fila.duracion_min, b.id);
    if (choque) return { error: "Con esa duración, el curso se pisaría con otra clase del horario. Mueve primero la otra clase." };
    if (b.inicio_min + v.fila.duracion_min > 24 * 60) return { error: "Con esa duración una clase pasaría de la medianoche." };
  }

  const { data, error } = await c.supabase.from("horarios_cursos").update(v.fila).eq("id", cursoId).eq("planificacion_id", planId).select("*").single();
  if (error?.code === "23505") return { error: "Otro curso de este horario ya usa ese color. Elige uno distinto." };
  if (error || !data) return { error: "No se pudo guardar el curso." };
  refrescar(planId);
  return { curso: data };
}

export async function eliminarCursoPlan(planId: string, cursoId: string): Promise<Resultado> {
  const c = await contexto();
  if (!c.ok) return { error: c.error };
  const bloqueo = await planModificable(c.supabase, planId);
  if (bloqueo) return { error: bloqueo };
  const { error } = await c.supabase.from("horarios_cursos").delete().eq("id", cursoId).eq("planificacion_id", planId);
  if (error) return { error: "No se pudo quitar el curso." };
  refrescar(planId);
  return {};
}

/* ================================ Bloques ================================ */

async function datosDelPlan(supabase: Cliente, planId: string) {
  const [{ data: bloques }, { data: cursos }, { data: aulas }] = await Promise.all([
    supabase.from("horarios_bloques").select("*").eq("planificacion_id", planId),
    supabase.from("horarios_cursos").select("*").eq("planificacion_id", planId),
    supabase.from("horarios_aulas").select("id").eq("planificacion_id", planId),
  ]);
  return {
    bloques: (bloques ?? []) as HorarioBloque[],
    cursos: new Map((cursos ?? []).map((x) => [x.id, x as HorarioCurso])),
    aulas: new Set((aulas ?? []).map((a) => a.id)),
  };
}

function ubicacionValida(inicio: number, dia: number, duracion: number): string | null {
  if (!Number.isInteger(dia) || dia < 1 || dia > 7) return "Día no válido.";
  if (!Number.isInteger(inicio) || inicio < 0 || inicio + duracion > 24 * 60) return "La clase se pasa del día.";
  return null;
}

/** Coloca una o varias fichas en el horario (por ejemplo, la misma clase lunes, miércoles y viernes). */
export async function crearBloques(
  planId: string,
  items: { curso_id: string; aula_id: string; dia: number; inicio_min: number }[]
): Promise<Resultado<{ bloques: HorarioBloque[] }>> {
  const c = await contexto();
  if (!c.ok) return { error: c.error };
  const bloqueo = await planModificable(c.supabase, planId);
  if (bloqueo) return { error: bloqueo };
  if (!Array.isArray(items) || items.length === 0 || items.length > 14) return { error: "Nada que colocar." };

  const { bloques, cursos, aulas } = await datosDelPlan(c.supabase, planId);
  const acumulados = [...bloques];
  const nuevos: { planificacion_id: string; curso_id: string; aula_id: string; dia: number; inicio_min: number }[] = [];

  for (const it of items) {
    const curso = cursos.get(it.curso_id);
    if (!curso || !aulas.has(it.aula_id)) return { error: "El curso o el aula no existen en este horario." };
    const invalido = ubicacionValida(it.inicio_min, it.dia, curso.duracion_min);
    if (invalido) return { error: invalido };
    const choque = bloqueQueChoca(acumulados, cursos, it, curso.duracion_min);
    if (choque) {
      const otro = cursos.get(choque.curso_id)?.nombre ?? "otra clase";
      return { error: `Ese espacio ya está ocupado por «${otro}».` };
    }
    acumulados.push({ id: `nuevo-${nuevos.length}`, created_at: "", duracion_min: null, ...it, planificacion_id: planId });
    nuevos.push({ planificacion_id: planId, ...it });
  }

  const { data, error } = await c.supabase.from("horarios_bloques").insert(nuevos).select("*");
  if (error || !data) return { error: "No se pudo colocar la ficha." };
  refrescar(planId);
  return { bloques: data };
}

export async function moverBloque(
  planId: string,
  bloqueId: string,
  donde: { aula_id: string; dia: number; inicio_min: number }
): Promise<Resultado<{ bloque: HorarioBloque }>> {
  const c = await contexto();
  if (!c.ok) return { error: c.error };
  const bloqueo = await planModificable(c.supabase, planId);
  if (bloqueo) return { error: bloqueo };

  const { bloques, cursos, aulas } = await datosDelPlan(c.supabase, planId);
  const actual = bloques.find((b) => b.id === bloqueId);
  const curso = actual ? cursos.get(actual.curso_id) : null;
  if (!actual || !curso) return { error: "No se encontró esa clase." };
  if (!aulas.has(donde.aula_id)) return { error: "El aula no existe en este horario." };
  const dur = duracionDe(actual, curso);
  const invalido = ubicacionValida(donde.inicio_min, donde.dia, dur);
  if (invalido) return { error: invalido };
  const choque = bloqueQueChoca(bloques, cursos, donde, dur, bloqueId);
  if (choque) return { error: `Ese espacio ya está ocupado por «${cursos.get(choque.curso_id)?.nombre ?? "otra clase"}».` };

  const { data, error } = await c.supabase.from("horarios_bloques").update(donde).eq("id", bloqueId).eq("planificacion_id", planId).select("*").single();
  if (error || !data) return { error: "No se pudo mover la clase." };
  refrescar(planId);
  return { bloque: data };
}

/** Cambia cuánto dura UNA clase ya colocada (null = vuelve a la duración del curso). */
export async function cambiarDuracionBloque(planId: string, bloqueId: string, minutos: number | null): Promise<Resultado<{ bloque: HorarioBloque }>> {
  const c = await contexto();
  if (!c.ok) return { error: c.error };
  const bloqueo = await planModificable(c.supabase, planId);
  if (bloqueo) return { error: bloqueo };
  if (minutos !== null && (!Number.isInteger(minutos) || minutos < 15 || minutos > 720 || minutos % 15 !== 0)) return { error: "Duración no válida." };

  const { bloques, cursos } = await datosDelPlan(c.supabase, planId);
  const actual = bloques.find((b) => b.id === bloqueId);
  const curso = actual ? cursos.get(actual.curso_id) : null;
  if (!actual || !curso) return { error: "No se encontró esa clase." };
  const dur = minutos ?? curso.duracion_min;
  const invalido = ubicacionValida(actual.inicio_min, actual.dia, dur);
  if (invalido) return { error: invalido };
  const choque = bloqueQueChoca(bloques, cursos, actual, dur, bloqueId);
  if (choque) return { error: `Con esa duración se pisaría con «${cursos.get(choque.curso_id)?.nombre ?? "otra clase"}».` };

  const { data, error } = await c.supabase.from("horarios_bloques").update({ duracion_min: minutos }).eq("id", bloqueId).eq("planificacion_id", planId).select("*").single();
  if (error || !data) {
    console.error("[planificacion] duración:", error);
    return { error: error?.code === "42703" ? "Falta actualizar la base de datos: ejecuta supabase/aplicar_planificador.sql en Supabase." : "No se pudo cambiar la duración." };
  }
  refrescar(planId);
  return { bloque: data };
}

export async function eliminarBloque(planId: string, bloqueId: string): Promise<Resultado> {
  const c = await contexto();
  if (!c.ok) return { error: c.error };
  const bloqueo = await planModificable(c.supabase, planId);
  if (bloqueo) return { error: bloqueo };
  const { error } = await c.supabase.from("horarios_bloques").delete().eq("id", bloqueId).eq("planificacion_id", planId);
  if (error) return { error: "No se pudo quitar la clase." };
  refrescar(planId);
  return {};
}
