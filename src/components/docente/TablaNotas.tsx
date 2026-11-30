"use client";

import { useState, useTransition } from "react";
import { guardarCalificacion } from "@/lib/actions/calificaciones";
import type { EstadoCalificacion } from "@/types/database";

export interface FilaNota {
  id: string;
  nombreCompleto: string;
  notaFinal: number | null;
  estadoCalificacion: EstadoCalificacion;
}

/** Notas finales y estado (en curso / aprobado / reprobado) por estudiante. Se guardan al salir del campo. */
export function TablaNotas({
  cursoId,
  filasIniciales,
  puedeEditar,
}: {
  cursoId: string;
  filasIniciales: FilaNota[];
  puedeEditar: boolean;
}) {
  const [filas, setFilas] = useState(filasIniciales);
  const [error, setError] = useState<string | null>(null);
  const [, iniciar] = useTransition();

  function guardar(id: string, nota: string, estado: EstadoCalificacion) {
    iniciar(async () => {
      const r = await guardarCalificacion(id, cursoId, nota, estado);
      setError(r.error ?? null);
    });
  }

  return (
    <div className="rounded-3xl bg-white p-4 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100">
      <h2 className="text-lg font-extrabold text-azul-oscuro">Notas finales</h2>
      {error && <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{error}</p>}
      <ul className="mt-3 divide-y divide-gray-100">
        {filas.map((f) => (
          <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="min-w-0 flex-1 basis-40 text-sm font-semibold text-azul-oscuro">{f.nombreCompleto}</span>
            <input
              type="number"
              min={0}
              max={100}
              inputMode="numeric"
              placeholder="Nota"
              value={f.notaFinal ?? ""}
              disabled={!puedeEditar}
              onChange={(e) =>
                setFilas((a) => a.map((x) => (x.id === f.id ? { ...x, notaFinal: e.target.value === "" ? null : Number(e.target.value) } : x)))
              }
              onBlur={() => guardar(f.id, String(f.notaFinal ?? ""), f.estadoCalificacion)}
              className="w-20 rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30 disabled:opacity-60"
            />
            <select
              value={f.estadoCalificacion}
              disabled={!puedeEditar}
              onChange={(e) => {
                const estado = e.target.value as EstadoCalificacion;
                setFilas((a) => a.map((x) => (x.id === f.id ? { ...x, estadoCalificacion: estado } : x)));
                guardar(f.id, String(f.notaFinal ?? ""), estado);
              }}
              className="rounded-xl border border-gray-200 px-3 py-2 text-sm disabled:opacity-60"
            >
              <option value="en_curso">En curso</option>
              <option value="aprobado">Aprobado</option>
              <option value="reprobado">Reprobado</option>
            </select>
          </li>
        ))}
        {filas.length === 0 && <li className="py-6 text-center text-sm text-gray-500">No hay estudiantes inscritos.</li>}
      </ul>
    </div>
  );
}
