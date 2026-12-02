import type { HorarioAula, HorarioBloque, HorarioCurso } from "@/types/database";

/* ---------- Geometría del horario ---------- */

export const DIAS_HORARIO = [
  { valor: 1, corto: "Lun", largo: "Lunes" },
  { valor: 2, corto: "Mar", largo: "Martes" },
  { valor: 3, corto: "Mié", largo: "Miércoles" },
  { valor: 4, corto: "Jue", largo: "Jueves" },
  { valor: 5, corto: "Vie", largo: "Viernes" },
  { valor: 6, corto: "Sáb", largo: "Sábado" },
];

/** Hora (en minutos desde las 00:00) en que empieza y termina la grilla. */
export const GRILLA_INICIO = 7 * 60;
export const GRILLA_FIN = 22 * 60;
/** Alto en píxeles de cada minuto: 1 hora = 66 px. Una ficha de 2 horas mide el doble que una de 1. */
export const PX_POR_MIN = 1.1;
/** Las fichas se acomodan de 15 en 15 minutos (08:00, 08:15, 08:30…). */
export const PASO_MIN = 15;

export const AULAS_POR_DEFECTO = ["Aula 1", "Laboratorio", "Aula 2"];

/* ---------- Colores: cada curso tiene el suyo y no se repite ---------- */

export const PALETA: { hex: string; nombre: string }[] = [
  { hex: "#38bdf8", nombre: "Cielo" },
  { hex: "#22c55e", nombre: "Verde" },
  { hex: "#facc15", nombre: "Amarillo" },
  { hex: "#f472b6", nombre: "Rosa" },
  { hex: "#a78bfa", nombre: "Violeta" },
  { hex: "#fb923c", nombre: "Naranja" },
  { hex: "#2dd4bf", nombre: "Turquesa" },
  { hex: "#f87171", nombre: "Coral" },
  { hex: "#818cf8", nombre: "Índigo" },
  { hex: "#a3e635", nombre: "Lima" },
  { hex: "#e879f9", nombre: "Fucsia" },
  { hex: "#60a5fa", nombre: "Azul" },
  { hex: "#fbbf24", nombre: "Ámbar" },
  { hex: "#34d399", nombre: "Esmeralda" },
  { hex: "#fb7185", nombre: "Frambuesa" },
  { hex: "#c084fc", nombre: "Lila" },
  { hex: "#4ade80", nombre: "Menta" },
  { hex: "#f59e0b", nombre: "Mostaza" },
  { hex: "#06b6d4", nombre: "Cian" },
  { hex: "#94a3b8", nombre: "Gris azulado" },
  { hex: "#d97706", nombre: "Cobre" },
  { hex: "#84cc16", nombre: "Oliva" },
  { hex: "#ec4899", nombre: "Magenta" },
  { hex: "#14b8a6", nombre: "Verde azulado" },
];

/** Primer color de la paleta que ningún curso de la planificación está usando. */
export function colorLibre(usados: string[]): string | null {
  const en = new Set(usados.map((c) => c.toLowerCase()));
  return PALETA.find((p) => !en.has(p.hex.toLowerCase()))?.hex ?? null;
}

/** Fondo suave y borde fuerte a partir del color del curso (se ven igual en pantalla y en el PDF). */
export const fondoFicha = (hex: string) => `color-mix(in srgb, ${hex} 30%, white)`;
export const bordeFicha = (hex: string) => `color-mix(in srgb, ${hex} 85%, black)`;

/* ---------- Tiempo ---------- */

export function formatoHora(min: number): string {
  const m = Math.max(0, Math.min(1439, Math.round(min)));
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function parseHora(texto: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(texto.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mm = Number(m[2]);
  if (h > 23 || mm > 59) return null;
  return h * 60 + mm;
}

export function textoDuracion(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} ${h === 1 ? "hora" : "horas"}` : `${h} h ${m} min`;
}

export const ajustarAlPaso = (min: number) => Math.round(min / PASO_MIN) * PASO_MIN;

/* ---------- Choques ---------- */

/** Duración real de una clase colocada: la suya propia si la cambiaron, o la del curso. */
export const duracionDe = (b: HorarioBloque, curso: HorarioCurso | undefined) => b.duracion_min ?? curso?.duracion_min ?? 0;

export interface Ubicacion {
  aula_id: string;
  dia: number;
  inicio_min: number;
}

/**
 * ¿Una ficha de `duracion` minutos colocada en `donde` se pisa con otra del mismo aula y día?
 * Devuelve el bloque con el que choca (o null). `ignorar` sirve al mover un bloque ya colocado.
 */
export function bloqueQueChoca(
  bloques: HorarioBloque[],
  cursos: Map<string, HorarioCurso>,
  donde: Ubicacion,
  duracion: number,
  ignorar?: string
): HorarioBloque | null {
  const fin = donde.inicio_min + duracion;
  for (const b of bloques) {
    if (b.id === ignorar || b.aula_id !== donde.aula_id || b.dia !== donde.dia) continue;
    const d = duracionDe(b, cursos.get(b.curso_id));
    if (donde.inicio_min < b.inicio_min + d && b.inicio_min < fin) return b;
  }
  return null;
}

export interface AvisoDocente {
  docente: string;
  dia: number;
  texto: string;
  /** Los dos bloques que se pisan. */
  ids: [string, string];
}

/** Docentes que tienen dos clases a la misma hora en aulas distintas. */
export function choquesDeDocentes(
  bloques: HorarioBloque[],
  cursos: Map<string, HorarioCurso>,
  aulas: HorarioAula[],
  nombreDocente: (id: string) => string
): AvisoDocente[] {
  const avisos: AvisoDocente[] = [];
  const conDocente = bloques.filter((b) => cursos.get(b.curso_id)?.docente_id);
  for (let i = 0; i < conDocente.length; i++) {
    for (let j = i + 1; j < conDocente.length; j++) {
      const a = conDocente[i];
      const b = conDocente[j];
      const ca = cursos.get(a.curso_id)!;
      const cb = cursos.get(b.curso_id)!;
      if (ca.docente_id !== cb.docente_id || a.dia !== b.dia || a.aula_id === b.aula_id) continue;
      if (a.inicio_min < b.inicio_min + duracionDe(b, cb) && b.inicio_min < a.inicio_min + duracionDe(a, ca)) {
        const aula = (id: string) => aulas.find((x) => x.id === id)?.nombre ?? "?";
        avisos.push({
          docente: nombreDocente(ca.docente_id!),
          dia: a.dia,
          ids: [a.id, b.id],
          texto: `${DIAS_HORARIO.find((d) => d.valor === a.dia)?.corto} ${formatoHora(Math.max(a.inicio_min, b.inicio_min))}: ${ca.nombre} (${aula(a.aula_id)}) y ${cb.nombre} (${aula(b.aula_id)})`,
        });
      }
    }
  }
  return avisos;
}

export const ETIQUETA_ESTADO: Record<string, { texto: string; clase: string }> = {
  borrador: { texto: "Borrador", clase: "bg-gray-100 text-gray-600" },
  planificacion: { texto: "En planificación", clase: "bg-amber-100 text-amber-800" },
  vigente: { texto: "Vigente", clase: "bg-emerald-100 text-emerald-700" },
  archivado: { texto: "Archivado", clase: "bg-slate-200 text-slate-600" },
};
