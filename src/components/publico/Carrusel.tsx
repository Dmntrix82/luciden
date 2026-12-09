"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Carrusel que avanza solo y tiene flechas a los lados para ir rápido. Se detiene al pasar el cursor,
 * al tocarlo o justo después de usar una flecha. Los elementos van repetidos para que nunca termine.
 */
export function Carrusel({ copia, velocidad = 40, nombre }: { copia: (oculta: boolean) => ReactNode; velocidad?: number; nombre: string }) {
  const pista = useRef<HTMLDivElement>(null);
  const quieto = useRef(false);
  const pausaHasta = useRef(0);

  useEffect(() => {
    const el = pista.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let id = 0;
    let antes = performance.now();
    let posicion = el.scrollLeft;
    const paso = (ahora: number) => {
      const segundos = Math.min(0.05, (ahora - antes) / 1000);
      antes = ahora;
      if (quieto.current || ahora < pausaHasta.current) {
        posicion = el.scrollLeft;
      } else {
        const vuelta = el.scrollWidth / 2;
        posicion += velocidad * segundos;
        if (vuelta > 0 && posicion >= vuelta) posicion -= vuelta;
        el.scrollLeft = posicion;
      }
      id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [velocidad]);

  function mover(sentido: 1 | -1) {
    const el = pista.current;
    if (!el) return;
    pausaHasta.current = performance.now() + 5000;
    // Un elemento más su separación
    const primero = el.querySelector<HTMLElement>("[data-carrusel-item]");
    const ancho = primero ? primero.offsetWidth + 28 : el.clientWidth * 0.8;
    const vuelta = el.scrollWidth / 2;
    // Antes de llegar a un extremo se salta a la copia igual, sin que se note
    if (sentido < 0 && el.scrollLeft < ancho) el.scrollLeft += vuelta;
    if (sentido > 0 && el.scrollLeft >= vuelta) el.scrollLeft -= vuelta;
    el.scrollBy({ left: sentido * ancho, behavior: "smooth" });
  }

  const flecha =
    "absolute top-1/2 z-20 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white text-3xl font-extrabold leading-none text-azul-brillante shadow-xl shadow-azul-oscuro/25 ring-2 ring-azul-brillante/20 transition-all hover:scale-110 hover:bg-azul-brillante hover:text-white active:scale-95 sm:h-14 sm:w-14";

  return (
    <div className="relative">
      <div
        ref={pista}
        className="flex overflow-x-auto overflow-y-hidden py-10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onPointerEnter={(e) => e.pointerType === "mouse" && (quieto.current = true)}
        onPointerLeave={(e) => e.pointerType === "mouse" && (quieto.current = false)}
        onPointerDown={() => (pausaHasta.current = performance.now() + 5000)}
        onFocus={() => (quieto.current = true)}
        onBlur={() => (quieto.current = false)}
      >
        {copia(false)}
        {copia(true)}
      </div>
      <button type="button" onClick={() => mover(-1)} aria-label={`${nombre}: ver anterior`} className={`${flecha} left-2 sm:left-4`}>
        ‹
      </button>
      <button type="button" onClick={() => mover(1)} aria-label={`${nombre}: ver siguiente`} className={`${flecha} right-2 sm:right-4`}>
        ›
      </button>
    </div>
  );
}
