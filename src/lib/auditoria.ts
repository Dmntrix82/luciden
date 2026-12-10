import "server-only";
import { crearClienteAdminLibre } from "@/lib/supabase/admin-libre";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";

export type CategoriaAuditoria =
  | "Inicios de sesión"
  | "Cuentas y contraseñas"
  | "Pagos a docentes"
  | "Notas"
  | "Descargas"
  | "Importaciones"
  | "Docentes"
  | "Secretarias";

export interface Actividad {
  accion: "creó" | "modificó" | "eliminó" | "inició sesión" | "falló el ingreso" | "cambió contraseña" | "restableció contraseña" | "descargó" | "importó" | "suspendió" | "reactivó" | "envió correo";
  descripcion: string;
  categoria: CategoriaAuditoria;
  tabla?: string;
  registroId?: string;
  /** Si no se indica, es quien tiene la sesión abierta. */
  actor?: { id: string | null; nombre: string; rol: string };
}

/** Anota una actividad en el historial. Nunca interrumpe lo que se estaba haciendo si falla. */
export async function registrarActividad(a: Actividad): Promise<void> {
  try {
    let actor = a.actor;
    if (!actor) {
      const u = await obtenerUsuarioActual();
      actor = u ? { id: u.id, nombre: u.perfil?.nombre_completo ?? u.perfil?.nombre_usuario ?? "Usuario", rol: u.perfil?.rol ?? "cliente" } : { id: null, nombre: "Sin sesión", rol: "visitante" };
    }
    await crearClienteAdminLibre().from("historial_cambios").insert({
      tabla_modificada: a.tabla ?? "actividad",
      registro_id: a.registroId ?? "",
      accion: a.accion,
      descripcion_legible: a.descripcion,
      usuario_id: actor.id,
      usuario_nombre: actor.nombre,
      rol_usuario: actor.rol,
      categoria: a.categoria,
    });
  } catch (e) {
    console.error("[auditoria] no se pudo anotar:", e);
  }
}
