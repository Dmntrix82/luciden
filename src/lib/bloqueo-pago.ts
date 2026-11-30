import { crearClienteAdmin } from "@/lib/supabase/admin";
import { hoyBolivia } from "@/lib/bolivia";
import { calcularCobro } from "@/lib/mora";

export interface Bloqueo {
  /** Fecha desde la que debía haber pagado (la mensualidad vencida más antigua). */
  vencimiento: string;
  /** Días que lleva vencido. */
  dias: number;
}

/**
 * Estudiantes que DEBEN PAGAR (mensualidad vencida): no pueden pasar clases hasta regularizar.
 * Se calcula en el servidor con los pagos reales. Se usa la clave de servicio porque el docente
 * no puede ver los pagos; aquí solo se devuelve "debe / no debe", nunca montos.
 * Quien llama debe haber comprobado antes que el usuario tiene acceso a esos estudiantes.
 */
export async function estudiantesBloqueados(ids: string[]): Promise<Map<string, Bloqueo>> {
  const resultado = new Map<string, Bloqueo>();
  if (ids.length === 0) return resultado;

  const admin = crearClienteAdmin();
  const hoy = hoyBolivia();

  const [{ data: estudiantes }, { data: pagos }] = await Promise.all([
    admin
      .from("estudiantes")
      .select("id, fecha_inicio, fecha_inscripcion, fecha_final, mensualidad, estado_pago, abandono")
      .in("id", ids),
    admin.from("pagos").select("estudiante_id, monto").in("estudiante_id", ids).limit(50000),
  ]);

  const pagado = new Map<string, number>();
  for (const p of pagos ?? []) pagado.set(p.estudiante_id, (pagado.get(p.estudiante_id) ?? 0) + Number(p.monto));

  for (const e of estudiantes ?? []) {
    const cobro = calcularCobro(e, pagado.get(e.id) ?? 0, hoy);
    if (cobro.accesoBloqueado && cobro.vencimiento) {
      resultado.set(e.id, { vencimiento: cobro.vencimiento, dias: Math.abs(cobro.diasParaVencer ?? 0) });
    }
  }
  return resultado;
}
