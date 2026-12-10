"use server";

import { registrarActividad } from "@/lib/auditoria";
import { revalidatePath } from "next/cache";
import { crearClienteAdminLibre } from "@/lib/supabase/admin-libre";
import { accesoACurso, cargarDatosNotas, sincronizarCalificaciones, type AccesoCurso } from "@/lib/notas";
import { sumaPorcentajes } from "@/lib/notas-calculo";

export interface ResultadoNotas {
  error?: string;
}

const SIN_SQL = "No se pudo guardar. Falta ejecutar aplicar_pagos_notas.sql en Supabase.";

async function permitido(cursoId: string): Promise<{ acceso: AccesoCurso } | { error: string }> {
  const acceso = await accesoACurso(cursoId);
  if (!acceso) return { error: "Este curso no es tuyo." };
  if (!acceso.puedeEditar) return { error: "Tu contrato venció: puedes ver las notas pero no cambiarlas." };
  return { acceso };
}

/** Recalcula, deja las notas finales al día para los indicadores y refresca la pantalla. */
async function terminar(acceso: AccesoCurso): Promise<ResultadoNotas> {
  await sincronizarCalificaciones(await cargarDatosNotas(acceso));
  revalidatePath(`/docente/cursos/${acceso.cursoId}/notas`);
  return {};
}

async function anotar(a: AccesoCurso, que: string) {
  await registrarActividad({ accion: "modificó", categoria: "Notas", tabla: "evaluaciones", registroId: a.cursoId, descripcion: `${a.docenteNombre} ${que} en «${a.cursoNombre}».` });
}

async function evaluacionesDe(cursoId: string) {
  const { data, error } = await crearClienteAdminLibre().from("evaluaciones").select("id, porcentaje").eq("curso_id", cursoId);
  return { lista: (data ?? []).map((e) => ({ id: e.id as string, porcentaje: Number(e.porcentaje) })), error };
}

async function configuracionAbierta(cursoId: string): Promise<boolean> {
  const { data } = await crearClienteAdminLibre().from("notas_config").select("cerrada").eq("curso_id", cursoId).maybeSingle();
  return !data?.cerrada;
}

function validarEvaluacion(nombre: string, porcentaje: number): string | null {
  if (nombre.trim().length < 1 || nombre.trim().length > 60) return "Escribe el nombre de la evaluación (hasta 60 letras).";
  if (!Number.isFinite(porcentaje) || porcentaje <= 0 || porcentaje > 100) return "El porcentaje debe estar entre 1 y 100.";
  return null;
}

export async function crearEvaluacion(cursoId: string, nombre: string, porcentaje: number): Promise<ResultadoNotas> {
  const p = await permitido(cursoId);
  if ("error" in p) return p;
  const malo = validarEvaluacion(nombre, porcentaje);
  if (malo) return { error: malo };
  if (!(await configuracionAbierta(cursoId))) return { error: "La configuración está cerrada. Toca «Reabrir» para cambiar las evaluaciones." };
  const { lista, error: e0 } = await evaluacionesDe(cursoId);
  if (e0) return { error: SIN_SQL };
  const suma = sumaPorcentajes(lista);
  if (suma + porcentaje > 100) return { error: `Los porcentajes no pueden pasar de 100 %. Ya hay ${suma} % repartido: solo te quedan ${Math.round((100 - suma) * 100) / 100} %.` };
  const { error } = await crearClienteAdminLibre().from("evaluaciones").insert({ curso_id: cursoId, nombre: nombre.trim(), porcentaje, orden: lista.length });
  if (error) return { error: SIN_SQL };
  await anotar(p.acceso, `creó la evaluación «${nombre.trim()}» (${porcentaje}%)`);
  return terminar(p.acceso);
}

export async function editarEvaluacion(cursoId: string, evaluacionId: string, nombre: string, porcentaje: number): Promise<ResultadoNotas> {
  const p = await permitido(cursoId);
  if ("error" in p) return p;
  const malo = validarEvaluacion(nombre, porcentaje);
  if (malo) return { error: malo };
  if (!(await configuracionAbierta(cursoId))) return { error: "La configuración está cerrada. Toca «Reabrir» para cambiar las evaluaciones." };
  const { lista } = await evaluacionesDe(cursoId);
  if (!lista.some((e) => e.id === evaluacionId)) return { error: "Esa evaluación ya no existe." };
  const otras = sumaPorcentajes(lista.filter((e) => e.id !== evaluacionId));
  if (otras + porcentaje > 100) return { error: `Los porcentajes no pueden pasar de 100 %. Las demás suman ${otras} %: a esta le caben ${Math.round((100 - otras) * 100) / 100} % como máximo.` };
  const { error } = await crearClienteAdminLibre().from("evaluaciones").update({ nombre: nombre.trim(), porcentaje, updated_at: new Date().toISOString() }).eq("id", evaluacionId).eq("curso_id", cursoId);
  if (error) return { error: "No se pudo guardar." };
  await anotar(p.acceso, `cambió una evaluación a «${nombre.trim()}» (${porcentaje}%)`);
  return terminar(p.acceso);
}

