import { crearClienteAdmin } from "@/lib/supabase/admin";
import { hoyBolivia } from "@/lib/bolivia";
import { combinarCobros, cuentasDelEstudiante, type InscripcionFila, type PagoFila } from "@/lib/cobro-cursos";
import { todasLasFilas } from "@/lib/paginar";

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

  const [{ data: estudiantes }, { data: pagos }, { data: inscripciones }] = await Promise.all([
    admin.from("estudiantes").select("*").in("id", ids),
    todasLasFilas((i, f) => admin.from("pagos").select("estudiante_id, inscripcion_id, monto").in("estudiante_id", ids).order("id").range(i, f)),
    todasLasFilas((i, f) => admin.from("inscripciones").select("*").in("estudiante_id", ids).order("id").range(i, f)),
  ]);
  const insc = inscripciones as unknown as InscripcionFila[];
  const pagosFila = pagos as unknown as PagoFila[];

  for (const e of estudiantes ?? []) {
    const cobro = combinarCobros(e, cuentasDelEstudiante(e, insc, pagosFila, hoy), insc.some((i) => i.estudiante_id === e.id));
    if (cobro.accesoBloqueado && cobro.vencimiento) {
      resultado.set(e.id, { vencimiento: cobro.vencimiento, dias: Math.abs(cobro.diasParaVencer ?? 0) });
    }
  }
  return resultado;
}
