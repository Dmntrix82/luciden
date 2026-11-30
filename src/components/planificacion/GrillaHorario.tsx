"use client";

import type { PointerEvent as EventoPuntero, RefObject } from "react";
import { GRILLA_FIN, GRILLA_INICIO, PX_POR_MIN, bordeFicha, fondoFicha, formatoHora } from "@/lib/horarios";
import { FichaPuzzle } from "@/components/planificacion/FichaPuzzle";
import type { HorarioBloque, HorarioCurso } from "@/types/database";

export interface ColumnaGrilla {
  clave: string;
  etiqueta: string;
  sub?: string;
  dia: number;
  aulaId: string;
}

export interface PrevioArrastre {
  clave: string;
  inicio: number;
  choque: boolean;
  duracion: number;
  color: string;
}

const ALTO = (GRILLA_FIN - GRILLA_INICIO) * PX_POR_MIN;
const HORAS = Array.from({ length: (GRILLA_FIN - GRILLA_INICIO) / 60 + 1 }, (_, i) => GRILLA_INICIO / 60 + i);

/**
 * Calendario semanal (o por día) con las horas a la izquierda. Cada ficha mide lo que dura su curso:
 * 1 hora = 66 px, 2 horas = 132 px, etc. Muestra la hora de inicio arriba y la de fin abajo.
 */
