"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { retirarDeCurso } from "@/lib/actions/secretaria";
import { useFormularioEstable } from "@/components/ui/useFormularioEstable";

/** «Ya no viene a este curso»: deja de cobrarse y deja de aparecer como deuda. */
export function RetirarCurso({ inscripcionId, cursoNombre, deuda }: { inscripcionId: string; cursoNombre: string; deuda: number }) {
  const [abierto, setAbierto] = useState(false);
  const { alEnviar, enProgreso, modal } = useFormularioEstable(retirarDeCurso.bind(null, inscripcionId));

  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-gray-600 ring-1 ring-gray-300 transition-colors hover:bg-gray-100">
        👋 Ya no viene a este curso
      </button>
      {abierto &&
        createPortal(
          <div className="fixed inset-0 z-[300] flex items-center justify-center bg-azul-oscuro/60 p-4 backdrop-blur-sm">
            <form onSubmit={(e) => { alEnviar(e); }} noValidate role="dialog" aria-modal="true" aria-label={`Retirar de ${cursoNombre}`} className="popup-entrar w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
              <div className="hero-fondo px-5 py-4 text-white">
                <h2 className="text-lg font-extrabold">Ya no viene a «{cursoNombre}»</h2>
                <p className="text-sm text-white/80">Se deja de cobrar este curso. Los demás cursos del estudiante no cambian.</p>
              </div>
              <div className="flex flex-col gap-3 p-5">
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-1 text-sm font-extrabold text-azul-oscuro">¿Qué pasó?</legend>
                  <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200 has-[:checked]:bg-sky-50 has-[:checked]:ring-azul-brillante">
                    <input type="radio" name="motivo" value="terminada" defaultChecked className="h-5 w-5" />
                    <span className="text-sm font-bold text-gray-700">✅ Terminó el curso</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200 has-[:checked]:bg-sky-50 has-[:checked]:ring-azul-brillante">
                    <input type="radio" name="motivo" value="retirada" className="h-5 w-5" />
                    <span className="text-sm font-bold text-gray-700">🚪 Dejó de venir (abandonó)</span>
                  </label>
                </fieldset>
                {deuda > 0 && (
                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-200">
                    <input type="checkbox" name="perdonar" className="mt-0.5 h-5 w-5" />
                    <span className="text-sm font-bold text-amber-900">
                      No cobrarle lo que debe de este curso (Bs. {deuda.toFixed(2)})
                      <span className="block text-xs font-semibold text-amber-800">Si no lo marcas, esa deuda se mantiene hasta que pague.</span>
                    </span>
                  </label>
                )}
                <div className="flex gap-3">
                  <button type="button" onClick={() => setAbierto(false)} className="rounded-xl px-5 py-3 text-sm font-bold text-gray-500 ring-1 ring-gray-300 hover:bg-gray-100">
                    Cancelar
                  </button>
                  <button disabled={enProgreso} className="flex-1 rounded-xl bg-gradient-to-b from-rose-500 to-red-600 py-3 font-extrabold text-white shadow-lg active:scale-[0.98] disabled:opacity-60">
                    {enProgreso ? "Guardando…" : "Confirmar"}
                  </button>
                </div>
              </div>
            </form>
            {modal}
          </div>,
          document.body
        )}
    </>
  );
}
