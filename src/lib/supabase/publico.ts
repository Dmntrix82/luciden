import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/**
 * Cliente anónimo SIN cookies: solo para leer datos públicos. Como no depende de la
 * sesión del visitante, las páginas que lo usan se pueden guardar en caché y servir
 * desde la red de Vercel sin consultar la base de datos en cada visita.
 */
export function crearClientePublico() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}