export async function eliminarEvaluacion(cursoId: string, evaluacionId: string): Promise<ResultadoNotas> {
  const p = await permitido(cursoId);
  if ("error" in p) return p;
  if (!(await configuracionAbierta(cursoId))) return { error: "La configuración está cerrada. Toca «Reabrir» para cambiar las evaluaciones." };
  const { error } = await crearClienteAdminLibre().from("evaluaciones").delete().eq("id", evaluacionId).eq("curso_id", cursoId);
  if (error) return { error: "No se pudo eliminar." };
  await anotar(p.acceso, "eliminó una evaluación");
  return terminar(p.acceso);
}

/** Guarda (o borra, si viene vacía) la nota de un estudiante en una evaluación. Se llama sola al salir de la casilla. */
export async function guardarNotaEvaluacion(cursoId: string, evaluacionId: string, estudianteId: string, valor: string): Promise<ResultadoNotas> {
  const p = await permitido(cursoId);
  if ("error" in p) return p;
  const admin = crearClienteAdminLibre();
  // La evaluación debe ser de este curso
  const { data: ev } = await admin.from("evaluaciones").select("id").eq("id", evaluacionId).eq("curso_id", cursoId).maybeSingle();
  if (!ev) return { error: "Esa evaluación ya no existe." };

  const limpio = valor.trim().replace(",", ".");
  if (limpio === "") {
    const { error } = await admin.from("notas_evaluacion").delete().eq("evaluacion_id", evaluacionId).eq("estudiante_id", estudianteId);
    if (error) return { error: "No se pudo guardar la nota." };
  } else {
    const nota = Number(limpio);
    if (!Number.isFinite(nota) || nota < 0 || nota > 100) return { error: "La nota debe estar entre 0 y 100." };
    const { error } = await admin
      .from("notas_evaluacion")
      .upsert({ evaluacion_id: evaluacionId, estudiante_id: estudianteId, nota: Math.round(nota * 100) / 100, registrado_por: p.acceso.userId, updated_at: new Date().toISOString() }, { onConflict: "evaluacion_id,estudiante_id" });
    if (error) return { error: "No se pudo guardar la nota." };
  }
  return terminar(p.acceso);
}

export async function marcarAbandono(cursoId: string, estudianteId: string, abandono: boolean): Promise<ResultadoNotas> {
  const p = await permitido(cursoId);
  if ("error" in p) return p;
  const admin = crearClienteAdminLibre();
  const { error } = abandono
    ? await admin.from("notas_abandono").upsert({ curso_id: cursoId, estudiante_id: estudianteId, registrado_por: p.acceso.userId }, { onConflict: "curso_id,estudiante_id" })
    : await admin.from("notas_abandono").delete().eq("curso_id", cursoId).eq("estudiante_id", estudianteId);
  if (error) return { error: SIN_SQL };
  return terminar(p.acceso);
}

export async function guardarNotaMinima(cursoId: string, minima: number): Promise<ResultadoNotas> {
  const p = await permitido(cursoId);
  if ("error" in p) return p;
  if (!Number.isFinite(minima) || minima < 1 || minima > 100) return { error: "La nota mínima debe estar entre 1 y 100." };
  const { error } = await crearClienteAdminLibre().from("notas_config").upsert({ curso_id: cursoId, nota_minima: minima, updated_at: new Date().toISOString() }, { onConflict: "curso_id" });
  if (error) return { error: SIN_SQL };
  return terminar(p.acceso);
}

/** Cerrar solo se puede cuando los porcentajes suman exactamente 100 %. */
export async function cerrarConfiguracion(cursoId: string, cerrar: boolean): Promise<ResultadoNotas> {
  const p = await permitido(cursoId);
  if ("error" in p) return p;
  if (cerrar) {
    const { lista } = await evaluacionesDe(cursoId);
    const suma = sumaPorcentajes(lista);
    if (suma !== 100) return { error: `Los porcentajes suman ${suma} %. Para cerrar la configuración deben sumar exactamente 100 % (faltan ${Math.round((100 - suma) * 100) / 100} %).` };
  }
  const { error } = await crearClienteAdminLibre().from("notas_config").upsert({ curso_id: cursoId, cerrada: cerrar, updated_at: new Date().toISOString() }, { onConflict: "curso_id" });
  if (error) return { error: SIN_SQL };
  return terminar(p.acceso);
}
