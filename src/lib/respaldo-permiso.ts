import "server-only";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";

/** El respaldo contiene datos personales: solo secretaría, dirección o administrador, con la cuenta activa. */
export async function quienRespalda(): Promise<{ rol: "secretaria" | "admin_contenido" | "admin_db"; nombre: string } | null> {
  const u = await obtenerUsuarioActual();
  const rol = u?.perfil?.rol;
  if (!u?.perfil?.activo || (rol !== "secretaria" && rol !== "admin_contenido" && rol !== "admin_db")) return null;
  return { rol, nombre: u.perfil.nombre_completo ?? "" };
}
