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
  const [pregunta, setPregunta] = useState<{ codigo: string; nombre: string; entrada: string } | null>(null);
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

  function mostrar(r: ResultadoMarcado) {
    setResultado(r);
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => setResultado(null), r.tipo === "entrada" ? 8000 : 4500);
  }

  function enviar(valor: string, confirmarSalida = false) {
    iniciar(async () => {
      let r: ResultadoMarcado;
      try {
        r = await registrarConCodigo(valor, confirmarSalida);
      } catch {
        r = { ok: false, mensaje: "Sin conexión. Inténtalo otra vez." };
      }
      setCodigo("");
      if (r.preguntarSalida) {
        setPregunta({ codigo: valor, nombre: r.nombre ?? "", entrada: r.preguntarSalida });
        return;
      }
      setPregunta(null);
      mostrar(r);
      if (r.ok) router.refresh(); // actualiza la lista de marcas (la ven secretaría y dirección)
    });
  }

  // Si nadie responde, la pregunta se cierra sola: la tablet es compartida
  useEffect(() => {
    if (!pregunta || enProgreso) return;
    const id = setTimeout(() => setPregunta(null), 20000);
    return () => clearTimeout(id);
  }, [pregunta, enProgreso]);

  function pulsar(tecla: (typeof TECLAS)[number]) {
    if (enProgreso || resultado || pregunta) return;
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
    <div className="relative mx-auto flex w-full max-w-md flex-col items-center gap-[clamp(0.5rem,2.4dvh,1.5rem)]">
      <div className="text-center text-white">
        <p className="font-mono text-[clamp(2.25rem,min(15vw,9.5dvh),4.5rem)] font-extrabold leading-none tabular-nums tracking-tight">{hora}</p>
        <p className="mt-[clamp(0.15rem,0.8dvh,0.25rem)] text-[clamp(0.7rem,1.8dvh,0.875rem)] capitalize text-white/80">{fecha} · La Paz, Bolivia</p>
      </div>

      <div className="rounded-3xl bg-white/95 p-[clamp(0.75rem,2.6dvh,1.5rem)] shadow-2xl shadow-black/30">
        <p className="mb-[clamp(0.5rem,1.6dvh,1rem)] text-center text-[clamp(0.95rem,2.4dvh,1.125rem)] font-bold text-azul-oscuro">
          {codigo.length === 4 ? "Revisa tu código y pulsa ✓" : "Ingresa tu código de 4 dígitos"}
          <span className="block text-[clamp(0.65rem,1.6dvh,0.8rem)] font-semibold text-gray-500">Sirve para marcar tu entrada y tu salida</span>
        </p>

        <div className="mb-[clamp(0.6rem,2.2dvh,1.5rem)] flex justify-center gap-[clamp(0.4rem,1.5dvh,0.75rem)]" aria-live="polite">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`grid h-[clamp(2.6rem,7dvh,3.75rem)] w-[clamp(2.3rem,6dvh,3.2rem)] place-items-center rounded-2xl border-2 text-[clamp(1.4rem,3.8dvh,1.875rem)] font-extrabold transition-all duration-150 ${
                codigo[i] ? "scale-105 border-azul-brillante bg-azul-brillante/10 text-azul-brillante" : "border-gray-200 text-gray-300"
              }`}
            >
              {codigo[i] ?? "○"}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-[clamp(0.4rem,1.5dvh,0.75rem)]">
          {TECLAS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => pulsar(t)}
              disabled={enProgreso}
              aria-label={t === "borrar" ? "Borrar" : t === "ok" ? "Confirmar" : t}
              className={`h-[clamp(2.75rem,8.8dvh,4.5rem)] rounded-2xl text-[clamp(1.25rem,3.4dvh,1.5rem)] font-extrabold shadow-md transition-all active:scale-90 disabled:opacity-50 ${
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

      {pregunta && (
        <div role="alertdialog" aria-modal="true" aria-labelledby="titulo-salida" className="entrada absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 overflow-y-auto rounded-3xl bg-white p-5 text-center shadow-2xl ring-4 ring-amber-300">
          <span className="text-6xl" aria-hidden>
            👋
          </span>
          <p className="text-2xl font-extrabold text-azul-oscuro">{pregunta.nombre}</p>
          <p className="rounded-2xl bg-emerald-50 px-4 py-2 text-base font-bold text-emerald-800">
            ✓ Ya marcaste tu entrada a las <span className="font-mono">{pregunta.entrada}</span>
          </p>
          <p id="titulo-salida" className="text-2xl font-extrabold text-azul-oscuro">
            ¿Quieres marcar tu salida?
          </p>
          <div className="mt-2 flex w-full flex-col gap-3">
            <button type="button" disabled={enProgreso} onClick={() => enviar(pregunta.codigo, true)} className="min-h-16 rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 text-xl font-extrabold text-white shadow-lg shadow-orange-500/30 active:scale-95 disabled:opacity-60">
              {enProgreso ? "Registrando…" : "Sí, marcar salida"}
            </button>
            <button type="button" disabled={enProgreso} onClick={() => setPregunta(null)} className="min-h-16 rounded-2xl bg-slate-100 text-xl font-extrabold text-azul-oscuro active:scale-95 disabled:opacity-60">
              No, todavía no
            </button>
          </div>
        </div>
      )}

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
          {resultado.clase && <p className="max-w-sm text-base font-bold leading-snug text-white">📚 {resultado.clase}</p>}
          {resultado.puntualidad && <p className="rounded-2xl bg-white px-4 py-2 text-lg font-extrabold text-azul-oscuro">{resultado.puntualidad}</p>}
          {resultado.tipo === "entrada" && <p className="mt-2 text-sm font-semibold text-white/90">Al irte, ingresa tu código otra vez para marcar la salida.</p>}
        </div>
      )}
    </div>
  );
}
