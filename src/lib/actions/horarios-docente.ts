"use server";

import { revalidatePath } from "next/cache";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { refrescarPublico } from "@/lib/refrescar-publico";

const REGEX_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Cambia la hora de entrada y salida de las clases de un docente (secretaría o dirección). */
export async function guardarHorariosDocente(docenteId: string, cambios: { id: string; inicio: string; fin: string }[]): Promise<{ error?: string }> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario?.perfil?.activo || !["secretaria", "admin_contenido", "admin_db"].includes(usuario.perfil.rol)) {
    return { error: "No tienes permiso para cambiar horarios." };
  }
  if (!Array.isArray(cambios) || cambios.length === 0 || cambios.length > 60) return { error: "No hay cambios." };

  const admin = crearClienteAdmin();
  const { data: cursos } = await admin.from("cursos").select("id, nombre, activo").eq("docente_id", docenteId);
  const ids = (cursos ?? []).map((c) => c.id);
  if (ids.length === 0) return { error: "Este docente no tiene cursos." };
  const { data: horarios } = await admin.from("curso_horarios").select("id, curso_id, dia_semana, hora_inicio, hora_fin").in("curso_id", ids);

  const finales = new Map((horarios ?? []).map((h) => [h.id, { ...h, inicio: h.hora_inicio.slice(0, 5), fin: h.hora_fin.slice(0, 5) }]));
  for (const c of cambios) {
    const h = finales.get(c.id);
    if (!h) return { error: "Una de esas clases ya no es de este docente. Recarga la página." };
    if (!REGEX_HORA.test(c.inicio) || !REGEX_HORA.test(c.fin)) return { error: "Revisa las horas." };
    if (c.fin <= c.inicio) return { error: "La salida debe ser después de la entrada." };
    finales.set(c.id, { ...h, inicio: c.inicio, fin: c.fin });
  }

  // El docente no puede estar en dos clases a la vez
  const activos = new Map((cursos ?? []).filter((c) => c.activo).map((c) => [c.id, c.nombre]));
  const lista = [...finales.values()].filter((h) => activos.has(h.curso_id));
  const cambiados = new Set(cambios.map((c) => c.id));
  for (const a of lista) {
    const choque = lista.find((b) => b.id !== a.id && b.dia_semana === a.dia_semana && a.inicio < b.fin && b.inicio < a.fin);
    if (choque && cambiados.has(a.id)) {
      return { error: `Se cruzan «${activos.get(a.curso_id)}» y «${activos.get(choque.curso_id)}» el mismo día. Ajusta las horas.` };
    }
  }

  for (const c of cambios) {
    const { error } = await admin.from("curso_horarios").update({ hora_inicio: c.inicio, hora_fin: c.fin }).eq("id", c.id);
    if (error) return { error: "No se pudo guardar. Inténtalo otra vez." };
  }

  revalidatePath("/secretaria", "layout");
  revalidatePath("/docente", "layout");
  revalidatePath("/admin-contenido", "layout");
  refrescarPublico();
  return {};
}
