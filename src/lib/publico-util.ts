import type { CursoConHorario } from "@/lib/cursos-publico";
import { enlaceWhatsApp } from "@/lib/whatsapp";

const GRADIENTES = [
  "from-sky-400 via-azul-brillante to-indigo-600",
  "from-emerald-300 via-teal-500 to-cyan-600",
  "from-amber-300 via-orange-400 to-rose-500",
  "from-fuchsia-400 via-purple-500 to-indigo-600",
  "from-rose-300 via-pink-500 to-fuchsia-600",
  "from-lime-300 via-emerald-400 to-teal-600",
];

/** Color estable por curso, para las portadas sin imagen. */
export function gradienteDe(nombre: string): string {
  let h = 0;
  for (const c of nombre) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return GRADIENTES[h % GRADIENTES.length];
}

export function etiquetaEdad(min: number | null, max: number | null): string | null {
  if (min !== null && max !== null) return max >= 60 ? `Desde ${min} años` : `${min} a ${max} años`;
  if (min !== null) return `Desde ${min} años`;
  if (max !== null) return `Hasta ${max} años`;
  return null;
}

export function aceptaEdad(c: Pick<CursoConHorario, "edad_minima" | "edad_maxima">, edad: number): boolean {
  if (c.edad_minima !== null && edad < c.edad_minima) return false;
  if (c.edad_maxima !== null && edad > c.edad_maxima) return false;
  return true;
}

export interface EstadoCupos {
  texto: string;
  estilo: string;
  /** 0–100 de ocupación, o null si no hay cupo definido. */
  porcentaje: number | null;
  lleno: boolean;
}

export function estadoCupos(c: Pick<CursoConHorario, "cupo_total" | "ocupados" | "cuposDisponibles">): EstadoCupos {
  if (c.cupo_total === null || c.cuposDisponibles === null) {
    return { texto: "Consulta los cupos", estilo: "bg-sky-100 text-sky-700", porcentaje: null, lleno: false };
  }
  const porcentaje = c.cupo_total > 0 ? Math.min(100, Math.round((c.ocupados / c.cupo_total) * 100)) : 100;
  if (c.cuposDisponibles === 0) {
    return { texto: "Cupos llenos", estilo: "bg-red-100 text-red-700", porcentaje, lleno: true };
  }
  if (c.cuposDisponibles <= 3) {
    return {
      texto: `¡Últimos ${c.cuposDisponibles} cupos!`,
      estilo: "bg-orange-100 text-orange-700",
      porcentaje,
      lleno: false,
    };
  }
  return {
    texto: `${c.cuposDisponibles} cupos disponibles`,
    estilo: "bg-emerald-100 text-emerald-700",
    porcentaje,
    lleno: false,
  };
}

export function lineas(texto: string | null): string[] {
  return (texto ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

export function whatsappInstituto(numero: string, mensaje: string): string | null {
  return numero ? enlaceWhatsApp(numero, mensaje) : null;
}
