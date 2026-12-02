"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { PALETA, colorLibre, formatoHora, parseHora, textoDuracion } from "@/lib/horarios";
import { FichaPuzzle } from "@/components/planificacion/FichaPuzzle";
import type { HorarioCurso } from "@/types/database";

export interface DatosCursoPlan {
  nombre: string;
  duracion_min: number;
  /** Solo al editar una ficha colocada en el horario. */
  inicio_min?: number;
  color: string;
  grupo: string;
  docente_id: string | null;
}

const clase =
  "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-[15px] text-gray-900 shadow-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30";

/** Ventana para agregar o editar un curso de la planificación (nombre, duración, color, grupo y docente). */
export function FormularioCursoPlan({
  inicial,
  duracionInicial,
  inicioInicial,
  soloEstaFicha = false,
  cursos,
  docentes,
  guardando,
  error,
  alGuardar,
  alCerrar,
}: {
  /** Curso que se edita (o null para uno nuevo). */
  inicial: HorarioCurso | null;
  /** Duración con la que abre (la de una ficha concreta del horario). */
  duracionInicial?: number;
  /** Hora de inicio (minutos) de la ficha colocada que se edita. */
  inicioInicial?: number;
  /** Si es true, el cambio de duración solo afecta a la ficha tocada. */
  soloEstaFicha?: boolean;
  /** Todos los cursos de la planificación (para saber qué colores ya están usados). */
  cursos: HorarioCurso[];
  docentes: { id: string; nombre: string }[];
  guardando: boolean;
  error: string | null;
  alGuardar: (datos: DatosCursoPlan) => void;
  alCerrar: () => void;
}) {
  const usados = new Map(cursos.filter((c) => c.id !== inicial?.id).map((c) => [c.color.toLowerCase(), c.nombre]));
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [grupo, setGrupo] = useState(inicial?.grupo ?? "");
  const [horas, setHoras] = useState(String(Math.floor((duracionInicial ?? inicial?.duracion_min ?? 120) / 60)));
  const [minutos, setMinutos] = useState(String((duracionInicial ?? inicial?.duracion_min ?? 120) % 60));
  const [color, setColor] = useState(inicial?.color ?? colorLibre(cursos.map((c) => c.color)) ?? PALETA[0].hex);
  const [inicio, setInicio] = useState(inicioInicial !== undefined ? formatoHora(inicioInicial) : "");
  const [docente, setDocente] = useState(inicial?.docente_id ?? "");

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && alCerrar();
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [alCerrar]);

  const duracion = Math.max(0, Number(horas) || 0) * 60 + Math.max(0, Number(minutos) || 0);
  const colorUsado = usados.get(color.toLowerCase());

  return createPortal(
    <div className="fixed inset-0 z-[300] flex items-center justify-center overflow-y-auto bg-azul-oscuro/60 p-4 backdrop-blur-sm" role="presentation">
      <div role="dialog" aria-modal="true" aria-label={inicial ? "Editar curso" : "Agregar curso"} className="popup-entrar my-auto w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="hero-fondo relative px-5 py-4 text-white">
          <div className="hero-puntos pointer-events-none absolute inset-0 opacity-60" />
          <h2 className="relative text-lg font-extrabold">{inicial ? "Editar curso" : "Agregar curso a la planificación"}</h2>
          <p className="relative text-sm text-white/75">Cada curso tiene su color: así lo reconoces en la lista, en el horario y en el PDF.</p>
        </div>

        <div className="flex flex-col gap-4 p-5">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-bold text-gray-700">Nombre del curso</span>
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Nivelación" className={clase} autoFocus />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="flex items-center gap-2 text-sm font-bold text-gray-700">
              Grupo o nivel <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase text-gray-400">Opcional</span>
            </span>
            <input value={grupo} onChange={(e) => setGrupo(e.target.value)} placeholder="Ej. 4to, 5to y 6to de secundaria" className={clase} />
          </label>

          {inicioInicial !== undefined && (
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-bold text-gray-700">Hora de inicio de esta ficha</span>
              <input type="time" step={900} value={inicio} onChange={(e) => setInicio(e.target.value)} className={`${clase} !w-40`} />
            </label>
          )}

          <div>
            <p className="mb-1.5 text-sm font-bold text-gray-700">{soloEstaFicha ? "Duración de ESTA ficha (las demás no cambian)" : "Duración de cada clase"}</p>
            <div className="flex items-center gap-2">
              <input type="number" min={0} max={12} inputMode="numeric" value={horas} onChange={(e) => setHoras(e.target.value)} className={`${clase} !w-20 text-center`} aria-label="Horas" />
              <span className="text-sm font-semibold text-gray-600">h</span>
              <select value={minutos} onChange={(e) => setMinutos(e.target.value)} className={`${clase} !w-24`} aria-label="Minutos">
                {[0, 15, 30, 45].map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </select>
              <span className="ml-2 rounded-full bg-sky-50 px-3 py-1 text-sm font-bold text-azul-brillante">{duracion >= 15 ? textoDuracion(duracion) : "—"}</span>
            </div>
          </div>

          <div>
            <p className="mb-1.5 flex items-center justify-between text-sm font-bold text-gray-700">
              Color del curso
              {colorUsado && <span className="text-xs font-bold text-rose-600">Ya lo usa «{colorUsado}»</span>}
            </p>
            <div className="grid grid-cols-8 gap-1.5">
              {PALETA.map((p) => {
                const ocupadoPor = usados.get(p.hex.toLowerCase());
                return (
                  <button
                    key={p.hex}
                    type="button"
                    disabled={!!ocupadoPor}
                    onClick={() => setColor(p.hex)}
                    aria-label={`${p.nombre}${ocupadoPor ? ` (usado por ${ocupadoPor})` : ""}`}
                    title={ocupadoPor ? `${p.nombre}: ya lo usa «${ocupadoPor}»` : p.nombre}
                    className={`relative grid h-9 w-9 place-items-center rounded-full transition-all active:scale-90 ${
                      ocupadoPor ? "cursor-not-allowed opacity-25" : "hover:scale-110"
                    } ${color.toLowerCase() === p.hex ? "ring-4 ring-azul-brillante/50 ring-offset-2" : ""}`}
                    style={{ background: p.hex }}
                  >
                    {color.toLowerCase() === p.hex && <span className="text-sm font-extrabold text-white drop-shadow">✓</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="flex items-center gap-2 text-sm font-bold text-gray-700">
              Docente <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase text-gray-400">Opcional</span>
            </span>
            <select value={docente} onChange={(e) => setDocente(e.target.value)} className={clase}>
              <option value="">Sin asignar</option>
              {docentes.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nombre}
                </option>
              ))}
            </select>
            <span className="text-xs text-gray-500">Con docente asignado, el sistema avisa si le pones dos clases a la misma hora.</span>
          </label>

          <div className="flex items-center justify-center rounded-2xl bg-slate-50 py-4">
            <FichaPuzzle color={color} className="w-44 px-3 py-2.5 text-center">
              <p className="text-sm font-extrabold leading-tight">{nombre || "Nombre del curso"}</p>
              {grupo && <p className="text-xs font-semibold opacity-80">{grupo}</p>}
              <p className="mt-0.5 text-xs font-bold opacity-80">{duracion >= 15 ? textoDuracion(duracion) : "—"}</p>
            </FichaPuzzle>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700 ring-1 ring-rose-200" role="alert">
              {error}
            </p>
          )}

          <div className="flex gap-3">
            <button type="button" onClick={alCerrar} className="rounded-xl px-5 py-3 text-sm font-bold text-gray-500 transition-all hover:bg-gray-100 active:scale-95">
              Cancelar
            </button>
            <button
              type="button"
              disabled={guardando || !nombre.trim() || duracion < 15 || !!colorUsado}
              onClick={() => alGuardar({ nombre, duracion_min: duracion, inicio_min: inicioInicial !== undefined ? (parseHora(inicio) ?? inicioInicial) : undefined, color, grupo, docente_id: docente || null })}
              className="flex-1 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 py-3 text-base font-extrabold text-white shadow-lg shadow-emerald-500/30 transition-all hover:-translate-y-0.5 active:scale-[0.98] disabled:bg-none disabled:bg-gray-300 disabled:shadow-none"
            >
              {guardando ? "Guardando…" : inicial ? "💾 Guardar cambios" : "➕ Agregar curso"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
