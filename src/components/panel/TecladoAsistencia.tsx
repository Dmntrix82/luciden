"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { registrarConCodigo, type ResultadoMarcado } from "@/lib/actions/codigos-docentes";

const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "borrar", "0", "ok"] as const;

function useRelojBolivia() {
  const [ahora, setAhora] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setAhora(new Date());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return ahora;
}

export function TecladoAsistencia() {
  const [codigo, setCodigo] = useState("");
  const [resultado, setResultado] = useState<ResultadoMarcado | null>(null);
  const [enProgreso, iniciar] = useTransition();
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ahora = useRelojBolivia();
  const router = useRouter();

  const hora = ahora
    ? new Intl.DateTimeFormat("es-BO", { timeZone: "America/La_Paz", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(ahora)
    : "--:--:--";
  const fecha = ahora
    ? new Intl.DateTimeFormat("es-BO", { timeZone: "America/La_Paz", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(ahora)
    : "";

  function enviar(valor: string) {
    iniciar(async () => {
      const r = await registrarConCodigo(valor);
      setResultado(r);
      if (r.ok) router.refresh(); // actualiza la lista de marcas (la ven secretaría y dirección)
      setCodigo("");
      if (temporizador.current) clearTimeout(temporizador.current);
      temporizador.current = setTimeout(() => setResultado(null), 4500);
    });
  }

  function pulsar(tecla: (typeof TECLAS)[number]) {
    if (enProgreso || resultado) return;
    if (tecla === "borrar") return setCodigo((c) => c.slice(0, -1));
    if (tecla === "ok") return codigo.length === 4 ? enviar(codigo) : undefined;
    if (codigo.length >= 4) return;
    setCodigo(codigo + tecla);
  }

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) pulsar(e.key as (typeof TECLAS)[number]);
      else if (e.key === "Backspace") pulsar("borrar");
      else if (e.key === "Enter") pulsar("ok");
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  });

  useEffect(() => () => {
    if (temporizador.current) clearTimeout(temporizador.current);
  }, []);

  return (
    <div className="relative mx-auto flex w-full max-w-md flex-col items-center gap-6">
      <div className="text-center text-white">
        <p className="font-mono text-6xl font-extrabold tabular-nums tracking-tight sm:text-7xl">{hora}</p>
        <p className="mt-1 text-sm capitalize text-white/80">{fecha} · La Paz, Bolivia</p>
      </div>

      <div className="rounded-3xl bg-white/95 p-6 shadow-2xl shadow-black/30">
        <p className="mb-4 text-center text-lg font-bold text-azul-oscuro">
          {codigo.length === 4 ? "Revisa tu código y pulsa ✓" : "Ingresa tu código de 4 dígitos"}
        </p>

        <div className="mb-6 flex justify-center gap-3" aria-live="polite">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`grid h-14 w-12 place-items-center rounded-2xl border-2 text-3xl font-extrabold transition-all duration-150 ${
                codigo[i] ? "scale-105 border-azul-brillante bg-azul-brillante/10 text-azul-brillante" : "border-gray-200 text-gray-300"
              }`}
            >
              {codigo[i] ?? "○"}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-3">
          {TECLAS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => pulsar(t)}
              disabled={enProgreso}
              aria-label={t === "borrar" ? "Borrar" : t === "ok" ? "Confirmar" : t}
              className={`h-16 rounded-2xl text-2xl font-extrabold shadow-md transition-all active:scale-90 disabled:opacity-50 ${
                t === "ok"
                  ? `bg-gradient-to-b from-emerald-400 to-emerald-600 text-white shadow-emerald-500/40 ${codigo.length === 4 ? "animate-pulse ring-4 ring-emerald-300" : "opacity-60"}`
                  : t === "borrar"
                    ? "bg-rose-100 text-rose-600"
                    : "bg-slate-100 text-azul-oscuro hover:bg-sky-100"
              }`}
            >
              {t === "borrar" ? "⌫" : t === "ok" ? "✓" : t}
            </button>
          ))}
        </div>
      </div>

      {resultado && (
        <div
          role="status"
          className={`entrada absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-3xl p-6 text-center text-white shadow-2xl ${
            resultado.ok
              ? "bg-gradient-to-br from-emerald-400 to-teal-600"
              : "bg-gradient-to-br from-rose-500 to-red-700"
          }`}
        >
          <span className="text-7xl">{resultado.ok ? "✓" : "✕"}</span>
          {resultado.nombre && <p className="text-2xl font-extrabold">{resultado.nombre}</p>}
          <p className="text-xl font-bold">{resultado.mensaje}</p>
          {resultado.hora && <p className="font-mono text-3xl font-bold">{resultado.hora}</p>}
        </div>
      )}
    </div>
  );
}
