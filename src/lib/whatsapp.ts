import type { CobroEstudiante } from "@/lib/mora";
import { fechaCorta } from "@/lib/bolivia";

export const ETIQUETAS_CONTACTO = ["Madre", "Padre", "Encargado/a", "Estudiante", "Otro"] as const;

/** Devuelve el número con código de país de Bolivia (591...), o null si no parece válido. */
export function normalizarCelularBO(crudo: string): string | null {
  let d = crudo.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("591") && d.length >= 11) return d;
  d = d.replace(/^0+/, "");
  if (d.length === 8) return `591${d}`;
  if (d.length > 8 && d.length <= 15) return d; // número de otro país ya con código
  return null;
}

export function enlaceWhatsApp(numero: string, mensaje: string): string | null {
  const n = normalizarCelularBO(numero);
  if (!n) return null;
  return `https://wa.me/${n}?text=${encodeURIComponent(mensaje)}`;
}

export function mensajeCobro(datos: {
  estudiante: string;
  curso: string | null;
  mensualidad: number;
  cobro: CobroEstudiante;
}): string {
  const { estudiante, curso, mensualidad, cobro } = datos;
  const cursoTxt = curso ? ` del curso *${curso}*` : "";
  const monto = `Bs. ${(cobro.montoAdeudado > 0 ? cobro.montoAdeudado : mensualidad).toFixed(2)}`;
  const firma = "\n\nGracias por su atención.\n*Instituto LUCIDEN* — Educación con Excelencia\nContamos con Res. Min. 0234/26";
  const fecha = cobro.vencimiento ? fechaCorta(cobro.vencimiento) : "";

  switch (cobro.estado) {
    case "vencido":
      return (
        `Estimado padre de familia / tutor de *${estudiante}*:\n\n` +
        `La mensualidad${cursoTxt} (${monto}) venció el ${fecha} y aún no registramos el pago. ` +
        `Le pedimos regularizarla a la brevedad: *mientras no se pague, el estudiante no podrá ingresar al establecimiento.*` +
        firma
      );
    case "vence_hoy":
      return (
        `Estimado padre de familia / tutor de *${estudiante}*:\n\n` +
        `Le recordamos que *hoy vence* la mensualidad${cursoTxt} (${monto}). ` +
        `Si no se realiza el pago, a partir de mañana no se permitirá el ingreso del estudiante.` +
        firma
      );
    case "por_vencer":
      return (
        `Estimado padre de familia / tutor de *${estudiante}*:\n\n` +
        `Le recordamos que la mensualidad${cursoTxt} (${monto}) vence el *${fecha}*. ` +
        `Realice el pago a tiempo para evitar que se restrinja el ingreso del estudiante.` +
        firma
      );
    default:
      return (
        `Estimado padre de familia / tutor de *${estudiante}*:\n\n` +
        `Le saludamos del Instituto LUCIDEN respecto a ${estudiante}${cursoTxt}.` +
        firma
      );
  }
}
