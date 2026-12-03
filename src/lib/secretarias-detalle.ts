import "server-only";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";

export interface CuentaSecretaria {
  id: string;
  nombre: string;
  usuario: string;
  correo: string;
  activo: boolean;
  ultimoIngreso: string | null;
}

/** Datos de las cuentas de secretaria. Usa la clave de servicio, así que comprueba antes quién pregunta. */
export async function cuentasDeSecretarias(soloId?: string): Promise<CuentaSecretaria[]> {
  const quien = await obtenerUsuarioActual();
  if (!quien?.perfil?.activo || !["admin_contenido", "admin_db"].includes(quien.perfil.rol)) return [];

  const admin = crearClienteAdmin();
  let consulta = admin.from("perfiles").select("id, nombre_completo, nombre_usuario, activo").eq("rol", "secretaria");
  if (soloId) consulta = consulta.eq("id", soloId);
  const { data } = await consulta.order("nombre_completo");

  return Promise.all(
    (data ?? []).map(async (p) => {
      const { data: auth } = await admin.auth.admin.getUserById(p.id);
      return {
        id: p.id,
        nombre: p.nombre_completo ?? "Sin nombre",
        usuario: p.nombre_usuario ?? "—",
        correo: auth?.user?.email ?? "—",
        activo: p.activo,
        ultimoIngreso: auth?.user?.last_sign_in_at ?? null,
      };
    })
  );
}
