import type { crearClienteServidor } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof crearClienteServidor>>;

/** Estudiantes activos inscritos en un curso (como curso principal o adicional). */
export async function inscritosActivos(supabase: Cliente, cursoId: string, excluirEstudianteId?: string): Promise<number> {
  const [{ data: principales }, { data: extras }] = await Promise.all([
    supabase.from("estudiantes").select("id").eq("curso_id", cursoId).eq("abandono", false).neq("estado_pago", "desactivado"),
    supabase.from("estudiante_cursos").select("estudiante_id").eq("curso_id", cursoId),
  ]);
  const ids = new Set((principales ?? []).map((e) => e.id));
  const idsExtra = (extras ?? []).map((e) => e.estudiante_id);
  if (idsExtra.length > 0) {
    const { data: activos } = await supabase
      .from("estudiantes")
      .select("id")
      .in("id", idsExtra)
      .eq("abandono", false)
      .neq("estado_pago", "desactivado");
    for (const e of activos ?? []) ids.add(e.id);
  }
  if (excluirEstudianteId) ids.delete(excluirEstudianteId);
  return ids.size;
}

/** Devuelve un mensaje si el curso ya no tiene cupos, o null si hay lugar (o no tiene límite). */
export async function mensajeCursoLleno(supabase: Cliente, cursoId: string, excluirEstudianteId?: string): Promise<string | null> {
  const { data: curso } = await supabase.from("cursos").select("nombre, cupo_total").eq("id", cursoId).single();
  if (!curso || curso.cupo_total === null) return null;
  const ocupados = await inscritosActivos(supabase, cursoId, excluirEstudianteId);
  if (ocupados >= curso.cupo_total) {
    return `El curso «${curso.nombre}» ya está lleno (${ocupados} de ${curso.cupo_total} cupos). Aumenta el cupo en Cursos o elige otro curso.`;
  }
  return null;
}
