"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { guardarHorariosDocente } from "@/lib/actions/horarios-docente";
import { DIAS_SEMANA } from "@/lib/dias-semana";

export interface ClaseDocente {
  id: string;
  dia: number;
  inicio: string;
  fin: string;
}
export interface CursoDocente {
  id: string;
  nombre: string;
  activo: boolean;
  clases: ClaseDocente[];
}

type Horas = Record<string, { inicio: string; fin: string }>;
const originales = (cursos: CursoDocente[]): Horas => Object.fromEntries(cursos.flatMap((c) => c.clases.map((h) => [h.id, { inicio: h.inicio, fin: h.fin }])));
const campo = "rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-base font-bold text-azul-oscuro focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30";

/** Botón «Ver horarios»: sus materias, qué días y de qué hora a qué hora, y permite cambiar las horas. */
export function HorariosDocente({ docenteId, nombre, cursos }: { docenteId: string; nombre: string; cursos: CursoDocente[] }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [horas, setHoras] = useState<Horas>({});
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(null);
  const [guardando, iniciar] = useTransition();

  const antes = originales(cursos);
  const cambios = Object.entries(horas)
    .filter(([id, h]) => antes[id] && (antes[id].inicio !== h.inicio || antes[id].fin !== h.fin))
    .map(([id, h]) => ({ id, ...h }));

  function abrir() {
    setHoras(originales(cursos));
    setAviso(null);
    setAbierto(true);
  }

  function guardar() {
    iniciar(async () => {
      try {
        const r = await guardarHorariosDocente(docenteId, cambios);
        if (r.error) return setAviso({ texto: r.error, error: true });
        setAviso({ texto: "✓ Horarios guardados.", error: false });
        router.refresh();
      } catch {
        setAviso({ texto: "No se pudo guardar. Revisa tu internet.", error: true });
      }
    });
  }

  return (
    <>
      <button type="button" onClick={abrir} className="rounded-xl bg-violet-600 px-3 py-2 text-xs font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:scale-95">
        🗓 Ver horarios
      </button>

      {abierto &&
        createPortal(
          <div className="fixed inset-0 z-[300] flex items-center justify-center bg-azul-oscuro/60 p-4 backdrop-blur-sm">
            <div role="dialog" aria-modal="true" aria-label={`Horarios de ${nombre}`} className="popup-entrar flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
              <div className="hero-fondo shrink-0 px-5 py-4 text-white">
                <p className="text-xs font-bold uppercase tracking-widest text-white/70">Materias y horarios</p>
                <h2 className="text-lg font-extrabold">{nombre}</h2>
              </div>

              <div className="flex min-h-0 flex-col gap-3 overflow-y-auto p-5">
                {cursos.length === 0 && <p className="rounded-xl bg-sky-50 px-4 py-6 text-center text-sm font-bold text-azul-oscuro">No tiene cursos asignados. Asígnale uno en «Cursos».</p>}
                {cursos.map((c) => (
                  <section key={c.id} className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-extrabold text-azul-oscuro">
                        📚 {c.nombre}
                        {!c.activo && <span className="ml-2 text-xs font-bold text-gray-500">(inactivo)</span>}
                      </h3>
                      <Link href={`/secretaria/cursos/${c.id}/editar`} className="text-xs font-bold text-azul-brillante hover:underline">
                        Cambiar días
                      </Link>
                    </div>
                    {c.clases.length === 0 && <p className="text-sm text-gray-500">Sin días ni horas. Tócale «Cambiar días» para ponerlos.</p>}
                    <ul className="flex flex-col gap-2">
                      {c.clases.map((h) => (
                        <li key={h.id} className="grid grid-cols-[5.5rem_1fr_1fr] items-end gap-2">
                          <span className="pb-2 text-sm font-extrabold text-gray-700">{DIAS_SEMANA.find((d) => d.valor === h.dia)?.etiqueta}</span>
                          {(["inicio", "fin"] as const).map((k) => (
                            <label key={k} className="flex flex-col text-[11px] font-bold uppercase text-gray-500">
                              {k === "inicio" ? "Entrada" : "Salida"}
                              <input
                                type="time"
                                value={horas[h.id]?.[k] ?? ""}
                                onChange={(e) => {
                                  setHoras((v) => ({ ...v, [h.id]: { ...v[h.id], [k]: e.target.value } }));
                                  setAviso(null);
                                }}
                                className={campo}
                              />
                            </label>
                          ))}
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>

              <div className="shrink-0 border-t border-gray-100 p-4">
                {aviso && (
                  <p className={`mb-2 rounded-xl px-3 py-2 text-sm font-bold ${aviso.error ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`} role="status">
                    {aviso.texto}
                  </p>
                )}
                {cambios.length > 0 ? (
                  <>
                    <p className="mb-2 text-xs text-gray-500">El nuevo horario también se ve en la página pública. Las asistencias ya marcadas no cambian.</p>
                    <div className="flex gap-3">
                      <button type="button" onClick={() => setHoras(originales(cursos))} disabled={guardando} className="rounded-xl px-5 py-3 text-sm font-bold text-gray-600 ring-1 ring-gray-300 hover:bg-gray-100">
                        Cancelar
                      </button>
                      <button type="button" onClick={guardar} disabled={guardando} className="flex-1 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 py-3 font-extrabold text-white shadow-lg disabled:opacity-60">
                        {guardando ? "Guardando…" : "💾 Guardar"}
                      </button>
                    </div>
                  </>
                ) : (
                  <button type="button" onClick={() => setAbierto(false)} className="w-full rounded-xl bg-azul-brillante py-3 font-extrabold text-white shadow active:scale-[0.98]">
                    Cerrar
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
