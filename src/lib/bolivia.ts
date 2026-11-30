const ZONA = "America/La_Paz";

/** Fecha de hoy en La Paz, formato YYYY-MM-DD (independiente de la zona del servidor). */
export function hoyBolivia(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(ahora);
}

/** Hora actual en La Paz, formato HH:MM:SS. */
export function horaBolivia(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: ZONA,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(ahora);
}

export function fechaLarga(iso: string): string {
  return new Intl.DateTimeFormat("es-BO", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(iso + "T00:00:00Z"));
}

export function fechaCorta(iso: string): string {
  return new Intl.DateTimeFormat("es-BO", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso + "T00:00:00Z"));
}

export function diferenciaDias(desdeISO: string, hastaISO: string): number {
  const a = Date.parse(desdeISO + "T00:00:00Z");
  const b = Date.parse(hastaISO + "T00:00:00Z");
  return Math.round((b - a) / 86_400_000);
}

/** Suma meses conservando el día (si el mes no lo tiene, usa el último día). */
export function sumarMeses(iso: string, meses: number): string {
  const [a, m, d] = iso.split("-").map(Number);
  const total = a * 12 + (m - 1) + meses;
  const anio = Math.floor(total / 12);
  const mes = total % 12;
  const ultimo = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  const dia = Math.min(d, ultimo);
  return `${anio}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

export function claveMes(iso: string): string {
  return iso.slice(0, 7);
}

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

export function etiquetaMes(clave: string): string {
  const [a, m] = clave.split("-").map(Number);
  return `${MESES[m - 1]} ${String(a).slice(2)}`;
}

/** Últimos n meses (incluye el actual), de más antiguo a más reciente. */
export function ultimosMeses(hoyISO: string, n: number): string[] {
  const base = hoyISO.slice(0, 7) + "-01";
  return Array.from({ length: n }, (_, i) => claveMes(sumarMeses(base, i - (n - 1))));
}

/** Hora de una marca de asistencia: con segundos si la marcó el docente con su código. */
export function horaMarca(hora: string, origen?: string | null): string {
  return origen === "manual" ? hora.slice(0, 5) : hora.slice(0, 8);
}

/** Minutos transcurridos del día en La Paz (0 a 1439). */
export function minutosAhoraBolivia(ahora: Date = new Date()): number {
  const [h, m] = horaBolivia(ahora).split(":").map(Number);
  return h * 60 + m;
}
