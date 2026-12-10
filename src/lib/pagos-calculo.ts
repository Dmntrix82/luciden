/**
 * Cálculo de pagos a docentes. Sin acceso a base de datos: lo usan la pantalla, el Excel y el PDF
 * para que los totales sean idénticos en los tres.
 *
 * Reglas:
 *  - Horas trabajadas = salida − ingreso (minutos completos). Nunca se pierde un minuto: se suman minutos y
 *    cada 60 se muestran como una hora.
 *  - Pago = minutos × tarifa / 60, redondeado a centavos. Llegar antes o salir después NO paga extra.
 *  - Un registro sin salida (o con salida anterior al ingreso) queda INCOMPLETO y no paga nada.
 *  - Si dos registros del mismo día se cruzan, el tramo repetido se cuenta una sola vez.
 */

export interface MarcaCruda {
  id: string;
  docenteId: string;
  fecha: string; // YYYY-MM-DD
  ingreso: string; // HH:MM[:SS]
  salida: string | null;
  tardanza: number; // minutos
  anticipacion: number; // minutos
  origen: string | null;
}

export interface RegistroCalculado extends MarcaCruda {
  /** Minutos que se pagan de este registro (0 si está incompleto). */
  minutos: number;
  incompleto: boolean;
  /** Parte del registro que ya estaba contada en otro del mismo día. */
  minutosRepetidos: number;
}

export const aMinutos = (hora: string): number => {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
};

/** Minutos completos entre dos horas (descarta los segundos sueltos, igual que la puntualidad). */
export function minutosEntre(ingreso: string, salida: string): number {
  const seg = (t: string) => {
    const [h, m, s] = t.split(":").map(Number);
    return h * 3600 + m * 60 + (s || 0);
  };
  return Math.floor((seg(salida) - seg(ingreso)) / 60);
}

export function calcularRegistros(marcas: MarcaCruda[]): RegistroCalculado[] {
  const ordenadas = [...marcas].sort((a, b) => a.docenteId.localeCompare(b.docenteId) || a.fecha.localeCompare(b.fecha) || a.ingreso.localeCompare(b.ingreso));
  const finPrevio = new Map<string, number>(); // docente|fecha → minuto hasta el que ya se contó
  return ordenadas.map((m) => {
    const base: RegistroCalculado = { ...m, minutos: 0, incompleto: true, minutosRepetidos: 0 };
    if (!m.salida) return base;
    const bruto = minutosEntre(m.ingreso, m.salida);
    if (bruto <= 0) return base;
    const clave = `${m.docenteId}|${m.fecha}`;
    const ini = aMinutos(m.ingreso);
    const fin = ini + bruto;
    const previo = finPrevio.get(clave) ?? -1;
    const desde = Math.max(ini, previo);
    const pagados = Math.max(0, fin - desde);
    finPrevio.set(clave, Math.max(previo, fin));
    return { ...base, incompleto: false, minutos: pagados, minutosRepetidos: bruto - pagados };
  });
}

/** Pago en bolivianos con centavos exactos: minutos × tarifa / 60. */
export function pagoDe(minutos: number, tarifa: number | null): number {
  if (tarifa === null) return 0;
  return Math.round(((minutos * tarifa) / 60) * 100) / 100;
}

/** "100 h 30 min" — cada 60 minutos pasan a ser una hora. */
export function horasMinutos(minutos: number): string {
  const m = Math.max(0, Math.round(minutos));
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
}

export const dinero = (n: number): string => `Bs. ${n.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Tarifa vigente en un mes: la última registrada con periodo ≤ ese mes. */
export function tarifaDelMes(filas: { periodo: string; tarifa_hora: number | string }[], mes: string): number | null {
  const tope = `${mes}-01`;
  let mejor: { periodo: string; tarifa: number } | null = null;
  for (const f of filas) {
    if (f.periodo <= tope && (!mejor || f.periodo > mejor.periodo)) mejor = { periodo: f.periodo, tarifa: Number(f.tarifa_hora) };
  }
  return mejor ? mejor.tarifa : null;
}

export interface ResumenDocenteMes {
  id: string;
  nombre: string;
  cursos: string;
  tarifa: number | null;
  minutos: number;
  tardanza: number;
  anticipacion: number;
  registros: number;
  incompletos: number;
  total: number;
}

export function resumirDocente(
  d: { id: string; nombre: string; cursos: string; tarifa: number | null },
  registros: RegistroCalculado[]
): ResumenDocenteMes {
  const mios = registros.filter((r) => r.docenteId === d.id);
  const minutos = mios.reduce((s, r) => s + r.minutos, 0);
  return {
    ...d,
    minutos,
    tardanza: mios.reduce((s, r) => s + r.tardanza, 0),
    anticipacion: mios.reduce((s, r) => s + r.anticipacion, 0),
    registros: mios.length,
    incompletos: mios.filter((r) => r.incompleto).length,
    total: pagoDe(minutos, d.tarifa),
  };
}

export function totalesGenerales(filas: ResumenDocenteMes[]) {
  return {
    docentes: filas.length,
    minutos: filas.reduce((s, f) => s + f.minutos, 0),
    tardanza: filas.reduce((s, f) => s + f.tardanza, 0),
    anticipacion: filas.reduce((s, f) => s + f.anticipacion, 0),
    registros: filas.reduce((s, f) => s + f.registros, 0),
    incompletos: filas.reduce((s, f) => s + f.incompletos, 0),
    // Suma de los totales ya redondeados de cada docente: coincide con lo que se ve en la tabla
    total: Math.round(filas.reduce((s, f) => s + f.total, 0) * 100) / 100,
  };
}
