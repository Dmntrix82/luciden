"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Segundos que hay que quedarse sobre algo (con el ratón) para que aparezca la explicación. */
export const RETRASO_AYUDA_MS = 3000;
/** En el celular: tiempo manteniendo presionado. */
const RETRASO_TOQUE_MS = 650;
/** En el celular la explicación se cierra sola pasado este tiempo. */
const DURACION_TOQUE_MS = 4500;

interface Posicion {
  x: number;
  y: number;
  abajo: boolean;
}

/**
 * Explica qué es o qué significa lo que envuelve, sin llenar la pantalla de texto:
 *  · con ratón: aparece al quedarse sobre el elemento unos segundos;
 *  · en celular o tablet: aparece al mantener presionado;
 *  · con teclado: aparece al enfocar el elemento.
 * Es una especie de tutorial indirecto para la secretaria y la directora.
 */
export function Ayuda({
  texto,
  titulo,
  children,
  retraso = RETRASO_AYUDA_MS,
  className = "",
  bloque = false,
}: {
  texto: ReactNode;
  titulo?: string;
  children: ReactNode;
  retraso?: number;
  className?: string;
  /** Ocupa todo el ancho (para tarjetas y filas) en vez de ajustarse al contenido. */
  bloque?: boolean;
}) {
  const id = useId();
  const caja = useRef<HTMLSpanElement>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cierre = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pos, setPos] = useState<Posicion | null>(null);

  const limpiar = useCallback(() => {
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = null;
  }, []);

  const ocultar = useCallback(() => {
    limpiar();
    if (cierre.current) clearTimeout(cierre.current);
    cierre.current = null;
    setPos(null);
  }, [limpiar]);

  const mostrar = useCallback(() => {
    const el = caja.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const margen = 140; // medio ancho máximo de la burbuja
    const x = Math.min(Math.max(r.left + r.width / 2, margen), window.innerWidth - margen);
    const abajo = r.top < 120;
    setPos({ x, y: abajo ? r.bottom + 10 : r.top - 10, abajo });
  }, []);

  const programar = useCallback(
    (ms: number, autocierre?: number) => {
      limpiar();
      temporizador.current = setTimeout(() => {
        mostrar();
        if (autocierre) {
          if (cierre.current) clearTimeout(cierre.current);
          cierre.current = setTimeout(() => setPos(null), autocierre);
        }
      }, ms);
    },
    [limpiar, mostrar]
  );

  // Se cierra al desplazar la pantalla, al tocar otro lado o con Escape
  useEffect(() => {
    if (!pos) return;
    const cerrar = () => ocultar();
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && ocultar();
    window.addEventListener("scroll", cerrar, true);
    window.addEventListener("keydown", alTeclear);
    window.addEventListener("pointerdown", cerrar);
    return () => {
      window.removeEventListener("scroll", cerrar, true);
      window.removeEventListener("keydown", alTeclear);
      window.removeEventListener("pointerdown", cerrar);
    };
  }, [pos, ocultar]);

  useEffect(() => ocultar, [ocultar]);

  return (
    <span
      ref={caja}
      className={`${bloque ? "block" : "inline-flex"} cursor-help ${className}`}
      aria-describedby={pos ? id : undefined}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") programar(retraso);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") ocultar();
        else limpiar();
      }}
      onPointerDown={(e) => {
        if (e.pointerType !== "mouse") programar(RETRASO_TOQUE_MS, DURACION_TOQUE_MS);
      }}
      onPointerUp={(e) => {
        if (e.pointerType !== "mouse") limpiar();
      }}
      onPointerCancel={limpiar}
      onFocus={() => programar(900)}
      onBlur={ocultar}
    >
      {children}
      {pos &&
        typeof document !== "undefined" &&
        createPortal(
          <span
            id={id}
            role="tooltip"
            style={{ left: pos.x, top: pos.y, transform: `translate(-50%, ${pos.abajo ? "0" : "-100%"})` }}
            className="popup-ayuda pointer-events-none fixed z-[200] w-max max-w-[17.5rem] rounded-2xl bg-azul-oscuro px-3.5 py-2.5 text-left text-[13px] font-medium leading-snug text-white shadow-2xl shadow-black/30 ring-1 ring-white/20"
          >
            {titulo && <span className="mb-0.5 block text-xs font-extrabold uppercase tracking-wide text-amber-300">{titulo}</span>}
            {texto}
            <span
              aria-hidden
              style={{ left: "50%" }}
              className={`absolute h-2.5 w-2.5 -translate-x-1/2 rotate-45 bg-azul-oscuro ${pos.abajo ? "-top-1" : "-bottom-1"}`}
            />
          </span>,
          document.body
        )}
    </span>
  );
}
