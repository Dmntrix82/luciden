"use client";

import { useEffect, useRef, type KeyboardEvent, type WheelEvent } from "react";

/* ---------- Dígito de 7 segmentos (SVG) ---------- */

const SEGMENTOS: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abdeg",
  "3": "abcdg",
  "4": "bcfg",
  "5": "acdfg",
  "6": "acdefg",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
};

const BARRAS: Record<string, { x: number; y: number; w: number; h: number }> = {
  a: { x: 11, y: 2, w: 38, h: 9 },
  g: { x: 11, y: 45.5, w: 38, h: 9 },
  d: { x: 11, y: 89, w: 38, h: 9 },
  f: { x: 2, y: 12, w: 9, h: 34 },
  b: { x: 49, y: 12, w: 9, h: 34 },
  e: { x: 2, y: 53, w: 9, h: 34 },
  c: { x: 49, y: 53, w: 9, h: 34 },
};

function Digito({ valor, x, escala = 1 }: { valor: string; x: number; escala?: number }) {
  const activos = SEGMENTOS[valor] ?? "";
  return (
    <g transform={`translate(${x} 0) scale(${escala})`}>
      {Object.entries(BARRAS).map(([clave, b]) => {
        const encendido = activos.includes(clave);
        return (
          <rect
            key={clave}
            x={b.x}
            y={b.y}
            width={b.w}
            height={b.h}
            rx={4.2}
            className={encendido ? "lcd-on" : ""}
            fill={encendido ? "#67e8f9" : "rgba(103,232,249,0.09)"}
          />
        );
      })}
    </g>
  );
}

function Par({ numero }: { numero: number }) {
  const t = String(numero).padStart(2, "0");
  return (
    <svg viewBox="0 0 136 100" className="h-16 w-[5.4rem] sm:h-[4.6rem] sm:w-[6.2rem]" aria-hidden>
      <Digito valor={t[0]} x={0} />
      <Digito valor={t[1]} x={74} />
    </svg>
  );
}

/** Botón ▲/▼ que se repite si se mantiene presionado. */
function Flecha({ arriba, onPaso, etiqueta }: { arriba: boolean; onPaso: () => void; etiqueta: string }) {
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeticion = useRef<ReturnType<typeof setInterval> | null>(null);
  const paso = useRef(onPaso);
  useEffect(() => {
    paso.current = onPaso;
  });

  const parar = () => {
    if (temporizador.current) clearTimeout(temporizador.current);
    if (repeticion.current) clearInterval(repeticion.current);
    temporizador.current = null;
    repeticion.current = null;
  };
  useEffect(() => parar, []);

  return (
    <button
      type="button"
      aria-label={etiqueta}
      onPointerDown={(e) => {
        e.preventDefault();
        paso.current();
        parar();
        temporizador.current = setTimeout(() => {
          repeticion.current = setInterval(() => paso.current(), 85);
        }, 380);
      }}
      onPointerUp={parar}
      onPointerLeave={parar}
      onPointerCancel={parar}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          paso.current();
        }
      }}
      className="grid h-8 w-full touch-none select-none place-items-center rounded-lg bg-white/10 text-cyan-200 transition-all hover:bg-white/20 active:scale-90 active:bg-cyan-300/30"
    >
      <svg viewBox="0 0 24 24" className={`h-5 w-5 ${arriba ? "" : "rotate-180"}`} fill="currentColor" aria-hidden>
        <path d="M12 7l8 9H4z" />
      </svg>
    </button>
  );
}

const MESES = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];

/**
 * Reloj digital estilo pulsera (cuerpo rojo, pantalla LCD de 7 segmentos) para elegir una hora.
 * Muestra solo la hora y la fecha. Se cambia con las flechas ▲▼ (mantener presionado repite),
 * con la rueda del ratón o con las flechas del teclado.
 *
 * `minutos` = minutos desde las 00:00 (0 a 1439). Subir los minutos pasada la hora en punto
 * avanza la hora, como en un reloj real.
 */
