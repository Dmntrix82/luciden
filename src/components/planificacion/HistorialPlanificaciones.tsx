"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { actualizarPlanificacion, crearPlanificacion, eliminarPlanificacion } from "@/lib/actions/planificacion";
import { ETIQUETA_ESTADO } from "@/lib/horarios";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import type { EstadoPlanificacion } from "@/types/database";

export interface ResumenPlan {
  id: string;
  nombre: string;
  periodo: string | null;
  estado: EstadoPlanificacion;
  created_at: string;
  updated_at: string;
  aulas: number;
  cursos: number;
  clases: number;
}

const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-BO", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/La_Paz" });
const campo = "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-[15px] shadow-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30";

/** Historial: todas las planificaciones guardadas, para abrir, duplicar como base, archivar o crear una nueva. */
export function HistorialPlanificaciones({ planes, base }: { planes: ResumenPlan[]; base: string }) {
  const router = useRouter();
  const [nuevo, setNuevo] = useState<{ nombre: string; periodo: string; base: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState<string | null>(null);
  const [borrar, setBorrar] = useState<ResumenPlan | null>(null);
  const [filtro, setFiltro] = useState<"todos" | EstadoPlanificacion>("todos");

  async function crear(origen: string | null, nombre: string, periodo: string) {
    setError(null);
    setTrabajando("crear");
    const r = await crearPlanificacion({ nombre, periodo, base: origen });
    setTrabajando(null);
    if (r.error !== undefined) return setError(r.error);
    router.push(`${base}/${r.id}`);
  }

  async function cambiarEstado(p: ResumenPlan, estado: EstadoPlanificacion) {
    setTrabajando(p.id);
    const r = await actualizarPlanificacion(p.id, { estado });
    setTrabajando(null);
    if (r.error !== undefined) setError(r.error);
    else router.refresh();
  }

  async function eliminar(p: ResumenPlan) {
    setBorrar(null);
    setTrabajando(p.id);
    const r = await eliminarPlanificacion(p.id);
    setTrabajando(null);
    if (r.error !== undefined) setError(r.error);
    else router.refresh();
  }

  const visibles = planes.filter((p) => filtro === "todos" || p.estado === filtro);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por estado">
          {([["todos", "Todos"], ...Object.entries(ETIQUETA_ESTADO).map(([k, v]) => [k, v.texto])] as [string, string][]).map(([k, t]) => (
            <button key={k} type="button" aria-pressed={filtro === k} onClick={() => setFiltro(k as typeof filtro)} className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all active:scale-95 ${filtro === k ? "bg-azul-brillante text-white shadow" : "bg-white text-gray-600 ring-1 ring-sky-100 hover:bg-sky-50"}`}>
              {t}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => { setError(null); setNuevo({ nombre: "", periodo: "", base: "" }); }} className="rounded-xl bg-gradient-to-b from-violet-500 to-indigo-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-indigo-500/30 transition-all hover:-translate-y-0.5 active:scale-95">
          🧩 Nueva planificación
        </button>
      </div>

      {error && !nuevo && (
        <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 ring-1 ring-rose-200" role="alert">
          {error}
        </p>
      )}

      {visibles.length === 0 ? (
        <div className="rounded-3xl bg-white px-6 py-14 text-center shadow ring-1 ring-sky-100">
          <p className="text-5xl">🧩</p>
          <p className="mt-3 text-lg font-extrabold text-azul-oscuro">{planes.length === 0 ? "Aún no hay horarios guardados" : "No hay horarios con ese estado"}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-gray-500">Crea tu primera planificación y arma el horario arrastrando fichas, como un rompecabezas.</p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visibles.map((p) => {
            const est = ETIQUETA_ESTADO[p.estado];
            const ocupado = trabajando === p.id;
            return (
              <li key={p.id} className={`flex flex-col gap-3 rounded-3xl bg-white p-5 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100 transition-all hover:-translate-y-0.5 ${ocupado ? "opacity-60" : ""}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link href={`${base}/${p.id}`} className="block truncate text-lg font-extrabold text-azul-oscuro hover:text-azul-brillante hover:underline">
                      {p.nombre}
                    </Link>
                    <p className="truncate text-sm font-semibold text-gray-500">{p.periodo || "Sin periodo"}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${est.clase}`}>{est.texto}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    ["Aulas", p.aulas],
                    ["Cursos", p.cursos],
                    ["Clases", p.clases],
                  ].map(([t, n]) => (
                    <div key={t} className="rounded-xl bg-sky-50 py-2">
                      <p className="text-xl font-extrabold text-azul-brillante">{n}</p>
                      <p className="text-[10px] font-bold uppercase text-gray-500">{t}</p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-400">
                  Creado {fecha(p.created_at)} · Modificado {fecha(p.updated_at)}
                </p>
                <div className="mt-auto flex flex-wrap gap-2">
                  <Link href={`${base}/${p.id}`} className="flex-1 rounded-xl bg-azul-brillante px-3 py-2 text-center text-sm font-extrabold text-white shadow transition-all active:scale-95">
                    {p.estado === "archivado" ? "Ver" : "Abrir"}
                  </Link>
                  <button type="button" disabled={ocupado} onClick={() => void crear(p.id, `${p.nombre} (copia)`, p.periodo ?? "")} className="rounded-xl bg-violet-50 px-3 py-2 text-sm font-extrabold text-violet-700 transition-all hover:bg-violet-100 active:scale-95" title="Crea una copia para usarla de base. El original no se toca.">
                    📑 Duplicar
                  </button>
                  {p.estado === "archivado" ? (
                    <button type="button" disabled={ocupado} onClick={() => void cambiarEstado(p, "borrador")} className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-extrabold text-slate-700 active:scale-95">
                      Reabrir
                    </button>
                  ) : (
                    <button type="button" disabled={ocupado} onClick={() => void cambiarEstado(p, "archivado")} className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-extrabold text-slate-700 active:scale-95">
                      📦 Archivar
                    </button>
                  )}
                  {p.estado !== "vigente" && (
                    <button type="button" disabled={ocupado} onClick={() => setBorrar(p)} aria-label={`Eliminar ${p.nombre}`} className="rounded-xl px-2.5 py-2 text-sm hover:bg-rose-100">
                      🗑
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {nuevo && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center overflow-y-auto bg-azul-oscuro/60 p-4 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" aria-label="Nueva planificación" className="popup-entrar my-auto w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="hero-fondo relative px-5 py-4 text-white">
              <h2 className="text-lg font-extrabold">Nueva planificación</h2>
              <p className="text-sm text-white/75">Empieza de cero o a partir de un horario anterior.</p>
            </div>
            <div className="flex flex-col gap-3.5 p-5">
              <label className="flex flex-col gap-1.5 text-sm font-bold text-gray-700">
                Nombre
                <input autoFocus className={campo} value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} placeholder="Ej. Horario de vacaciones 2027" />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-bold text-gray-700">
                Periodo <span className="-mt-1 text-[11px] font-semibold text-gray-400">Opcional</span>
                <input className={campo} value={nuevo.periodo} onChange={(e) => setNuevo({ ...nuevo, periodo: e.target.value })} placeholder="Ej. Julio – Agosto 2027" />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-bold text-gray-700">
                Usar como base
                <select className={campo} value={nuevo.base} onChange={(e) => setNuevo({ ...nuevo, base: e.target.value })}>
                  <option value="">Empezar en blanco (Aula 1, Laboratorio, Aula 2)</option>
                  {planes.map((p) => (
                    <option key={p.id} value={p.id}>
                      Copiar «{p.nombre}»
                    </option>
                  ))}
                </select>
              </label>
              {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700 ring-1 ring-rose-200" role="alert">{error}</p>}
              <div className="flex gap-3">
                <button type="button" onClick={() => setNuevo(null)} className="rounded-xl px-5 py-3 text-sm font-bold text-gray-500 hover:bg-gray-100 active:scale-95">
                  Cancelar
                </button>
                <button type="button" disabled={trabajando === "crear" || nuevo.nombre.trim().length < 2} onClick={() => void crear(nuevo.base || null, nuevo.nombre, nuevo.periodo)} className="flex-1 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 py-3 text-base font-extrabold text-white shadow-lg shadow-emerald-500/30 active:scale-[0.98] disabled:bg-none disabled:bg-gray-300 disabled:shadow-none">
                  {trabajando === "crear" ? "Creando…" : "Crear y abrir"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ModalConfirmacion
        abierto={!!borrar}
        titulo="Eliminar planificación"
        mensaje={borrar ? `¿Eliminar «${borrar.nombre}» para siempre? Si solo quieres guardarla sin usarla, mejor archívala.` : ""}
        textoConfirmar="Sí, eliminar"
        onConfirmar={() => borrar && void eliminar(borrar)}
        onCancelar={() => setBorrar(null)}
      />
    </div>
  );
}
