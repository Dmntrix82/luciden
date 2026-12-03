"use server";

import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";

const MAX_PENDIENTES = 20;

/** El docente pide algo; la solicitud la ven la secretaría y la dirección. */
export async function enviarSolicitud(datos: { descripcion: string; cursoId: string | null }): Promise<{ error?: string }> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario?.perfil?.activo || usuario.perfil.rol !== "docente") return { error: "Solo los docentes pueden enviar solicitudes." };

  const descripcion = String(datos.descripcion ?? "").trim().slice(0, 500);
  if (descripcion.length < 3) return { error: "Escribe qué necesitas." };

  const supabase = await crearClienteServidor();
  const { data: docente } = await supabase.from("docentes").select("id").eq("perfil_id", usuario.id).maybeSingle();
  if (!docente) return { error: "Tu cuenta no tiene datos de docente. Avisa en secretaría." };

  const { count } = await supabase
    .from("solicitudes_material")
    .select("id", { count: "exact", head: true })
    .eq("docente_id", docente.id)
    .eq("estado", "pendiente");
  if ((count ?? 0) >= MAX_PENDIENTES) return { error: "Tienes muchas solicitudes pendientes. Espera a que las atiendan." };

  let cursoId: string | null = null;
  if (datos.cursoId) {
    const { data: curso } = await supabase.from("cursos").select("id").eq("id", datos.cursoId).eq("docente_id", docente.id).maybeSingle();
    cursoId = curso?.id ?? null;
  }

  const { error } = await supabase.from("solicitudes_material").insert({ docente_id: docente.id, curso_id: cursoId, descripcion });
  if (error) {
    console.error("[solicitudes] enviar:", error);
    return { error: "No se pudo enviar. Revisa tu conexión e intenta otra vez." };
  }

  revalidatePath("/docente", "layout");
  revalidatePath("/secretaria", "layout");
  revalidatePath("/admin-contenido", "layout");
  return {};
}
