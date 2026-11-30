import { crearClienteAdmin } from "@/lib/supabase/admin";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { esEditorActivo } from "@/lib/personal-estado";

/** Solo la secretaría (con contrato vigente), la dirección y el administrador pueden editar el sitio. */
export async function permisoSitio(): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const usuario = await obtenerUsuarioActual();
  const rol = usuario?.perfil?.rol;
  if (!usuario?.perfil?.activo || !rol || !["secretaria", "admin_contenido", "admin_db"].includes(rol)) {
    return { ok: false, error: "No tienes permiso para editar la página." };
  }
  if (rol === "secretaria") {
    const admin = crearClienteAdmin();
    const { data } = await admin.from("secretarias").select("fecha_final").eq("id", usuario.id).maybeSingle();
    if (!data || !esEditorActivo(data.fecha_final)) return { ok: false, error: "Tu contrato venció: no puedes editar la página." };
  }
  return { ok: true, id: usuario.id };
}
