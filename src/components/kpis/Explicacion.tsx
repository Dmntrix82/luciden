"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

export interface InfoIndicador {
  /** Qué mide, en palabras sencillas. */
  mide: string;
  /** La fórmula en palabras. */
  formula: string;
  /** La misma fórmula con los números de ahora. */
  datos: string;
}

/**
 * Envuelve un indicador: al pasar el cursor (o tocar el botón «?») explica qué mide y cómo se calculó.
 * En el celular la explicación sale desde abajo.
 */
export function Explicacion({ info, regla, titulo, href, children }: { info: InfoIndicador; regla: string; titulo: string; href?: string; children: ReactNode }) {
  const [encima, setEncima] = useState(false);
  const [fijo, setFijo] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const abierto = encima || fijo;

  useEffect(() => {
    if (!fijo) return;
    const fuera = (e: PointerEvent) => !caja.current?.contains(e.target as Node) && setFijo(false);
    window.addEventListener("pointerdown", fuera);
    return () => window.removeEventListener("pointerdown", fuera);
  }, [fijo]);

  return (
    <div ref={caja} className={`relative h-full ${abierto ? "z-40" : ""}`} onPointerEnter={(e) => e.pointerType === "mouse" && setEncima(true)} onPointerLeave={() => setEncima(false)}>
      {href ? (
        <Link href={href} className="block h-full">
          {children}
        </Link>
      ) : (
        children
      )}
      <button type="button" aria-label={`Qué significa: ${titulo}`} aria-expanded={abierto} onClick={() => setFijo((f) => !f)} className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-white text-sm font-extrabold text-azul-brillante shadow ring-1 ring-sky-200">
        ?
      </button>
      {abierto && (
        <div role="tooltip" className="popup-entrar fixed inset-x-3 bottom-3 z-50 rounded-2xl bg-azul-oscuro p-4 text-left text-white shadow-2xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-full sm:w-80 sm:-translate-x-1/2">
          <p className="text-sm font-extrabold">{titulo}</p>
          <p className="mt-1 text-xs leading-relaxed text-white/90">{info.mide}</p>
          <p className="mt-2 text-[11px] font-extrabold uppercase text-amber-300">Cómo se calcula</p>
          <p className="text-xs">{info.formula}</p>
          <p className="mt-1 rounded-lg bg-white/10 px-2 py-1.5 font-mono text-xs">{info.datos}</p>
          <p className="mt-2 text-[11px] font-extrabold uppercase text-amber-300">Semáforo</p>
          <p className="text-xs">{regla}</p>
        </div>
      )}
    </div>
  );
}
