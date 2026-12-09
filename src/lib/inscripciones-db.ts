import type { crearClienteServidor } from "@/lib/supabase/server";
import type { Estudiante } from "@/types/database";

type Cliente = Awaited<ReturnType<typeof crearClienteServidor>>;

/**
 * Los cursos vigentes de un estudiante viven en «inscripciones». De ahí se mantienen al día
 * los campos de siempre (curso principal, cursos adicionales y mensualidad total), que usan
 * las listas de asistencia, los cupos y los reportes.
 */
export async function sincronizarCursosVigentes(supabase: Cliente, estudianteId: string, motivoBaja?: "terminada" | "retirada") {
  const [{ data: activas }, { data: est }] = await Promise.all([
    supabase.from("inscripciones").select("*").eq("estudiante_id", estudianteId).eq("estado", "activa").order("created_at"),
    supabase.from("estudiantes").select("curso_id, abandono, estado_pago").eq("id", estudianteId).single(),
  ]);
  if (!est) return;
  const lista = activas ?? [];
  const principal = lista.find((i) => i.curso_id === est.curso_id) ?? lista[0] ?? null;
  const inicios = lista.map((i) => i.fecha_inicio).sort();
  const finales = lista.map((i) => i.fecha_final);

  await supabase
    .from("estudiantes")
    .update({
      curso_id: principal?.curso_id ?? null,
      mensualidad: lista.reduce((s, i) => s + Number(i.mensualidad), 0),
      ...(lista.length > 0
        ? {
            abandono: false,
            estado_pago: est.estado_pago === "desactivado" ? "activo" : est.estado_pago,
            fecha_inicio: inicios[0],
            fecha_final: finales.some((f) => !f) ? null : ([...finales].sort().pop() ?? null),
          }
        : motivoBaja
          ? { abandono: motivoBaja === "retirada" }
          : {}),
    })
    .eq("id", estudianteId);

  await supabase.from("estudiante_cursos").delete().eq("estudiante_id", estudianteId);
  const adicionales = lista.filter((i) => i.curso_id !== principal?.curso_id);
  if (adicionales.length > 0) {
    await supabase.from("estudiante_cursos").insert(adicionales.map((i) => ({ estudiante_id: estudianteId, curso_id: i.curso_id })));
  }
}

/**
 * Estudiantes anteriores a las cuentas por curso: se les crea su inscripción con los datos de siempre
 * y sus pagos pasan al curso principal.
 */
export async function asegurarInscripciones(supabase: Cliente, est: Estudiante) {
  const { count } = await supabase.from("inscripciones").select("id", { count: "exact", head: true }).eq("estudiante_id", est.id);
  if ((count ?? 0) > 0 || !est.curso_id) return;

  const { data: extras } = await supabase.from("estudiante_cursos").select("curso_id, cursos(precio_mensual)").eq("estudiante_id", est.id);
  const adicionales = ((extras ?? []) as unknown as { curso_id: string; cursos: { precio_mensual: number | null } | null }[]).filter((x) => x.curso_id !== est.curso_id);
  const inicio = est.fecha_inicio ?? est.fecha_inscripcion;
  const baja = est.abandono || est.estado_pago === "desactivado";
  const precioExtras = adicionales.reduce((s, x) => s + Number(x.cursos?.precio_mensual ?? 0), 0);

  const { data: principal } = await supabase
    .from("inscripciones")
    .insert({ estudiante_id: est.id, curso_id: est.curso_id, mensualidad: Math.max(0, Number(est.mensualidad) - precioExtras), fecha_inicio: inicio, fecha_final: est.fecha_final, estado: baja ? "retirada" : "activa" })
    .select("id")
    .single();
  if (adicionales.length > 0) {
    await supabase.from("inscripciones").insert(
      adicionales.map((x) => ({ estudiante_id: est.id, curso_id: x.curso_id, mensualidad: Number(x.cursos?.precio_mensual ?? 0), fecha_inicio: inicio, fecha_final: est.fecha_final, estado: baja ? ("retirada" as const) : ("activa" as const) }))
    );
  }
  if (principal) await supabase.from("pagos").update({ inscripcion_id: principal.id }).eq("estudiante_id", est.id).is("inscripcion_id", null);
}
