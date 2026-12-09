"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { guardarTolerancia } from "@/lib/actions/ajustes";

/** Minutos de gracia al entrar. Lo cambian la secretaría o la dirección. */
export function AjusteTolerancia({ actual }: { actual: number }) {
  const router = useRouter();
  const [valor, setValor] = useState(String(actual));
  const [mensaje, setMensaje] = useState<{ texto: string; error: boolean } | null>(null);
  const [guardando, iniciar] = useTransition();

  function guardar() {
    iniciar(async () => {
      const r = await guardarTolerancia(valor.trim() === "" ? NaN : Number(valor));
      setMensaje(r.error ? { texto: r.error, error: true } : { texto: "✓ Guardado. Vale desde la próxima marca.", error: false });
      if (!r.error) router.refresh();
    });
  }

  return (
    <section className="w-full rounded-3xl bg-white p-4 text-left shadow-lg ring-1 ring-sky-100">
      <h2 className="text-base font-extrabold text-azul-oscuro">⏱ Tolerancia al entrar</h2>
      <p className="text-xs text-gray-500">Minutos de espera después de la hora de su primera clase. Con 0, desde el minuto siguiente ya es atraso.</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input type="number" min={0} max={120} inputMode="numeric" value={valor} onChange={(e) => setValor(e.target.value)} aria-label="Minutos de tolerancia" className="w-24 rounded-xl border border-gray-200 bg-white px-3 py-2 text-center text-lg font-extrabold text-azul-oscuro" />
        <span className="text-sm font-bold text-gray-600">minutos</span>
        <button type="button" onClick={guardar} disabled={guardando} className="rounded-xl bg-azul-brillante px-4 py-2.5 text-sm font-extrabold text-white shadow active:scale-95 disabled:opacity-60">
          {guardando ? "Guardando…" : "Guardar"}
        </button>
      </div>
      {mensaje && (
        <p className={`mt-2 text-sm font-bold ${mensaje.error ? "text-rose-600" : "text-emerald-700"}`} role="status">
          {mensaje.texto}
        </p>
      )}
    </section>
  );
}