export function RelojDigital({
  minutos,
  onCambio,
  fecha,
  etiqueta,
}: {
  minutos: number;
  onCambio: (minutos: number) => void;
  /** YYYY-MM-DD: se muestra abajo como DD/MM (solo informativo). */
  fecha?: string;
  etiqueta?: string;
}) {
  const hora = Math.floor(minutos / 60);
  const minuto = minutos % 60;
  const mover = (delta: number) => onCambio((((minutos + delta) % 1440) + 1440) % 1440);

  const alRueda = (e: WheelEvent, paso: number) => {
    e.preventDefault();
    mover(e.deltaY < 0 ? paso : -paso);
  };
  const alTeclear = (e: KeyboardEvent, paso: number) => {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      mover(paso);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      mover(-paso);
    }
  };

  const [, mes, dia] = (fecha ?? "").split("-");
  const pm = hora >= 12;

  return (
    <div className="mx-auto w-fit select-none" role="group" aria-label={etiqueta ?? "Hora"}>
      {/* Cuerpo del reloj */}
      <div className="relative rounded-[1.6rem] bg-gradient-to-b from-rose-700 via-red-700 to-red-900 p-3 shadow-[0_18px_30px_-12px_rgba(127,29,29,0.7)] ring-1 ring-red-950/40">
        <span className="absolute -left-1.5 top-6 h-7 w-2.5 rounded-l-md bg-zinc-900" />
        <span className="absolute -left-1.5 bottom-6 h-7 w-2.5 rounded-l-md bg-zinc-900" />
        <span className="absolute -right-1.5 top-6 h-7 w-2.5 rounded-r-md bg-zinc-900" />
        <span className="absolute -right-1.5 bottom-6 h-7 w-2.5 rounded-r-md bg-zinc-900" />

        {/* Pantalla */}
        <div className="rounded-2xl bg-gradient-to-b from-[#06141c] to-[#0b2230] px-3 pb-3 pt-2 shadow-inner ring-2 ring-black/70">
          <div className="flex items-start justify-center gap-1">
            <div
              className="flex flex-col items-center gap-1 outline-none focus-visible:rounded-xl focus-visible:ring-2 focus-visible:ring-cyan-300/70"
              tabIndex={0}
              role="spinbutton"
              aria-label="Hora"
              aria-valuenow={hora}
              aria-valuemin={0}
              aria-valuemax={23}
              onWheel={(e) => alRueda(e, 60)}
              onKeyDown={(e) => alTeclear(e, 60)}
            >
              <Flecha arriba onPaso={() => mover(60)} etiqueta="Subir una hora" />
              <Par numero={hora} />
              <Flecha arriba={false} onPaso={() => mover(-60)} etiqueta="Bajar una hora" />
            </div>

            <svg viewBox="0 0 20 100" className="mt-[2.3rem] h-16 w-4 sm:h-[4.6rem]" aria-hidden>
              <rect x="5" y="26" width="10" height="10" rx="3" className="lcd-on lcd-parpadeo" fill="#67e8f9" />
              <rect x="5" y="64" width="10" height="10" rx="3" className="lcd-on lcd-parpadeo" fill="#67e8f9" />
            </svg>

            <div
              className="flex flex-col items-center gap-1 outline-none focus-visible:rounded-xl focus-visible:ring-2 focus-visible:ring-cyan-300/70"
              tabIndex={0}
              role="spinbutton"
              aria-label="Minutos"
              aria-valuenow={minuto}
              aria-valuemin={0}
              aria-valuemax={59}
              onWheel={(e) => alRueda(e, 1)}
              onKeyDown={(e) => alTeclear(e, 1)}
            >
              <Flecha arriba onPaso={() => mover(1)} etiqueta="Subir un minuto" />
              <Par numero={minuto} />
              <Flecha arriba={false} onPaso={() => mover(-1)} etiqueta="Bajar un minuto" />
            </div>

            <span className="ml-1 mt-[2.4rem] font-mono text-sm font-bold text-cyan-300 [text-shadow:0_0_8px_rgba(103,232,249,0.9)]">
              {pm ? "PM" : "AM"}
            </span>
          </div>

          {/* Fecha (solo informativa) */}
          {dia && mes && (
            <div className="mt-2 flex items-center justify-center gap-2 border-t border-cyan-300/15 pt-2">
              <svg viewBox="0 0 180 52" className="h-6 w-28" aria-hidden>
                <Digito valor={dia[0]} x={0} escala={0.5} />
                <Digito valor={dia[1]} x={38} escala={0.5} />
                <path d="M86 44 L78 6" stroke="#67e8f9" strokeWidth="5" strokeLinecap="round" className="lcd-on" />
                <Digito valor={mes[0]} x={92} escala={0.5} />
                <Digito valor={mes[1]} x={130} escala={0.5} />
              </svg>
              <span className="font-mono text-xs font-bold tracking-widest text-cyan-300/90">{MESES[Number(mes) - 1]}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
