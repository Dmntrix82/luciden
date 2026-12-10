/**
 * Cálculo de notas de un curso. Sin base de datos: lo usan la pantalla, el Excel y el PDF.
 *
 *  - Promedio = Σ (nota × porcentaje) / 100. Solo existe cuando las evaluaciones suman 100 % y el estudiante
 *    tiene nota en TODAS; si no, el estudiante queda PENDIENTE (nunca reprobado por faltar notas).
 *  - Abandono lo marca el docente a mano y no depende de las notas.
 *  - Los porcentajes (aprobados, reprobados…) se calculan sobre el total de estudiantes inscritos.
 */

export interface Evaluacion {
  id: string;
  nombre: string;
  porcentaje: number;
  orden: number;
}

export interface EstudianteNotas {
  id: string;
  apellidos: string;
  nombres: string;
  abandono: boolean;
  /** evaluacion_id → nota (0-100). Sin entrada = sin calificar. */
  notas: Record<string, number>;
}

export type EstadoEstudiante = "aprobado" | "reprobado" | "pendiente" | "abandono";

export interface FilaCalculada extends EstudianteNotas {
  promedio: number | null;
  estado: EstadoEstudiante;
  /** Cuántas evaluaciones aún no tienen nota. */
  faltan: number;
}

export const NOTA_MINIMA_POR_DEFECTO = 51;

export const redondear2 = (n: number) => Math.round(n * 100) / 100;

/** Suma de porcentajes sin errores de coma flotante (ej. 0.1 + 0.2). */
export function sumaPorcentajes(evaluaciones: { porcentaje: number }[]): number {
  return redondear2(evaluaciones.reduce((s, e) => s + e.porcentaje, 0));
}

export function calcularFila(est: EstudianteNotas, evaluaciones: Evaluacion[], minima: number): FilaCalculada {
  const faltan = evaluaciones.filter((e) => est.notas[e.id] === undefined).length;
  if (est.abandono) return { ...est, promedio: null, estado: "abandono", faltan };
  const completo = evaluaciones.length > 0 && faltan === 0 && sumaPorcentajes(evaluaciones) === 100;
  if (!completo) return { ...est, promedio: null, estado: "pendiente", faltan };
  const promedio = redondear2(evaluaciones.reduce((s, e) => s + est.notas[e.id] * e.porcentaje, 0) / 100);
  return { ...est, promedio, estado: promedio >= minima ? "aprobado" : "reprobado", faltan };
}

export interface ResumenCurso {
  total: number;
  promedio: number | null;
  aprobados: number;
  reprobados: number;
  abandonos: number;
  pendientes: number;
  pctAprobados: number;
  pctReprobados: number;
  pctAbandonos: number;
  pctPendientes: number;
}

export function resumirCurso(filas: FilaCalculada[]): ResumenCurso {
  const total = filas.length;
  const cuenta = (e: EstadoEstudiante) => filas.filter((f) => f.estado === e).length;
  const evaluables = filas.filter((f) => f.promedio !== null);
  const pct = (n: number) => (total === 0 ? 0 : Math.round((n / total) * 100));
  const aprobados = cuenta("aprobado");
  const reprobados = cuenta("reprobado");
  const abandonos = cuenta("abandono");
  const pendientes = cuenta("pendiente");
  return {
    total,
    promedio: evaluables.length === 0 ? null : redondear2(evaluables.reduce((s, f) => s + (f.promedio ?? 0), 0) / evaluables.length),
    aprobados,
    reprobados,
    abandonos,
    pendientes,
    pctAprobados: pct(aprobados),
    pctReprobados: pct(reprobados),
    pctAbandonos: pct(abandonos),
    pctPendientes: pct(pendientes),
  };
}

/** 85 → "85", 84.5 → "84.5", 84.25 → "84.25" */
export const formatoNota = (n: number): string => String(redondear2(n));
