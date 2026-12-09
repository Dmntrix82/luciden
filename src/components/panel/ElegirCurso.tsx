"use client";

import { useState } from "react";
import Link from "next/link";
import { useFormularioEstable } from "@/components/ui/useFormularioEstable";
import { Ayuda } from "@/components/ui/Ayuda";
import type { EstadoFormulario } from "@/lib/actions/auth";

export interface CursoParaInscribir {
  id: string;
  nombre: string;
  precio: number;
  horario: string;
  /** null = sin límite. */
  libres: number | null;
}

const campo = "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-base font-bold text-azul-oscuro shadow-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30";

/** Se toca el curso, se revisa cuánto pagará y se confirma. Nada de volver a escribir sus datos. */
export function ElegirCurso({
  accion,
  cursos,
  hoy,
  mensualidadActual,
  volver,
}: {
  accion: (prev: EstadoFormulario, f: FormData) => Promise<EstadoFormulario>;
  cursos: CursoParaInscribir[];
  hoy: string;
  /** Lo que ya paga por los cursos que está llevando (0 si no lleva ninguno). */
  mensualidadActual: number;
  volver: string;
}) {
  const { alEnviar, enProgreso, modal } = useFormularioEstable(accion);
  const [elegido, setElegido] = useState("");
  const [mensualidad, setMensualidad] = useState("");
  const [buscar, setBuscar] = useState("");
  const curso = cursos.find((c) => c.id === elegido);
  const visibles = cursos.filter((c) => c.nombre.toLowerCase().includes(buscar.trim().toLowerCase()));

  return (
    <form onSubmit={alEnviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="curso_id" value={elegido} />
      <h2 className="text-lg font-extrabold text-azul-oscuro">Toca el curso que quiere tomar</h2>
      {cursos.length > 6 && <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="🔎 Buscar curso…" aria-label="Buscar curso" className={`${campo} max-w-sm`} />}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibles.map((c) => {
          const lleno = c.libres !== null && c.libres <= 0;
          const activo = elegido === c.id;
          return (
            <button
              key={c.id}
              type="button"
              disabled={lleno}
              aria-pressed={activo}
              onClick={() => {
                setElegido(c.id);
                setMensualidad(String(mensualidadActual + c.precio));
              }}
              className={`rounded-2xl p-4 text-left transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${activo ? "bg-azul-brillante text-white shadow-xl ring-4 ring-sky-200" : "bg-white text-azul-oscuro shadow ring-1 ring-sky-100 hover:-translate-y-0.5"}`}
            >
              <p className="text-base font-extrabold leading-tight">
                {activo ? "✓ " : ""}
                {c.nombre}
              </p>
              <p className={`mt-1 text-xs font-semibold ${activo ? "text-white/90" : "text-gray-500"}`}>{c.horario || "Horario por definir"}</p>
              <p className="mt-2 flex items-center justify-between text-sm font-extrabold">
                <span>Bs. {c.precio.toFixed(0)}/mes</span>
                <span className="text-xs">{lleno ? "Lleno" : c.libres === null ? "" : `${c.libres} lugar(es)`}</span>
              </p>
            </button>
          );
        })}
      </div>
      {cursos.length === 0 && <p className="rounded-2xl bg-amber-50 p-4 text-sm font-bold text-amber-800">No hay otros cursos activos para inscribir.</p>}

      {curso && (
        <div className="entrada grid gap-4 rounded-3xl bg-white p-5 shadow-lg ring-1 ring-sky-100 sm:grid-cols-3">
          <Ayuda bloque titulo="Cuánto pagará cada mes" texto="Es lo que pagará en total por todos sus cursos. Ya viene calculado; cámbialo solo si le hacen un descuento.">
            <label className="flex flex-col gap-1 text-sm font-bold text-gray-700">
              Pagará cada mes (Bs.) ⓘ
              <input name="mensualidad" type="number" min="0" step="0.01" value={mensualidad} onChange={(e) => setMensualidad(e.target.value)} className={campo} />
              {mensualidadActual > 0 && <span className="text-xs font-semibold text-gray-500">Bs. {mensualidadActual} que ya paga + Bs. {curso.precio} de este curso.</span>}
            </label>
          </Ayuda>
          {mensualidadActual === 0 && (
            <Ayuda bloque titulo="Fecha de inicio" texto="El día en que empieza. Cada mes su mensualidad vence ese mismo día.">
              <label className="flex flex-col gap-1 text-sm font-bold text-gray-700">
                Empieza el ⓘ
                <input name="fecha_inicio" type="date" defaultValue={hoy} className={campo} />
              </label>
            </Ayuda>
          )}
          <Ayuda bloque titulo="Fecha final" texto="Opcional. Cuando termina el curso; después de esa fecha ya no se le cobra.">
            <label className="flex flex-col gap-1 text-sm font-bold text-gray-700">
              Termina el (opcional) ⓘ
              <input name="fecha_final" type="date" className={campo} />
            </label>
          </Ayuda>
        </div>
      )}

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-2xl bg-white/95 p-3 shadow-2xl ring-1 ring-black/5">
        <button type="submit" disabled={enProgreso || !curso} className="rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-8 py-3 text-base font-extrabold text-white shadow-lg active:scale-95 disabled:bg-none disabled:bg-gray-300 disabled:shadow-none">
          {enProgreso ? "Inscribiendo…" : curso ? `✔ Inscribir en ${curso.nombre}` : "Primero toca un curso"}
        </button>
        <Link href={volver} className="rounded-xl px-4 py-3 text-sm font-bold text-gray-500 hover:bg-gray-100">
          Ahora no
        </Link>
      </div>
      {modal}
    </form>
  );
}
