"use client";

import { useMemo, useState } from "react";
import type { CursoConHorario, Turno } from "@/lib/cursos-publico";
import { aceptaEdad } from "@/lib/publico-util";
import { TarjetaCurso } from "@/components/publico/TarjetaCurso";
import { ModalCurso } from "@/components/publico/ModalCurso";
import { IconoLibro } from "@/components/ui/IconosEducativos";

const TURNOS: ("Todos" | Turno)[] = ["Todos", "Mañana", "Tarde"];

/** Lista de cursos (con filtros opcionales) y ventana emergente con el detalle de cada uno. */
export function ListaCursos({
  cursos,
  whatsapp,
  conFiltros = true,
  limite,
}: {
  cursos: CursoConHorario[];
  whatsapp: string;
  conFiltros?: boolean;
  limite?: number;
}) {
  const [turno, setTurno] = useState<"Todos" | Turno>("Todos");
  const [edadTexto, setEdadTexto] = useState("");
  const [abierto, setAbierto] = useState<CursoConHorario | null>(null);

  const visibles = useMemo(() => {
    const edad = edadTexto === "" ? null : Number(edadTexto);
    const filtrados = cursos.filter((c) => {
      if (turno !== "Todos" && !c.turnos.includes(turno)) return false;
      if (edad !== null && Number.isFinite(edad) && !aceptaEdad(c, edad)) return false;
      return true;
    });
    return limite ? filtrados.slice(0, limite) : filtrados;
  }, [cursos, turno, edadTexto, limite]);

  return (
    <div>
      {conFiltros && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex gap-1.5 rounded-full bg-white p-1.5 shadow-md shadow-azul-medio/10" role="group" aria-label="Filtrar por turno">
            {TURNOS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTurno(t)}
                aria-pressed={turno === t}
                className={`rounded-full px-4 py-2 text-sm font-bold transition-all active:scale-95 ${
                  turno === t ? "bg-azul-brillante text-white shadow-md shadow-azul-brillante/30" : "text-gray-600 hover:bg-sky-50"
                }`}
              >
                {t === "Todos" ? "Todos los turnos" : `Turno ${t.toLowerCase()}`}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-gray-600 shadow-md shadow-azul-medio/10">
            ¿Qué edad tiene el estudiante?
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={99}
              value={edadTexto}
              onChange={(e) => setEdadTexto(e.target.value)}
              placeholder="Ej. 9"
              className="w-16 rounded-lg border border-gray-200 px-2 py-1 text-center text-azul-oscuro focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30"
            />
          </label>
        </div>
      )}

      {visibles.length === 0 ? (
        <div className="mt-8 flex flex-col items-center rounded-2xl border-2 border-dashed border-azul-medio/20 bg-sky-50/60 px-6 py-14 text-center">
          <IconoLibro className="h-12 w-12 text-azul-brillante/60" />
          <p className="mt-3 font-semibold text-azul-oscuro">
            {cursos.length === 0 ? "Todavía no hay cursos publicados" : "No hay cursos con ese filtro"}
          </p>
          <p className="mt-1 text-sm text-gray-500">
            {cursos.length === 0 ? "Vuelve pronto: estamos preparando nuevas clases." : "Prueba con otro turno o edad, o escríbenos y te ayudamos."}
          </p>
        </div>
      ) : (
        <div className={`${conFiltros ? "mt-8" : ""} grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3`}>
          {visibles.map((curso) => (
            <TarjetaCurso key={curso.id} curso={curso} alAbrir={setAbierto} />
          ))}
        </div>
      )}

      <ModalCurso curso={abierto} whatsapp={whatsapp} alCerrar={() => setAbierto(null)} />
    </div>
  );
}