export function GrillaHorario({
  contenedor,
  columnas,
  bloques,
  cursos,
  seleccionado,
  previo,
  conAviso,
  puedeEditar,
  hayFichaEnMano,
  alPresionarBloque,
  alTocarColumna,
}: {
  contenedor: RefObject<HTMLDivElement | null>;
  columnas: ColumnaGrilla[];
  bloques: HorarioBloque[];
  cursos: Map<string, HorarioCurso>;
  seleccionado: string | null;
  previo: PrevioArrastre | null;
  /** Bloques con aviso (docente en dos aulas a la vez). */
  conAviso: Set<string>;
  puedeEditar: boolean;
  hayFichaEnMano: boolean;
  alPresionarBloque: (e: EventoPuntero<HTMLDivElement>, b: HorarioBloque) => void;
  alTocarColumna: (clientY: number, col: ColumnaGrilla, rectTop: number) => void;
}) {
  const lineas = `repeating-linear-gradient(to bottom, #cbd5e1 0, #cbd5e1 1px, transparent 1px, transparent ${60 * PX_POR_MIN}px), repeating-linear-gradient(to bottom, transparent 0, transparent ${30 * PX_POR_MIN - 1}px, #e8eef5 ${30 * PX_POR_MIN - 1}px, #e8eef5 ${30 * PX_POR_MIN}px)`;

  return (
    <div ref={contenedor} className="relative max-h-[78dvh] overflow-auto rounded-3xl bg-white shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100">
      <div className="grid min-w-max" style={{ gridTemplateColumns: `3.5rem repeat(${columnas.length}, minmax(7.75rem, 1fr))` }}>
        {/* Encabezado */}
        <div className="sticky left-0 top-0 z-40 border-b border-r border-sky-100 bg-sky-50" />
        {columnas.map((c) => (
          <div key={c.clave} className="sticky top-0 z-30 border-b border-sky-100 bg-gradient-to-b from-sky-50 to-white px-1 py-2.5 text-center">
            <p className="text-sm font-extrabold text-azul-oscuro">{c.etiqueta}</p>
            {c.sub && <p className="text-[11px] font-semibold text-gray-400">{c.sub}</p>}
          </div>
        ))}

        {/* Horas */}
        <div className="sticky left-0 z-20 border-r border-sky-100 bg-sky-50/95" style={{ height: ALTO }}>
          {HORAS.map((h) => (
            <span key={h} className="absolute right-1.5 -translate-y-1/2 text-[11px] font-bold text-gray-500" style={{ top: (h * 60 - GRILLA_INICIO) * PX_POR_MIN }}>
              {formatoHora(h * 60)}
            </span>
          ))}
        </div>

        {/* Columnas */}
        {columnas.map((col) => {
          const propios = bloques.filter((b) => b.dia === col.dia && b.aula_id === col.aulaId);
          return (
            <div
              key={col.clave}
              data-columna={col.clave}
              data-dia={col.dia}
              data-aula={col.aulaId}
              className={`relative border-l border-slate-100 ${hayFichaEnMano ? "cursor-copy bg-sky-50/40" : ""}`}
              style={{ height: ALTO, backgroundImage: lineas }}
              onClick={(e) => alTocarColumna(e.clientY, col, e.currentTarget.getBoundingClientRect().top)}
            >
              {propios.map((b) => {
                const curso = cursos.get(b.curso_id);
                if (!curso) return null;
                const alto = curso.duracion_min * PX_POR_MIN;
                const compacto = alto < 58;
                const esTemporal = b.id.startsWith("tmp-");
                const aviso = conAviso.has(b.id);
                return (
                  <div
                    key={b.id}
                    data-bloque={b.id}
                    onPointerDown={(e) => !esTemporal && alPresionarBloque(e, b)}
                    onClick={(e) => e.stopPropagation()}
                    className={`absolute inset-x-1 z-10 select-none ${puedeEditar && !esTemporal ? "cursor-grab active:cursor-grabbing" : ""} ${esTemporal ? "opacity-60" : ""} ${
                      seleccionado === b.id ? "z-20 drop-shadow-xl" : "drop-shadow"
                    }`}
                    style={{ top: (b.inicio_min - GRILLA_INICIO) * PX_POR_MIN, height: alto, WebkitTouchCallout: "none" }}
                  >
                    <FichaPuzzle
                      color={curso.color}
                      className={`h-full overflow-hidden ${seleccionado === b.id ? "ring-4 ring-azul-brillante/50 ring-offset-1" : ""} ${aviso ? "ring-4 ring-red-500" : ""}`}
                    >
                      {compacto ? (
                        <div className="flex h-full items-center gap-1.5 px-2 text-[11px] font-extrabold leading-tight">
                          <span className="shrink-0 font-mono">{formatoHora(b.inicio_min)}</span>
                          <span className="truncate">{curso.nombre}</span>
                        </div>
                      ) : (
                        <div className="flex h-full flex-col items-center justify-between px-1.5 py-1.5 text-center">
                          <span className="rounded-md bg-white/90 px-1.5 text-[11px] font-extrabold" style={{ color: bordeFicha(curso.color) }}>
                            🕒 {formatoHora(b.inicio_min)}
                          </span>
                          <div className="min-w-0">
                            <p className="line-clamp-3 text-[13px] font-extrabold leading-tight">{curso.nombre}</p>
                            {curso.grupo && alto >= 100 && <p className="line-clamp-2 text-[10px] font-semibold leading-tight opacity-80">{curso.grupo}</p>}
                          </div>
                          <span className="rounded-md bg-white/90 px-1.5 text-[11px] font-extrabold" style={{ color: bordeFicha(curso.color) }}>
                            🕒 {formatoHora(b.inicio_min + curso.duracion_min)}
                          </span>
                        </div>
                      )}
                      {aviso && <span className="absolute -right-1.5 -top-1.5 z-20 grid h-5 w-5 place-items-center rounded-full bg-red-600 text-[11px] font-extrabold text-white shadow">!</span>}
                    </FichaPuzzle>
                  </div>
                );
              })}

              {/* Vista previa al arrastrar */}
              {previo && previo.clave === col.clave && (
                <div
                  className="pointer-events-none absolute inset-x-1 z-30 rounded-xl border-2 border-dashed"
                  style={{
                    top: (previo.inicio - GRILLA_INICIO) * PX_POR_MIN,
                    height: previo.duracion * PX_POR_MIN,
                    background: previo.choque ? "rgba(239,68,68,0.28)" : fondoFicha(previo.color),
                    borderColor: previo.choque ? "#dc2626" : bordeFicha(previo.color),
                    opacity: 0.85,
                  }}
                >
                  <span className={`absolute left-1/2 top-1 -translate-x-1/2 rounded-md px-1.5 text-[11px] font-extrabold ${previo.choque ? "bg-red-600 text-white" : "bg-white text-azul-oscuro"}`}>
                    {previo.choque ? "Ocupado" : `${formatoHora(previo.inicio)} – ${formatoHora(previo.inicio + previo.duracion)}`}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
