"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { CursoConHorario } from "@/lib/cursos-publico";
import { estadoCupos, gradienteDe } from "@/lib/publico-util";
import { Carrusel } from "@/components/publico/Carrusel";
import { ModalCurso } from "@/components/publico/ModalCurso";
import { useModoEdicion } from "@/components/publico/EdicionSitio";
import { IconoBirrete, IconoFlecha } from "@/components/ui/IconosEducativos";

/** A dónde lleva el lápiz de «editar curso» según el panel desde el que se entró. */
function rutaEditar(desde: string | null, id: string) {
  if (desde === "admin") return `/admin-db/cursos/${id}`;
  return `/secretaria/cursos/${id}/editar`;
}

/**
 * Carrusel grande de cursos: gira solo, tiene flechas y se detiene al pasar el cursor.
 * Cada tarjeta muestra el afiche del curso; al tocarla se abre el detalle completo.
 */
export function CarruselCursos({ cursos, whatsapp }: { cursos: CursoConHorario[]; whatsapp: string }) {
  const [abierto, setAbierto] = useState<CursoConHorario | null>(null);
  const { activo, desde } = useModoEdicion();
  if (cursos.length === 0) return null;

  // Si hay pocos cursos se repiten para que el carrusel nunca quede con huecos
  const base = cursos.length >= 6 ? cursos : Array.from({ length: Math.ceil(6 / cursos.length) }, () => cursos).flat();

  const copia = (oculta: boolean) => (
    <div className="flex shrink-0 gap-7 pr-7" aria-hidden={oculta || undefined}>
      {base.map((c, i) => {
        const cupos = estadoCupos(c);
        return (
          <div key={`${c.id}-${i}${oculta ? "-b" : ""}`} data-carrusel-item className="relative shrink-0">
            <button
              type="button"
              tabIndex={oculta ? -1 : 0}
              onClick={() => setAbierto(c)}
              className="tarjeta-elevada group flex h-full w-[17.5rem] cursor-pointer flex-col overflow-hidden rounded-3xl bg-white text-left shadow-xl shadow-azul-medio/20 ring-1 ring-azul-medio/10 sm:w-[20rem]"
            >
              {/* Proporción de los afiches del instituto (4:5): la imagen se ve entera y sin sombras encima */}
              <div className={`relative aspect-[4/5] w-full shrink-0 ${c.imagen_url ? "bg-white" : `bg-gradient-to-br ${gradienteDe(c.nombre)}`}`}>
                {c.imagen_url ? (
                  <Image src={c.imagen_url} alt={`Afiche de ${c.nombre}`} fill sizes="320px" className="object-contain" unoptimized loading="lazy" />
                ) : (
                  <div className="flex h-full items-center justify-center text-white/70">
                    <IconoBirrete className="h-24 w-24" />
                  </div>
                )}
              </div>
              <div className="flex flex-1 flex-col gap-1.5 border-t border-slate-100 p-4">
                <span className={`w-fit rounded-full px-3 py-1 text-xs font-bold ${cupos.estilo}`}>{cupos.texto}</span>
                <h3 className="line-clamp-2 text-lg font-extrabold leading-tight text-azul-oscuro">{c.nombre}</h3>
                {c.turnos.length > 0 && <p className="text-sm font-semibold text-azul-medio">Turno {c.turnos.join(" y ").toLowerCase()}</p>}
                <div className="mt-auto flex items-center justify-between pt-1">
                  {c.precio_mensual !== null ? (
                    <span className="text-lg font-extrabold text-azul-oscuro">
                      Bs. {Number(c.precio_mensual).toFixed(0)}
                      <span className="text-xs font-medium text-gray-500"> /mes</span>
                    </span>
                  ) : (
                    <span />
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-azul-brillante px-3 py-1.5 text-sm font-bold text-white transition-transform group-hover:translate-x-1">
                    Ver detalle <IconoFlecha />
                  </span>
                </div>
              </div>
            </button>
            {activo && !oculta && (
              <Link
                href={rutaEditar(desde, c.id)}
                className="absolute -right-2 -top-3 z-30 grid h-9 w-9 place-items-center rounded-full bg-amber-400 text-base text-azul-oscuro shadow-lg ring-2 ring-white transition-transform hover:scale-110"
                aria-label={`Editar el curso ${c.nombre}`}
                title={`Editar el curso ${c.nombre} (cupos, precio, horario, afiche…)`}
              >
                ✏️
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      <Carrusel copia={copia} nombre="Cursos" velocidad={40} />
      <ModalCurso curso={abierto} whatsapp={whatsapp} alCerrar={() => setAbierto(null)} />
    </>
  );
}
