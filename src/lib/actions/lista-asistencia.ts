"use server";

import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { hoyBolivia } from "@/lib/bolivia";
import { estudiantesBloqueados } from "@/lib/bloqueo-pago";

export type EstadoMarca = "presente" | "permiso" | "falta";
type Cliente = Awaited<ReturnType<typeof crearClienteServidor>>;

const REGEX_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const DIAS_ATRAS_DOCENTE = 45;

/** Solo en tu computador (desarrollo): agrega la causa técnica real al mensaje. */
function detalle(error: { message: string } | null | undefined): string {
  if (process.env.NODE_ENV === "production" || !error) return "";
  console.error("[lista-asistencia]", error);
  return ` (Detalle técnico: ${error.message})`;
}

function restarDias(iso: string, dias: number) {
  const [a, m, d] = iso.split("-").map(Number);
  const f = new Date(Date.UTC(a, m - 1, d - dias));
  return f.toISOString().slice(0, 10);
}

async function usuarioPermitido(): Promise<{ ok: true; id: string; rol: string } | { ok: false; error: string }> {
  const usuario = await obtenerUsuarioActual();
  const rol = usuario?.perfil?.rol;
  if (!usuario?.perfil?.activo || !rol || !["docente", "secretaria", "admin_contenido", "admin_db"].includes(rol)) {
    return { ok: false, error: "No tienes permiso para pasar lista." };
  }
  return { ok: true, id: usuario.id, rol };
}

function errorDeFecha(fecha: string, rol: string): string | null {
  if (!REGEX_FECHA.test(fecha)) return "La fecha no es válida.";
  const hoy = hoyBolivia();
  if (fecha > hoy) return "No se puede pasar lista de una fecha futura.";
  if (rol === "docente" && fecha < restarDias(hoy, DIAS_ATRAS_DOCENTE)) {
    return `Solo puedes pasar lista de los últimos ${DIAS_ATRAS_DOCENTE} días. Pide ayuda en secretaría.`;
  }
  return null;
}

/** Comprueba quién es y que la fecha sea válida. Los permisos finos los hace la base de datos (RLS). */
async function validar(fecha: string): Promise<{ ok: true; id: string; rol: string } | { ok: false; error: string }> {
  const u = await usuarioPermitido();
  if (!u.ok) return u;
  const e = errorDeFecha(fecha, u.rol);
  return e ? { ok: false, error: e } : u;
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
  if (error) return { error: `No se pudo crear la lista. Intenta de nuevo.${detalle(error)}` };
  refrescar(cursoId);
  return {};
}

export interface CambioMarca {
  estudianteId: string;
  fecha: string;
  /** null = dejar la casilla vacía */
  estado: EstadoMarca | null;
}

/**
 * Guarda VARIAS casillas de una vez (el cliente las agrupa mientras el docente toca).
 * Es idempotente: reenviar el mismo lote deja el mismo resultado, así que reintentar es seguro.
 * Las casillas de estudiantes que no pertenecen al curso se ignoran.
 */
export async function guardarMarcas(cursoId: string, cambios: CambioMarca[]): Promise<{ error?: string; ignorados?: number; bloqueados?: number }> {
  if (!Array.isArray(cambios) || cambios.length === 0) return {};
  if (cambios.length > 1000) return { error: "Demasiados cambios a la vez." };

  const u = await usuarioPermitido();
  if (!u.ok) return { error: u.error };

  for (const c of cambios) {
    const e = errorDeFecha(c.fecha, u.rol);
    if (e) return { error: e };
    if (c.estado !== null && !["presente", "permiso", "falta"].includes(c.estado)) return { error: "Estado no válido." };
  }

  const supabase = await crearClienteServidor();
  const inscritos = new Set(await idsInscritos(supabase, cursoId));
  const delCurso = cambios.filter((c) => inscritos.has(c.estudianteId));
  const ignorados = cambios.length - delCurso.length;

  // Quien debe pagar no puede pasar clases: aunque alguien intente saltarse la pantalla, aquí se rechaza.
  const bloqueos = await estudiantesBloqueados(Array.from(new Set(delCurso.map((c) => c.estudianteId))));
  const validos = delCurso.filter((c) => !bloqueos.has(c.estudianteId));
  const rechazadosPorDeuda = delCurso.length - validos.length;

  // La lista de ese día ya se creó al crear la columna; esto solo la asegura (si falla, no importa:
  // las marcas igual aparecen porque la pantalla toma las fechas de las propias marcas).
  const fechas = Array.from(new Set(validos.map((c) => c.fecha)));
  if (fechas.length > 0) {
    await supabase
      .from("listas_asistencia")
      .upsert(fechas.map((fecha) => ({ curso_id: cursoId, fecha, creada_por: u.id })), {
        onConflict: "curso_id,fecha",
        ignoreDuplicates: true,
      });
  }

  const poner = validos.filter((c) => c.estado !== null);
  if (poner.length > 0) {
    const { error } = await supabase.from("asistencias").upsert(
      poner.map((c) => ({
        curso_id: cursoId,
        estudiante_id: c.estudianteId,
        fecha: c.fecha,
        estado: c.estado as EstadoMarca,
        registrado_por: u.id,
      })),
      { onConflict: "curso_id,estudiante_id,fecha" }
    );
    if (error) return { error: `No se pudo guardar el cambio.${detalle(error)}` };
  }

  const vaciar = validos.filter((c) => c.estado === null);
  for (const fecha of Array.from(new Set(vaciar.map((c) => c.fecha)))) {
    const ids = vaciar.filter((c) => c.fecha === fecha).map((c) => c.estudianteId);
    const { error } = await supabase
      .from("asistencias")
      .delete()
      .eq("curso_id", cursoId)
      .eq("fecha", fecha)
      .in("estudiante_id", ids);
    if (error) return { error: `No se pudo guardar el cambio.${detalle(error)}` };
  }

  return { ignorados, bloqueados: rechazadosPorDeuda };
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
  const bloqueos = await estudiantesBloqueados(inscritos);
  const pendientes = inscritos.filter((id) => !yaMarcados.has(id) && !bloqueos.has(id));

  const { error: errorLista } = await asegurarLista(supabase, cursoId, fecha, v.id);
  if (errorLista) return { error: `No se pudo guardar. Intenta de nuevo.${detalle(errorLista)}` };

  if (pendientes.length > 0) {
    const { error } = await supabase
      .from("asistencias")
      .upsert(
        pendientes.map((estudiante_id) => ({ curso_id: cursoId, estudiante_id, fecha, estado: "presente" as const, registrado_por: v.id })),
        { onConflict: "curso_id,estudiante_id,fecha" }
      );
    if (error) return { error: `No se pudo marcar a todos. Intenta de nuevo.${detalle(error)}` };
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
  if (error) return { error: `No se pudo borrar la lista.${detalle(error)}` };
  refrescar(cursoId);
  return {};
}
