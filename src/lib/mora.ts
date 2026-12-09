import { diferenciaDias, sumarMeses } from "@/lib/bolivia";

/** Días antes del vencimiento en que se avisa. */
export const DIAS_AVISO = 3;

export type EstadoCobro = "vencido" | "vence_hoy" | "por_vencer" | "al_dia" | "inactivo";

export interface CobroEstudiante {
  estado: EstadoCobro;
  /** Próxima mensualidad sin pagar (YYYY-MM-DD) o null si no quedan cuotas. */
  vencimiento: string | null;
  /** Negativo = ya venció hace N días. */
  diasParaVencer: number | null;
  cuotasPendientes: number;
  montoAdeudado: number;
  /** true cuando venció y sigue sin pagar: no debe ingresar. */
  accesoBloqueado: boolean;
}

interface DatosCobro {
  fecha_inicio: string | null;
  fecha_inscripcion: string;
  fecha_final: string | null;
  mensualidad: number;
  estado_pago: string;
  abandono: boolean;
  ajuste_pagos?: number | null;
}

/**
 * Regla: la mensualidad vence el mismo día de cada mes en que empezó el estudiante.
 * Cada pago registrado cubre mensualidad/monto cuotas, empezando por la más antigua.
 */
export function calcularCobro(est: DatosCobro, totalPagado: number, hoy: string): CobroEstudiante {
  if (est.abandono || est.estado_pago === "desactivado") {
    return {
      estado: "inactivo",
      vencimiento: null,
      diasParaVencer: null,
      cuotasPendientes: 0,
      montoAdeudado: 0,
      accesoBloqueado: false,
    };
  }

  const inicio = est.fecha_inicio ?? est.fecha_inscripcion;
  const mensualidad = Number(est.mensualidad) || 0;
  // Sin mensualidad (recién registrado sin curso, o beca) no hay nada que cobrar
  if (mensualidad <= 0) {
    return { estado: "al_dia", vencimiento: null, diasParaVencer: null, cuotasPendientes: 0, montoAdeudado: 0, accesoBloqueado: false };
  }
  totalPagado += Number(est.ajuste_pagos ?? 0);
  const cuotasPagadas = mensualidad > 0 ? Math.floor((totalPagado + 0.005) / mensualidad) : 0;

  const dentroDeCurso = (venc: string) => !est.fecha_final || venc <= est.fecha_final;

  const siguiente = sumarMeses(inicio, cuotasPagadas);
  if (!dentroDeCurso(siguiente)) {
    return {
      estado: "al_dia",
      vencimiento: null,
      diasParaVencer: null,
      cuotasPendientes: 0,
      montoAdeudado: 0,
      accesoBloqueado: false,
    };
  }

  let pendientes = 0;
  for (let k = cuotasPagadas; k < cuotasPagadas + 120; k++) {
    const venc = sumarMeses(inicio, k);
    if (venc >= hoy || !dentroDeCurso(venc)) break;
    pendientes++;
  }

  const sobrante = totalPagado - cuotasPagadas * mensualidad;
  const montoAdeudado = Math.max(0, pendientes * mensualidad - Math.max(0, sobrante));
  const dias = diferenciaDias(hoy, siguiente);

  let estado: EstadoCobro = "al_dia";
  if (dias < 0) estado = "vencido";
  else if (dias === 0) estado = "vence_hoy";
  else if (dias <= DIAS_AVISO) estado = "por_vencer";

  return {
    estado,
    vencimiento: siguiente,
    diasParaVencer: dias,
    cuotasPendientes: pendientes,
    montoAdeudado,
    accesoBloqueado: estado === "vencido",
  };
}

export const ETIQUETA_COBRO: Record<EstadoCobro, string> = {
  vencido: "Vencido · sin acceso",
  vence_hoy: "Vence hoy",
  por_vencer: "Por vencer",
  al_dia: "Al día",
  inactivo: "Inactivo",
};

export const ESTILO_COBRO: Record<EstadoCobro, string> = {
  vencido: "bg-red-100 text-red-700 ring-red-200",
  vence_hoy: "bg-orange-100 text-orange-700 ring-orange-200",
  por_vencer: "bg-amber-100 text-amber-800 ring-amber-200",
  al_dia: "bg-emerald-100 text-emerald-700 ring-emerald-200",
  inactivo: "bg-gray-100 text-gray-500 ring-gray-200",
};

/**
 * Al cambiar la mensualidad (p. ej. por un curso más), los meses ya transcurridos y pagados deben
 * seguir pagados. Devuelve la nueva corrección; lo adelantado se aplica al precio nuevo.
 */
export function ajusteAlCambiarMensualidad(est: DatosCobro, totalPagado: number, nueva: number, hoy: string): number {
  const anterior = Number(est.mensualidad) || 0;
  const ajuste = Number(est.ajuste_pagos ?? 0);
  if (anterior <= 0 || nueva === anterior) return ajuste;
  const inicio = est.fecha_inicio ?? est.fecha_inscripcion;
  const pagadas = Math.floor((totalPagado + ajuste + 0.005) / anterior);
  let transcurridas = 0;
  while (transcurridas < pagadas) {
    const vence = sumarMeses(inicio, transcurridas);
    if (vence > hoy || (est.fecha_final && vence > est.fecha_final)) break;
    transcurridas++;
  }
  return Math.round((ajuste + transcurridas * (nueva - anterior)) * 100) / 100;
}
