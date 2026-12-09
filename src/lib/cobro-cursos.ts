import { calcularCobro, type CobroEstudiante, type EstadoCobro } from "@/lib/mora";
import { sumarMeses } from "@/lib/bolivia";
import type { Estudiante } from "@/types/database";

/**
 * Cada curso del estudiante es una cuenta aparte: su precio, sus fechas, sus pagos y su deuda.
 * Un estudiante puede estar al día en un curso y deber en otro.
 */
export interface InscripcionFila {
  id: string;
  estudiante_id: string;
  curso_id: string;
  mensualidad: number;
  fecha_inicio: string;
  fecha_final: string | null;
  estado: "activa" | "terminada" | "retirada";
  fecha_baja: string | null;
}

export interface PagoFila {
  estudiante_id: string;
  inscripcion_id: string | null;
  monto: number;
}

export interface CuentaCurso {
  inscripcion: InscripcionFila;
  /** Lo pagado a este curso. */
  pagado: number;
  cobro: CobroEstudiante;
  activa: boolean;
}

const ORDEN: Record<EstadoCobro, number> = { vencido: 0, vence_hoy: 1, por_vencer: 2, al_dia: 3, inactivo: 4 };

/** Estudiantes anteriores a las cuentas por curso: se tratan como una sola cuenta con su curso principal. */
function cuentaHeredada(est: Estudiante): InscripcionFila | null {
  if (!est.curso_id) return null;
  return {
    id: `heredada-${est.id}`,
    estudiante_id: est.id,
    curso_id: est.curso_id,
    mensualidad: Number(est.mensualidad) || 0,
    fecha_inicio: est.fecha_inicio ?? est.fecha_inscripcion,
    fecha_final: est.fecha_final,
    estado: est.abandono || est.estado_pago === "desactivado" ? "retirada" : "activa",
    fecha_baja: null,
  };
}

/** Las cuentas de un estudiante. Las que ya no cursa solo aparecen si todavía deben algo. */
export function cuentasDelEstudiante(est: Estudiante, inscripciones: InscripcionFila[], pagos: PagoFila[], hoy: string): CuentaCurso[] {
  let lista = inscripciones.filter((i) => i.estudiante_id === est.id);
  if (lista.length === 0) {
    const heredada = cuentaHeredada(est);
    if (heredada) lista = [heredada];
  }
  const propios = pagos.filter((p) => p.estudiante_id === est.id);
  const sinCuenta = propios.filter((p) => !p.inscripcion_id).reduce((s, p) => s + Number(p.monto), 0);

  return lista
    .map((i, k) => {
      const activa = i.estado === "activa";
      // Pagos antiguos sin curso asignado: se cuentan al primer curso
      const pagado = propios.filter((p) => p.inscripcion_id === i.id).reduce((s, p) => s + Number(p.monto), 0) + (k === 0 ? sinCuenta : 0);
      const cobro = calcularCobro(
        { fecha_inicio: i.fecha_inicio, fecha_inscripcion: i.fecha_inicio, fecha_final: i.fecha_final, mensualidad: Number(i.mensualidad), estado_pago: "activo", abandono: false },
        pagado,
        hoy
      );
      return { inscripcion: i, pagado, cobro, activa };
    })
    .filter((c) => c.activa || c.cobro.montoAdeudado > 0);
}

/** Cómo está el estudiante en conjunto: manda lo más urgente de todas sus cuentas. */
export function combinarCobros(est: Estudiante, cuentas: CuentaCurso[], hayInscripciones: boolean): CobroEstudiante {
  if (est.abandono || est.estado_pago === "desactivado") {
    return { estado: "inactivo", vencimiento: null, diasParaVencer: null, cuotasPendientes: 0, montoAdeudado: 0, accesoBloqueado: false };
  }
  if (cuentas.length === 0) {
    // Registrado sin curso todavía, o ya terminó todo lo que cursaba
    return { estado: hayInscripciones ? "inactivo" : "al_dia", vencimiento: null, diasParaVencer: null, cuotasPendientes: 0, montoAdeudado: 0, accesoBloqueado: false };
  }
  const peor = [...cuentas].sort((a, b) => ORDEN[a.cobro.estado] - ORDEN[b.cobro.estado] || (a.cobro.diasParaVencer ?? 9999) - (b.cobro.diasParaVencer ?? 9999))[0].cobro;
  const vencimientos = cuentas.map((c) => c.cobro.vencimiento).filter((v): v is string => !!v).sort();
  return {
    estado: peor.estado,
    vencimiento: vencimientos[0] ?? null,
    diasParaVencer: peor.diasParaVencer,
    cuotasPendientes: cuentas.reduce((s, c) => s + c.cobro.cuotasPendientes, 0),
    montoAdeudado: cuentas.reduce((s, c) => s + c.cobro.montoAdeudado, 0),
    accesoBloqueado: cuentas.some((c) => c.cobro.accesoBloqueado),
  };
}

/** Un día antes de una fecha (AAAA-MM-DD). */
export function diaAnterior(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d - 1)).toISOString().slice(0, 10);
}

/** Fecha final que deja la cuenta sin deuda nueva: justo antes de la próxima mensualidad sin pagar. */
export function fechaFinalSinDeuda(i: Pick<InscripcionFila, "fecha_inicio" | "mensualidad">, pagado: number): string {
  const cuotas = i.mensualidad > 0 ? Math.floor((pagado + 0.005) / Number(i.mensualidad)) : 0;
  return diaAnterior(sumarMeses(i.fecha_inicio, cuotas));
}
