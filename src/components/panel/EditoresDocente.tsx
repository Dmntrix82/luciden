"use client";

import { useActionState, useState } from "react";
import { guardarCodigoDocente, guardarSueldoDocente, type EstadoCodigo } from "@/lib/actions/codigos-docentes";

const inicial: EstadoCodigo = {};

function aleatorio4() {
  return String(Math.floor(Math.random() * 10000)).padStart(4, "0");
}

export function EditorCodigo({ docenteId, codigo }: { docenteId: string; codigo: string | null }) {
  const [estado, accion, enProgreso] = useActionState(guardarCodigoDocente.bind(null, docenteId), inicial);
  const [valor, setValor] = useState(codigo ?? "");

  return (
    <form action={accion} className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5">
        <input
          name="codigo"
          value={valor}
          onChange={(e) => setValor(e.target.value.replace(/\D/g, "").slice(0, 4))}
          inputMode="numeric"
          maxLength={4}
          placeholder="----"
          aria-label="Código de asistencia de 4 dígitos"
          className="w-20 rounded-xl border border-gray-200 bg-white px-2 py-1.5 text-center font-mono text-lg font-bold tracking-[0.3em] text-azul-oscuro focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30"
        />
        <button
          type="button"
          onClick={() => setValor(aleatorio4())}
          title="Generar un código al azar"
          className="rounded-lg bg-amber-100 px-2 py-1.5 text-xs font-bold text-amber-800 transition-all hover:bg-amber-200 active:scale-95"
        >
          Crear otro
        </button>
        <button
          disabled={enProgreso || valor.length !== 4}
          className="rounded-lg bg-azul-brillante px-3 py-1.5 text-xs font-bold text-white transition-all hover:bg-azul-medio active:scale-95 disabled:bg-gray-300"
        >
          {enProgreso ? "…" : "Guardar"}
        </button>
      </div>
      {estado.error && <p className="text-xs font-semibold text-red-600">{estado.error}</p>}
      {estado.exito && <p className="text-xs font-semibold text-emerald-600">{estado.exito}</p>}
    </form>
  );
}

export function EditorSueldo({ docenteId, sueldo }: { docenteId: string; sueldo: number }) {
  const [estado, accion, enProgreso] = useActionState(guardarSueldoDocente.bind(null, docenteId), inicial);

  return (
    <form action={accion} className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5">
        <span className="text-xs text-gray-500">Bs.</span>
        <input
          name="sueldo"
          type="number"
          min="0"
          step="0.01"
          defaultValue={sueldo}
          aria-label="Sueldo mensual"
          className="w-24 rounded-xl border border-gray-200 bg-white px-2 py-1.5 text-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30"
        />
        <button
          disabled={enProgreso}
          className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 transition-all hover:bg-slate-200 active:scale-95"
        >
          {enProgreso ? "…" : "Guardar"}
        </button>
      </div>
      {estado.error && <p className="text-xs font-semibold text-red-600">{estado.error}</p>}
      {estado.exito && <p className="text-xs font-semibold text-emerald-600">{estado.exito}</p>}
    </form>
  );
}
