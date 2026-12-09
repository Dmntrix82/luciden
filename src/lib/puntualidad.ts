/** Textos de puntualidad. Los minutos se acumulan y a partir de 60 se muestran como horas. */
export function tiempo(minutos: number): string {
  const m = Math.max(0, Math.round(minutos));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 === 0 ? `${h} h` : `${h} h ${m % 60} min`;
}

export const ESTADO_LLEGADA = {
  temprano: { texto: "Temprano", clase: "bg-sky-100 text-sky-800" },
  a_tiempo: { texto: "A tiempo", clase: "bg-emerald-100 text-emerald-700" },
  tarde: { texto: "Tarde", clase: "bg-rose-100 text-rose-700" },
} as const;
