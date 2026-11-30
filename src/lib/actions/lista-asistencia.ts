"use server";

import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { hoyBolivia } from "@/lib/bolivia";

export type EstadoMarca = "presente" | "permiso" | "falta";
type Cliente = Awaited<ReturnType<typeof crearClienteServidor>>;

const REGEX_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const DIAS_ATRAS_DOCENTE = 45;

function restarDias(iso: string, dias: number) {
  const [a, m, d] = iso.split("-").map(Number);
  const f = new Date(Date.UTC(a, m - 1, d - dias));
  return f.toISOString().slice(0, 10);
}

/** Comprueba quién es y que la fecha sea válida. Los permisos finos los hace la base de datos (RLS). */
async function validar(fecha: string): Promise<{ ok: true; id: string; rol: string } | { ok: false; error: string }> {
  const usuario = await obtenerUsuarioActual();
  const rol = usuario?.perfil?.rol;
  if (!usuario?.perfil?.activo || !rol || !["docente", "secretaria", "admin_db"].includes(rol)) {
    return { ok: false, error: "No tienes permiso para pasar lista." };
  }
  if (!REGEX_FECHA.test(fecha)) return { ok: false, error: "La fecha no es válida." };
  const hoy = hoyBolivia();
  if (fecha > hoy) return { ok: false, error: "No se puede pasar lista de una fecha futura." };
  if (rol === "docente" && fecha < restarDias(hoy, DIAS_ATRAS_DOCENTE)) {
    return { ok: false, error: `Solo puedes pasar lista de los últimos ${DIAS_ATRAS_DOCENTE} días. Pide ayuda en secretaría.` };
  }
  return { ok: true, id: usuario.id, rol };
}

async function asegurarLista(supabase: Cliente, cursoId: string, fecha: string, usuarioId: string) {
  return supabase
    .from("listas_asistencia")
    .upsert({ curso_id: cursoId, fecha, creada_por: usuarioId }, { onConflict: "curso_id,fecha", ignoreDuplicates: true });
}

/** Estudiantes que cursan esta materia (como curso principal o adicional). */
async function idsInscritos(supabase: Cliente, cursoId: string): Promise<string[]> {
  const [{ data: principales }, { data: extras }] = await Promise.all([
    supabase.from("estudiantes").select("id").eq("curso_id", cursoId).eq("abandono", false).neq("estado_pago", "desactivado"),
    supabase.from("estudiante_cursos").select("estudiante_id").eq("curso_id", cursoId),
  ]);
  return Array.from(new Set([...(principales ?? []).map((e) => e.id), ...(extras ?? []).map((e) => e.estudiante_id)]));
}

function refrescar(cursoId: string) {
  revalidatePath(`/docente/cursos/${cursoId}`);
  revalidatePath(`/secretaria/cursos/${cursoId}`);
}

/** Crea la columna (lista) de un día. Si ya existe, no hace nada. */
export async function crearListaAsistencia(cursoId: string, fecha: string): Promise<{ error?: string }> {
  const v = await validar(fecha);
  if (!v.ok) return { error: v.error };

  const supabase = await crearClienteServidor();
  const { error } = await asegurarLista(supabase, cursoId, fecha, v.id);
  if (error) return { error: "No se pudo crear la lista. Intenta de nuevo." };
  refrescar(cursoId);
  return {};
}

/**
 * Guarda UNA casilla (se llama sola, con cada toque). `estado = null` deja la casilla vacía.
 * Es idempotente: repetir la misma llamada deja el mismo resultado, así que reintentar es seguro.
 */
export async function guardarMarca(
  cursoId: string,
  estudianteId: string,
  fecha: string,
  estado: EstadoMarca | null
): Promise<{ error?: string }> {
  const v = await validar(fecha);
  if (!v.ok) return { error: v.error };
  if (estado !== null && !["presente", "permiso", "falta"].includes(estado)) return { error: "Estado no válido." };

  const supabase = await crearClienteServidor();
  const inscritos = await idsInscritos(supabase, cursoId);
  if (!inscritos.includes(estudianteId)) return { error: "Ese estudiante no está inscrito en este curso." };

  const { error: errorLista } = await asegurarLista(supabase, cursoId, fecha, v.id);
  if (errorLista) return { error: "No se pudo guardar (lista). Intenta de nuevo." };

  if (estado === null) {
    const { error } = await supabase
      .from("asistencias")
      .delete()
      .eq("curso_id", cursoId)
      .eq("estudiante_id", estudianteId)
      .eq("fecha", fecha);
    if (error) return { error: "No se pudo guardar el cambio." };
  } else {
    const { error } = await supabase
      .from("asistencias")
      .upsert(
        { curso_id: cursoId, estudiante_id: estudianteId, fecha, estado, registrado_por: v.id },
        { onConflict: "curso_id,estudiante_id,fecha" }
      );
    if (error) return { error: "No se pudo guardar el cambio." };
  }
  return {};
}

/** Marca como "asistió" a todos los de una lista que aún están en blanco. */
export async function marcarTodosPresentes(cursoId: string, fecha: string): Promise<{ error?: string; marcados?: string[] }> {
  const v = await validar(fecha);
  if (!v.ok) return { error: v.error };

  const supabase = await crearClienteServidor();
  const inscritos = await idsInscritos(supabase, cursoId);
  const { data: existentes } = await supabase
    .from("asistencias")
    .select("estudiante_id")
    .eq("curso_id", cursoId)
    .eq("fecha", fecha);
  const yaMarcados = new Set((existentes ?? []).map((e) => e.estudiante_id));
  const pendientes = inscritos.filter((id) => !yaMarcados.has(id));

  const { error: errorLista } = await asegurarLista(supabase, cursoId, fecha, v.id);
  if (errorLista) return { error: "No se pudo guardar. Intenta de nuevo." };

  if (pendientes.length > 0) {
    const { error } = await supabase
      .from("asistencias")
      .upsert(
        pendientes.map((estudiante_id) => ({ curso_id: cursoId, estudiante_id, fecha, estado: "presente" as const, registrado_por: v.id })),
        { onConflict: "curso_id,estudiante_id,fecha" }
      );
    if (error) return { error: "No se pudo marcar a todos. Intenta de nuevo." };
  }
  return { marcados: pendientes };
}

/** Borra una lista creada por error. Solo se permite si todas sus casillas están vacías. */
export async function eliminarListaAsistencia(cursoId: string, fecha: string): Promise<{ error?: string }> {
  const v = await validar(fecha);
  if (!v.ok) return { error: v.error };

  const supabase = await crearClienteServidor();
  const { count } = await supabase
    .from("asistencias")
    .select("id", { count: "exact", head: true })
    .eq("curso_id", cursoId)
    .eq("fecha", fecha);
  if (count && count > 0) return { error: "Esa lista ya tiene marcas. Deja las casillas en blanco para poder borrarla." };

  const { error } = await supabase.from("listas_asistencia").delete().eq("curso_id", cursoId).eq("fecha", fecha);
  if (error) return { error: "No se pudo borrar la lista." };
  refrescar(cursoId);
  return {};
}
