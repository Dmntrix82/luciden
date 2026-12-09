import "server-only";
import { crearClienteAdmin } from "@/lib/supabase/admin";

/** Tolerancia vigente (0 si aún no se configuró). */
export async function toleranciaActual(): Promise<number> {
  const { data } = await crearClienteAdmin().from("config_sistema").select("valor").eq("clave", "tolerancia_asistencia").maybeSingle();
  return Number((data?.valor as { minutos?: number } | undefined)?.minutos ?? 0);
}
