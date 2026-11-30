import type { ButtonHTMLAttributes } from "react";

export type VarianteBoton = "primario" | "secundario" | "peligro" | "fantasma" | "acento" | "claro";

const clasesPorVariante: Record<VarianteBoton, string> = {
  primario:
    "bg-gradient-to-b from-azul-brillante to-azul-medio text-white shadow-md shadow-azul-medio/25 hover:shadow-lg hover:shadow-azul-brillante/35 hover:-translate-y-0.5 disabled:bg-none disabled:bg-gray-300 disabled:text-gray-500 disabled:shadow-none disabled:translate-y-0",
  secundario:
    "border-2 border-azul-medio text-azul-medio bg-white hover:bg-azul-medio/10 hover:-translate-y-0.5 hover:shadow-md disabled:border-gray-300 disabled:text-gray-400 disabled:translate-y-0 disabled:shadow-none",
  peligro:
    "bg-red-600 text-white shadow-md shadow-red-600/20 hover:bg-red-700 hover:-translate-y-0.5 hover:shadow-lg disabled:bg-gray-300 disabled:text-gray-500 disabled:shadow-none disabled:translate-y-0",
  fantasma: "text-azul-medio hover:bg-azul-medio/10 disabled:text-gray-400",
  acento:
    "bg-gradient-to-b from-amber-300 to-amber-400 text-azul-oscuro shadow-lg shadow-amber-400/30 hover:shadow-xl hover:shadow-amber-300/50 hover:-translate-y-0.5",
  claro:
    "bg-white/10 text-white ring-1 ring-white/40 backdrop-blur-sm hover:bg-white/20 hover:-translate-y-0.5",
};

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200 ease-out cursor-pointer active:scale-[0.97] disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul-brillante";

/** Clases del botón, para aplicarlas también a enlaces (<Link>) sin anidar un <button>. */
export function clasesBoton(variante: VarianteBoton = "primario", extra = "") {
  return `${BASE} ${clasesPorVariante[variante]} ${extra}`;
}

interface BotonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteBoton;
}

export function Boton({ variante = "primario", className = "", ...props }: BotonProps) {
  return <button className={clasesBoton(variante, className)} {...props} />;
}
