"use client";

import Image from "next/image";
import type { CursoConHorario } from "@/lib/cursos-publico";
import { formatearFecha } from "@/lib/fecha";
import { IconoBirrete, IconoCalendario, IconoFlecha, IconoReloj, IconoUsuarios } from "@/components/ui/IconosEducativos";
import { estadoCupos, etiquetaEdad, gradienteDe } from "@/lib/publico-util";

export function TarjetaCurso({ curso, alAbrir }: { curso: CursoConHorario; alAbrir: (c: CursoConHorario) => void }) {
  const cupos = estadoCupos(curso);
  const edad = etiquetaEdad(curso.edad_minima, curso.edad_maxima);

  return (
    <button
      type="button"
      onClick={() => alAbrir(curso)}
      className="tarjeta-elevada group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-azul-medio/10 bg-white text-left shadow-md shadow-azul-medio/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul-brillante"
    >
      <div className={`imagen-zoom relative h-44 w-full shrink-0 overflow-hidden bg-gradient-to-br ${gradienteDe(curso.nombre)}`}>
        {curso.imagen_url ? (
          <Image src={curso.imagen_url} alt="" fill className="object-cover" unoptimized loading="lazy" />
        ) : (
          <div className="flex h-full items-center justify-center text-white/70">
            <IconoBirrete className="h-16 w-16" />
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/40 to-transparent" />
        <span className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold shadow-md ${cupos.estilo}`}>{cupos.texto}</span>
        {edad && (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-azul-oscuro shadow">
            <IconoUsuarios className="h-3.5 w-3.5" /> {edad}
          </span>
        )}
        {curso.turnos.length > 0 && (
          <span className="absolute bottom-3 right-3 rounded-full bg-amber-300 px-3 py-1 text-xs font-bold text-azul-oscuro shadow">
            {curso.turnos.join(" y ")}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="text-lg font-bold text-azul-oscuro transition-colors group-hover:text-azul-brillante">{curso.nombre}</h3>
        {curso.informacion && <p className="line-clamp-2 text-sm leading-relaxed text-gray-600">{curso.informacion}</p>}

        <div className="mt-auto flex flex-col gap-1.5 border-t border-gray-100 pt-3 text-sm text-gray-600">
          {curso.horarioFormateado && (
            <span className="flex items-start gap-2 font-medium text-azul-medio">
              <IconoReloj className="mt-0.5 h-4 w-4 shrink-0" /> {curso.horarioFormateado}
            </span>
          )}
          {curso.fecha_inicio_clases && (
            <span className="flex items-center gap-2">
              <IconoCalendario className="h-4 w-4 shrink-0" /> Inicia {formatearFecha(curso.fecha_inicio_clases)}
            </span>
          )}
          <div className="mt-1 flex items-center justify-between">
            {curso.precio_mensual !== null ? (
              <span className="text-lg font-extrabold text-azul-oscuro">
                Bs. {Number(curso.precio_mensual).toFixed(0)}
                <span className="text-xs font-medium text-gray-500"> /mes</span>
              </span>
            ) : (
              <span />
            )}
            <span className="inline-flex items-center gap-1 text-sm font-bold text-azul-brillante transition-transform group-hover:translate-x-1">
              Ver detalle <IconoFlecha />
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}
