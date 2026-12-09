/** Indicadores con semáforo. «mejor» dice si conviene que el número sea alto o bajo. */
export interface Umbral {
  verde: number;
  amarillo: number;
}

export const INDICADORES = {
  aprobacion: { nombre: "Aprobación de estudiantes (%)", mejor: "mayor", verde: 80, amarillo: 60 },
  abandono: { nombre: "Abandono de estudiantes (%)", mejor: "menor", verde: 5, amarillo: 15 },
  asistenciaEstudiantes: { nombre: "Asistencia de estudiantes (%)", mejor: "mayor", verde: 85, amarillo: 70 },
  riesgo: { nombre: "Estudiantes en riesgo por faltas", mejor: "menor", verde: 2, amarillo: 6 },
  inscripciones: { nombre: "Inscripciones nuevas del mes", mejor: "mayor", verde: 10, amarillo: 4 },
  puntualidad: { nombre: "Puntualidad de docentes (%)", mejor: "mayor", verde: 90, amarillo: 75 },
  atraso: { nombre: "Atraso acumulado en el mes (minutos)", mejor: "menor", verde: 30, amarillo: 120 },
  extra: { nombre: "Tiempo extra del mes (minutos)", mejor: "menor", verde: 300, amarillo: 900 },
  sinSalida: { nombre: "Marcas sin salida", mejor: "menor", verde: 1, amarillo: 5 },
  asistenciaDocentes: { nombre: "Docentes que cumplieron sus días (%)", mejor: "mayor", verde: 95, amarillo: 85 },
  ocupacion: { nombre: "Ocupación de cupos (%)", mejor: "mayor", verde: 70, amarillo: 40 },
  cursosVacios: { nombre: "Cursos con menos de 5 inscritos", mejor: "menor", verde: 1, amarillo: 3 },
  recaudacion: { nombre: "Cobrado frente a lo esperado (%)", mejor: "mayor", verde: 85, amarillo: 60 },
  morosidad: { nombre: "Estudiantes con deuda vencida (%)", mejor: "menor", verde: 10, amarillo: 25 },
  margen: { nombre: "Ganancia después de sueldos (%)", mejor: "mayor", verde: 30, amarillo: 10 },
  variacion: { nombre: "Cambio frente al mes anterior (%)", mejor: "mayor", verde: 0, amarillo: -15 },
} as const satisfies Record<string, { nombre: string; mejor: "mayor" | "menor"; verde: number; amarillo: number }>;

export type ClaveIndicador = keyof typeof INDICADORES;
export type Color = "verde" | "amarillo" | "rojo" | "sin_datos";

export function colorDe(clave: ClaveIndicador, valor: number | null, propios: Partial<Record<string, Umbral>>): Color {
  if (valor === null || !Number.isFinite(valor)) return "sin_datos";
  const def = INDICADORES[clave];
  const u = propios[clave] ?? def;
  if (def.mejor === "mayor") return valor >= u.verde ? "verde" : valor >= u.amarillo ? "amarillo" : "rojo";
  return valor <= u.verde ? "verde" : valor <= u.amarillo ? "amarillo" : "rojo";
}
