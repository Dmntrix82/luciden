"use client";

import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { guardarUmbrales } from "@/lib/actions/ajustes";
import { INDICADORES, type ClaveIndicador, type Umbral } from "@/lib/semaforo";

/** Botón del engranaje: cuándo un indicador está en verde, amarillo o rojo. */
export function AjusteSemaforos({ claves, umbrales }: { claves: ClaveIndicador[]; umbrales: Record<string, Umbral> }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [valores, setValores] = useState<Record<string, { verde: string; amarillo: string }>>({});
  const [error, setError] = useState("");
  const [guardando, iniciar] = useTransition();

  function abrir() {
    setError("");
    setValores(
      Object.fromEntries(
        (Object.keys(INDICADORES) as ClaveIndicador[]).map((k) => {
          const u = umbrales[k] ?? INDICADORES[k];
          return [k, { verde: String(u.verde), amarillo: String(u.amarillo) }];
        })
      )
    );
    setAbierto(true);
  }

  function guardar() {
    iniciar(async () => {
      const r = await guardarUmbrales(Object.fromEntries(Object.entries(valores).map(([k, v]) => [k, { verde: Number(v.verde), amarillo: Number(v.amarillo) }])));
      if (r.error) return setError(r.error);
      setAbierto(false);
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" onClick={abrir} className="rounded-xl bg-white px-4 py-2.5 text-sm font-extrabold text-azul-oscuro shadow ring-1 ring-sky-200 active:scale-95">
        ⚙️ Cambiar límites del semáforo
      </button>
      {abierto && createPortal(
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-azul-oscuro/60 p-4 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" aria-label="Límites del semáforo" className="popup-entrar flex max-h-[min(85dvh,44rem)] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="hero-fondo shrink-0 px-5 py-4 text-white">
              <h2 className="text-lg font-extrabold">Límites del semáforo</h2>
              <p className="text-sm text-white/80">Escribe desde qué número está bien (verde) y hasta cuál es solo cuidado (amarillo). Lo demás sale en rojo.</p>
            </div>
            <div className="flex min-h-0 flex-col gap-3 overflow-y-auto p-5">
              {claves.map((k) => {
                const def = INDICADORES[k];
                const signo = def.mejor === "mayor" ? "o más" : "o menos";
                return (
                  <fieldset key={k} className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200">
                    <legend className="px-1 text-sm font-extrabold text-azul-oscuro">{def.nombre}</legend>
                    <div className="grid grid-cols-2 gap-3">
                      {(["verde", "amarillo"] as const).map((c) => (
                        <label key={c} className="text-xs font-bold text-gray-600">
                          {c === "verde" ? "🟢 Verde" : "🟡 Amarillo"}: {signo}
                          <input type="number" value={valores[k]?.[c] ?? ""} onChange={(e) => setValores((v) => ({ ...v, [k]: { ...v[k], [c]: e.target.value } }))} className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-base" />
                        </label>
                      ))}
                    </div>
                  </fieldset>
                );
              })}
              {error && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700" role="alert">
                  {error}
                </p>
              )}
            </div>
            <div className="flex shrink-0 gap-3 border-t border-gray-100 p-4">
              <button type="button" onClick={() => setAbierto(false)} className="rounded-xl px-5 py-3 text-sm font-bold text-gray-500 hover:bg-gray-100">
                Cancelar
              </button>
              <button type="button" onClick={guardar} disabled={guardando} className="flex-1 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 py-3 font-extrabold text-white shadow-lg disabled:opacity-60">
                {guardando ? "Guardando…" : "Guardar"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
