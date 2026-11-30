"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { CursoConHorario } from "@/lib/cursos-publico";
import { estadoCupos, gradienteDe } from "@/lib/publico-util";
import { ModalCurso } from "@/components/publico/ModalCurso";
import { useModoEdicion } from "@/components/publico/EdicionSitio";
import { IconoBirrete, IconoFlecha } from "@/components/ui/IconosEducativos";

/** A dónde lleva el lápiz de «editar curso» según el panel desde el que se entró. */
function rutaEditar(desde: string | null, id: string) {
  if (desde === "admin") return `/admin-db/cursos/${id}`;
  if (desde === "direccion") return "/admin-contenido/cursos";
  return `/secretaria/cursos/${id}/editar`;
}

/**
 * Carrusel grande de cursos: gira solo y se detiene al pasar el cursor.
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
          <div key={`${c.id}-${i}${oculta ? "-b" : ""}`} className="relative shrink-0">
            <button
              type="button"
              tabIndex={oculta ? -1 : 0}
              onClick={() => setAbierto(c)}
              className="carta-docente group relative block h-[26rem] w-[17.5rem] cursor-pointer overflow-hidden rounded-3xl bg-white text-left shadow-xl shadow-azul-medio/20 ring-1 ring-azul-medio/10 sm:h-[30rem] sm:w-[20rem]"
            >
              <div className={`absolute inset-0 bg-gradient-to-br ${gradienteDe(c.nombre)}`}>
                {c.imagen_url ? (
                  <Image src={c.imagen_url} alt="" fill sizes="320px" className="object-cover transition-transform duration-500 group-hover:scale-105" unoptimized loading="lazy" />
                ) : (
                  <div className="flex h-full items-center justify-center text-white/70">
                    <IconoBirrete className="h-24 w-24" />
                  </div>
                )}
              </div>
              <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-azul-oscuro via-azul-oscuro/80 to-transparent" />
              <span className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold shadow-md ${cupos.estilo}`}>{cupos.texto}</span>
              <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 p-5 text-white">
                <h3 className="line-clamp-2 text-xl font-extrabold leading-tight drop-shadow">{c.nombre}</h3>
                {c.turnos.length > 0 && <p className="text-sm font-semibold text-amber-300">Turno {c.turnos.join(" y ").toLowerCase()}</p>}
                <div className="mt-1 flex items-center justify-between">
                  {c.precio_mensual !== null ? (
                    <span className="text-lg font-extrabold">
                      Bs. {Number(c.precio_mensual).toFixed(0)}
                      <span className="text-xs font-medium text-white/70"> /mes</span>
                    </span>
                  ) : (
                    <span />
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-sm font-bold ring-1 ring-white/30 backdrop-blur transition-transform group-hover:translate-x-1">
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
      <div className="marquee">
        <div className="marquee-pista" style={{ animationDuration: `${Math.max(base.length * 8, 48)}s` }}>
          {copia(false)}
          {copia(true)}
        </div>
      </div>
      <ModalCurso curso={abierto} whatsapp={whatsapp} alCerrar={() => setAbierto(null)} />
    </>
  );
}
