import "server-only";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";

/**
 * Docentes con la cuenta suspendida (ya no trabajan en el instituto). Solo la secretaría y la dirección
 * pueden consultarlo: para cualquier otra persona devuelve vacío.
 */
export async function docentesSuspendidos(): Promise<Set<string>> {
  const u = await obtenerUsuarioActual();
  if (!u?.perfil?.activo || !["secretaria", "admin_contenido", "admin_db"].includes(u.perfil.rol)) return new Set();
  const admin = crearClienteAdmin();
  const { data: docentes } = await admin.from("docentes").select("id, perfil_id").not("perfil_id", "is", null);
  const ids = (docentes ?? []).map((d) => d.perfil_id).filter((x): x is string => !!x);
  if (ids.length === 0) return new Set();
  const { data: perfiles } = await admin.from("perfiles").select("id, activo").in("id", ids);
  const inactivos = new Set((perfiles ?? []).filter((p) => !p.activo).map((p) => p.id));
  return new Set((docentes ?? []).filter((d) => d.perfil_id && inactivos.has(d.perfil_id)).map((d) => d.id));
}
