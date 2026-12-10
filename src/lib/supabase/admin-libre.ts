import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente de servicio SIN tipos, para las tablas nuevas (tarifas, notas…) que aún no están en `Database`.
 * Se salta RLS: quien lo use debe comprobar el rol y la propiedad de los datos antes de leer o escribir.
 */
export function crearClienteAdminLibre() {
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!clave) throw new Error("Falta la variable de entorno SUPABASE_SERVICE_ROLE_KEY.");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, clave, { auth: { autoRefreshToken: false, persistSession: false } });
}
