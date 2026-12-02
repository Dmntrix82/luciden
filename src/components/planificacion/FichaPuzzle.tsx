import type { CSSProperties, ReactNode } from "react";
import { bordeFicha, fondoFicha } from "@/lib/horarios";

/**
 * Ficha con forma de pieza de rompecabezas: un bloque del color del curso con una pestaña
 * (arriba o a la izquierda) que encaja con las demás. El color es del curso y no cambia nunca.
 */
export function FichaPuzzle({
  color,
  pestana = "arriba",
  className = "",
  style,
  children,
}: {
  color: string;
  pestana?: "arriba" | "izquierda";
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  const fondo = fondoFicha(color);
  const borde = bordeFicha(color);
  return (
    <div
      className={`relative rounded-xl ${className}`}
      style={{ background: fondo, borderWidth: 2, borderStyle: "solid", borderColor: borde, color: "#0f1b4d", ...style }}
    >
      {pestana === "arriba" ? (
        <span
          aria-hidden
          className="absolute left-1/2 z-10 h-4 w-6 -translate-x-1/2 rounded-t-full"
          style={{ top: -15, background: fondo, borderStyle: "solid", borderColor: borde, borderWidth: "2px 2px 0 2px" }}
        />
      ) : (
        <span
          aria-hidden
          className="absolute top-1/2 z-10 h-6 w-4 -translate-y-1/2 rounded-l-full"
          style={{ left: -15, background: fondo, borderStyle: "solid", borderColor: borde, borderWidth: "2px 0 2px 2px" }}
        />
      )}
      {children}
    </div>
  );
}
