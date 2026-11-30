"use client";

import { useState } from "react";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const DIAS = ["L", "M", "M", "J", "V", "S", "D"];

const aISO = (a: number, m: number, d: number) => `${a}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** Suma (o resta) días a una fecha YYYY-MM-DD sin depender de la zona horaria. */
function sumarDias(iso: string, dias: number) {
  const [a, m, d] = iso.split("-").map(Number);
  const f = new Date(Date.UTC(a, m - 1, d + dias));
  return aISO(f.getUTCFullYear(), f.getUTCMonth(), f.getUTCDate());
}

/**
 * Calendario mensual para elegir una fecha pasada o la de hoy (no se pueden elegir fechas futuras).
 * `hoy` viene del servidor (hora de La Paz).
 */
export function CalendarioFecha({
  valor,
  hoy,
  onCambio,
}: {
  valor: string;
  hoy: string;
  onCambio: (fecha: string) => void;
}) {
  const [va, vm] = valor.split("-").map(Number);
  const [anio, setAnio] = useState(va);
  const [mes, setMes] = useState(vm - 1);
  const [ha, hm] = hoy.split("-").map(Number);

  // Lunes como primer día de la semana
  const primerDia = (new Date(Date.UTC(anio, mes, 1)).getUTCDay() + 6) % 7;
  const diasMes = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  const celdas: (number | null)[] = [...Array(primerDia).fill(null), ...Array.from({ length: diasMes }, (_, i) => i + 1)];

  const esFuturoElMes = anio > ha || (anio === ha && mes >= hm - 1);
  const irMes = (delta: number) => {
    const f = new Date(Date.UTC(anio, mes + delta, 1));
    setAnio(f.getUTCFullYear());
    setMes(f.getUTCMonth());
  };
  const elegir = (iso: string) => {
    onCambio(iso);
    const [a, m] = iso.split("-").map(Number);
    setAnio(a);
    setMes(m - 1);
  };

  return (
    <div className="w-full max-w-[19rem] overflow-hidden rounded-3xl bg-white shadow-lg ring-1 ring-sky-100">
      <div className="hero-fondo flex items-center justify-between px-3 py-3 text-white">
        <button
          type="button"
          onClick={() => irMes(-1)}
          aria-label="Mes anterior"
          className="grid h-9 w-9 place-items-center rounded-xl bg-white/15 text-lg font-bold transition-all hover:bg-white/25 active:scale-90"
        >
          ‹
        </button>
        <div className="text-center">
          <p className="text-lg font-extrabold leading-tight">{MESES[mes]}</p>
          <p className="text-xs font-semibold text-white/75">{anio}</p>
        </div>
        <button
          type="button"
          onClick={() => irMes(1)}
          disabled={esFuturoElMes}
          aria-label="Mes siguiente"
          className="grid h-9 w-9 place-items-center rounded-xl bg-white/15 text-lg font-bold transition-all hover:bg-white/25 active:scale-90 disabled:opacity-30 disabled:hover:bg-white/15"
        >
          ›
        </button>
      </div>

      <div className="px-3 pb-3 pt-2">
        <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-extrabold uppercase text-gray-400">
          {DIAS.map((d, i) => (
            <span key={i} className="py-1">
              {d}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-y-1">
          {celdas.map((d, i) => {
            if (d === null) return <span key={`v${i}`} />;
            const iso = aISO(anio, mes, d);
            const futuro = iso > hoy;
            const elegido = iso === valor;
            const esHoy = iso === hoy;
            return (
              <button
                key={iso}
                type="button"
                disabled={futuro}
                onClick={() => elegir(iso)}
                aria-label={iso}
                aria-pressed={elegido}
                className={`mx-auto grid h-9 w-9 place-items-center rounded-full text-sm font-bold transition-all active:scale-90 ${
                  elegido
                    ? "bg-gradient-to-br from-azul-brillante to-azul-medio text-white shadow-md shadow-azul-brillante/40"
                    : futuro
                      ? "cursor-not-allowed text-gray-300"
                      : esHoy
                        ? "text-azul-brillante ring-2 ring-amber-400 hover:bg-amber-50"
                        : "text-gray-700 hover:bg-sky-100"
                }`}
              >
                {d}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => elegir(hoy)}
            className="flex-1 rounded-xl bg-amber-100 py-2 text-xs font-extrabold text-amber-800 transition-all hover:bg-amber-200 active:scale-95"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => elegir(sumarDias(hoy, -1))}
            className="flex-1 rounded-xl bg-sky-100 py-2 text-xs font-extrabold text-azul-brillante transition-all hover:bg-sky-200 active:scale-95"
          >
            Ayer
          </button>
        </div>
      </div>
    </div>
  );
}
