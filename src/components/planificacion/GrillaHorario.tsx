"use client";

import type { PointerEvent as EventoPuntero, RefObject } from "react";
import { GRILLA_FIN, GRILLA_INICIO, bordeFicha, duracionDe, fondoFicha, formatoHora } from "@/lib/horarios";
import { FichaPuzzle } from "@/components/planificacion/FichaPuzzle";
import type { HorarioBloque, HorarioCurso } from "@/types/database";

export interface ColumnaGrilla {
  clave: string;
  etiqueta: string;
  sub?: string;
  dia: number;
  aulaId: string;
  /** Primera columna de un día (se dibuja una línea más marcada). */
  inicioGrupo?: boolean;
}

export interface PrevioArrastre {
  clave: string;
  inicio: number;
  choque: boolean;
  duracion: number;
  color: string;
}

const HORAS = Array.from({ length: (GRILLA_FIN - GRILLA_INICIO) / 60 + 1 }, (_, i) => GRILLA_INICIO / 60 + i);

/**
 * Calendario semanal (o por día) con las horas a la izquierda. Cada ficha mide lo que dura su curso:
 * 1 hora = 66 px, 2 horas = 132 px, etc. Muestra la hora de inicio arriba y la de fin abajo.
 */
export function GrillaHorario({
  contenedor,
  clase,
  pxMin,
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
  nombreDocente,
  alQuitar,
  alEditar,
}: {
  contenedor: RefObject<HTMLDivElement | null>;
  clase?: string;
  /** Alto en píxeles de cada minuto (se calcula para que todo el horario quepa en pantalla). */
  pxMin: number;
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
  nombreDocente?: (id: string) => string;
  /** Si se da, cada ficha colocada muestra una X para quitarla del horario. */
  alQuitar?: (b: HorarioBloque) => void;
  /** Si se da, cada ficha colocada muestra un lápiz para editar su curso. */
  alEditar?: (b: HorarioBloque) => void;
}) {
  const ALTO = (GRILLA_FIN - GRILLA_INICIO) * pxMin;
  const etiquetasHoras = (borde: string, lado: string) => (
    <div className={`relative ${borde} border-sky-100 bg-sky-50`} style={{ height: ALTO }}>
      {HORAS.filter((h) => (pxMin * 60 >= 20 ? true : (h - HORAS[0]) % 2 === 0 || h * 60 === GRILLA_FIN)).map((h) => (
        <span
          key={h}
          className={`absolute ${lado} whitespace-nowrap text-[13px] font-extrabold tabular-nums text-slate-800 tel:text-[10px] ${h * 60 === GRILLA_INICIO ? "" : h * 60 === GRILLA_FIN ? "-translate-y-full" : "-translate-y-1/2"}`}
          style={{ top: (h * 60 - GRILLA_INICIO) * pxMin }}
        >
          {formatoHora(h * 60)}
        </span>
      ))}
    </div>
  );
  const lineas = `repeating-linear-gradient(to bottom, #cbd5e1 0, #cbd5e1 1px, transparent 1px, transparent ${60 * pxMin}px), repeating-linear-gradient(to bottom, transparent 0, transparent ${30 * pxMin - 1}px, #e8eef5 ${30 * pxMin - 1}px, #e8eef5 ${30 * pxMin}px)`;

  return (
    <div ref={contenedor} className={`relative overflow-hidden ${clase ?? ""} rounded-3xl bg-white shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100`}>
      <div className="grid w-full [--lado:3.4rem] [grid-template-columns:var(--lado)_var(--cols)_var(--lado)] tel:[--lado:2.1rem]" style={{ "--cols": `repeat(${columnas.length}, minmax(0, 1fr))` } as React.CSSProperties}>
        {/* Encabezado */}
        <div data-cabecera className="border-b border-r border-sky-100 bg-sky-50" />
        {columnas.map((c) => (
          <div key={c.clave} className="z-30 min-w-0 truncate border-b border-sky-100 bg-gradient-to-b from-sky-50 to-white px-0.5 py-1.5 text-center">
            <p className="truncate text-xs font-extrabold text-azul-oscuro sm:text-sm">{c.etiqueta}</p>
            {c.sub && <p className="text-[11px] font-semibold text-gray-400">{c.sub}</p>}
          </div>
        ))}
        <div className="border-b border-l border-sky-100 bg-sky-50" />

        {/* Horas (izquierda) */}
        {etiquetasHoras("border-r", "right-1.5")}

        {/* Columnas */}
        {columnas.map((col) => {
          const propios = bloques.filter((b) => b.dia === col.dia && b.aula_id === col.aulaId);
          return (
            <div
              key={col.clave}
              data-columna={col.clave}
              data-dia={col.dia}
              data-aula={col.aulaId}
              className={`relative ${col.inicioGrupo ? "border-l-2 border-sky-300" : "border-l border-slate-100"} ${hayFichaEnMano ? "cursor-copy bg-sky-50/40" : ""}`}
              style={{ height: ALTO, backgroundImage: lineas }}
              onClick={(e) => alTocarColumna(e.clientY, col, e.currentTarget.getBoundingClientRect().top)}
            >
              {propios.map((b) => {
                const curso = cursos.get(b.curso_id);
                if (!curso) return null;
                const dur = duracionDe(b, curso);
                const alto = dur * pxMin;
                const docente = curso.docente_id && nombreDocente ? nombreDocente(curso.docente_id) : null;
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
                    style={{ top: (b.inicio_min - GRILLA_INICIO) * pxMin, height: alto, WebkitTouchCallout: "none" }}
                  >
                    <FichaPuzzle
                      color={curso.color}
                      className={`h-full overflow-hidden ${seleccionado === b.id ? "ring-4 ring-azul-brillante/50 ring-offset-1" : ""} ${aviso ? "ring-4 ring-red-500" : ""}`}
                    >
                      {compacto ? (
                        <div className="flex h-full items-center gap-1 px-1.5 text-[11px] font-extrabold leading-tight tel:text-[9px]">
                          <span className="shrink-0 font-mono">{formatoHora(b.inicio_min)}</span>
                          <span className="truncate">{curso.nombre}</span>
                        </div>
                      ) : (
                        <div className="flex h-full flex-col items-center justify-between px-1.5 py-1.5 text-center">
                          <span className="rounded-md bg-white/90 px-1.5 text-[11px] font-extrabold tel:px-0.5 tel:text-[9px]" style={{ color: bordeFicha(curso.color) }}>
                            <span className="tel:hidden">🕒 </span>{formatoHora(b.inicio_min)}
                          </span>
                          <div className="min-w-0">
                            <p className="line-clamp-3 text-[13px] font-extrabold leading-tight [overflow-wrap:anywhere] tel:text-[10px]">{curso.nombre}</p>
                            {docente && alto >= 80 && <p className="line-clamp-1 text-[10px] font-bold leading-tight opacity-90">👩‍🏫 {docente}</p>}
                            {curso.grupo && alto >= 100 && <p className="line-clamp-2 text-[10px] font-semibold leading-tight opacity-80">{curso.grupo}</p>}
                          </div>
                          <span className="rounded-md bg-white/90 px-1.5 text-[11px] font-extrabold tel:px-0.5 tel:text-[9px]" style={{ color: bordeFicha(curso.color) }}>
                            <span className="tel:hidden">🕒 </span>{formatoHora(b.inicio_min + dur)}
                          </span>
                        </div>
                      )}
                      {alEditar && !esTemporal && (
                        <button
                          type="button"
                          aria-label={`Editar ${curso.nombre}`}
                          title="Editar el curso"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            alEditar(b);
                          }}
                          className={`absolute right-6 top-0.5 z-30 grid h-5 w-5 place-items-center rounded-full bg-white/95 text-[10px] leading-none shadow ring-1 ring-sky-200 hover:bg-sky-100 ${seleccionado === b.id ? "" : "tel:hidden"}`}
                        >
                          ✏️
                        </button>
                      )}
                      {alQuitar && !esTemporal && (
                        <button
                          type="button"
                          aria-label={`Quitar ${curso.nombre} del horario`}
                          title="Quitar del horario"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            alQuitar(b);
                          }}
                          className={`absolute right-0.5 top-0.5 z-30 grid h-5 w-5 place-items-center rounded-full bg-white/95 text-[11px] font-extrabold leading-none text-rose-600 shadow ring-1 ring-rose-200 hover:bg-rose-600 hover:text-white ${seleccionado === b.id ? "" : "tel:hidden"}`}
                        >
                          ✕
                        </button>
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
                    top: (previo.inicio - GRILLA_INICIO) * pxMin,
                    height: previo.duracion * pxMin,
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
        {/* Horas (derecha) */}
        {etiquetasHoras("border-l", "left-1.5")}
      </div>
    </div>
  );
}
