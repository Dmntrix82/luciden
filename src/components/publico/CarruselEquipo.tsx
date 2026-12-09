"use client";

import Image from "next/image";
import { useState } from "react";
import type { MiembroEquipo } from "@/lib/equipo-publico";
import { iniciales } from "@/lib/equipo-publico";
import { gradienteDe } from "@/lib/publico-util";
import { DIAS_SEMANA } from "@/lib/dias-semana";
import { Modal } from "@/components/publico/Modal";
import { Carrusel } from "@/components/publico/Carrusel";
import { LapizMiembro } from "@/components/publico/EdicionEquipo";
import { IconoLibro, IconoReloj, IconoSello, IconoUbicacion } from "@/components/ui/IconosEducativos";

function Avatar({ m, className = "h-24 w-24 text-3xl" }: { m: MiembroEquipo; className?: string }) {
  return m.foto_url ? (
    <Image src={m.foto_url} alt={m.nombre} width={160} height={160} className={`rounded-full object-cover ring-4 ring-white ${className}`} unoptimized />
  ) : (
    <span
      className={`grid place-items-center rounded-full bg-gradient-to-br font-extrabold text-white shadow-lg ring-4 ring-white ${gradienteDe(m.nombre)} ${className}`}
    >
      {iniciales(m.nombre)}
    </span>
  );
}

/** Carrusel infinito de docentes: se detiene al pasar el cursor y la ficha se agranda. */
export function CarruselEquipo({ docentes }: { docentes: MiembroEquipo[] }) {
  const [abierto, setAbierto] = useState<MiembroEquipo | null>(null);
  if (docentes.length === 0) return null;
  const lista = docentes.length >= 6 ? docentes : Array.from({ length: Math.ceil(6 / docentes.length) }, () => docentes).flat();

  const copia = (oculta: boolean) => (
    <div className="flex shrink-0 gap-6 pr-6" aria-hidden={oculta || undefined}>
      {lista.map((d, i) => (
        <div key={`${d.id}-${i}${oculta ? "-b" : ""}`} data-carrusel-item className="relative shrink-0">
        {!oculta && <LapizMiembro m={d} className="right-2 top-2" />}
        <button
          type="button"
          tabIndex={oculta ? -1 : 0}
          onClick={() => setAbierto(d)}
          className="carta-docente flex h-72 w-60 shrink-0 cursor-pointer flex-col items-center rounded-3xl border border-azul-medio/10 bg-white p-6 text-center shadow-lg shadow-azul-medio/10"
        >
          <Avatar m={d} />
          <h3 className="mt-4 line-clamp-2 text-base font-extrabold leading-tight text-azul-oscuro">{d.nombre}</h3>
          <p className="mt-1 text-sm font-semibold text-azul-brillante">{d.cargo}</p>
          <p className="mt-1 line-clamp-2 text-xs text-gray-500">{d.especialidad}</p>
          <span className="mt-auto rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
            {d.experiencia_anios ?? 0} años de experiencia
          </span>
        </button>
        </div>
      ))}
    </div>
  );

  return (
    <>
      <Carrusel copia={copia} nombre="Docentes" velocidad={35} />
      <Modal abierto={!!abierto} alCerrar={() => setAbierto(null)} etiqueta={abierto ? `Docente ${abierto.nombre}` : "Docente"}>
        {abierto && <FichaDocente m={abierto} />}
      </Modal>
    </>
  );
}

function FichaDocente({ m }: { m: MiembroEquipo }) {
  return (
    <div>
      <div className={`relative overflow-hidden bg-gradient-to-br px-6 pb-14 pt-10 text-white ${gradienteDe(m.nombre)}`}>
        <div className="hero-puntos pointer-events-none absolute inset-0" />
        <div className="relative flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <Avatar m={m} className="h-28 w-28 text-4xl" />
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-white/80">{m.cargo}</p>
            <h2 className="text-2xl font-extrabold sm:text-3xl">{m.nombre}</h2>
            {m.especialidad && <p className="mt-1 text-white/90">{m.especialidad}</p>}
          </div>
        </div>
      </div>

      <div className="-mt-8 flex flex-col gap-6 p-5 sm:p-7">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white p-4 text-center shadow-lg">
            <p className="text-3xl font-extrabold text-azul-brillante">{m.experiencia_anios ?? "—"}</p>
            <p className="text-xs font-bold uppercase text-gray-400">años de experiencia</p>
          </div>
          <div className="rounded-2xl bg-white p-4 text-center shadow-lg">
            <p className="text-3xl font-extrabold text-emerald-500">{m.cursos.length}</p>
            <p className="text-xs font-bold uppercase text-gray-400">{m.cursos.length === 1 ? "curso a cargo" : "cursos a cargo"}</p>
          </div>
        </div>

        {m.biografia && (
          <div>
            <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-azul-oscuro">
              <IconoSello className="h-4 w-4 text-azul-brillante" /> Quién es
            </h3>
            <p className="mt-2 leading-relaxed text-gray-700">{m.biografia}</p>
          </div>
        )}

        <div>
          <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-azul-oscuro">
            <IconoLibro className="h-4 w-4 text-azul-brillante" /> Materias que dicta
          </h3>
          {m.cursos.length === 0 ? (
            <p className="mt-2 text-sm text-gray-500">Por el momento no tiene cursos asignados.</p>
          ) : (
            <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {m.cursos.map((c) => (
                <li key={c.id} className="overflow-hidden rounded-2xl border border-slate-100 shadow-md">
                  <div className={`relative h-24 bg-gradient-to-br ${gradienteDe(c.nombre)}`}>
                    {c.imagen_url && <Image src={c.imagen_url} alt="" fill className="object-cover" unoptimized loading="lazy" />}
                  </div>
                  <div className="p-3">
                    <p className="font-bold text-azul-oscuro">{c.nombre}</p>
                    <ul className="mt-2 flex flex-col gap-1 text-xs text-gray-600">
                      {c.horarios.map((h) => (
                        <li key={h.dia} className="flex items-center gap-1.5">
                          <IconoReloj className="h-3.5 w-3.5 shrink-0 text-azul-medio" />
                          <span className="font-semibold">{DIAS_SEMANA.find((d) => d.valor === h.dia)?.etiqueta}</span>
                          <span className="font-mono">
                            {h.inicio.slice(0, 5)}–{h.fin.slice(0, 5)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {c.aula && (
                      <p className="mt-2 flex items-center gap-1.5 text-xs text-gray-500">
                        <IconoUbicacion className="h-3.5 w-3.5" /> {c.aula}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
