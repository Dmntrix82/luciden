import { Ayuda } from "@/components/ui/Ayuda";
import type { IndicadorDocente } from "@/lib/indicadores";

const FILAS = [
  { campo: "asistenciaPct", texto: "Sus alumnos vienen a clase", color: "bg-sky-500", ayuda: "De todas las veces que se llamó lista en sus cursos, en cuántas el alumno no faltó. Ejemplo: 93 % significa que casi siempre vienen." },
  { campo: "aprobacionPct", texto: "Sus alumnos aprueban", color: "bg-emerald-500", ayuda: "De los alumnos que ya tienen nota final en sus cursos, cuántos aprobaron." },
  { campo: "retencionPct", texto: "Sus alumnos no abandonan", color: "bg-violet-500", ayuda: "De los alumnos inscritos en sus cursos, cuántos siguen viniendo. 87 % significa que de cada 100, 13 dejaron el curso." },
  { campo: "alDiaPct", texto: "Sus alumnos están al día en pagos", color: "bg-amber-500", ayuda: "De sus alumnos activos, cuántos no tienen una mensualidad vencida." },
] as const;

/** Cómo le va a un docente con sus alumnos, en palabras sencillas. */
export function ResumenDocente({ datos }: { datos: IndicadorDocente | undefined }) {
  const nota = datos?.puntaje ?? null;
  const juicio = nota === null ? null : nota >= 80 ? { texto: "Muy bien", clase: "bg-emerald-600" } : nota >= 60 ? { texto: "Regular", clase: "bg-amber-500" } : { texto: "Necesita apoyo", clase: "bg-red-600" };

  return (
    <div className="flex flex-col gap-2 text-xs text-gray-600">
      <Ayuda titulo="Cómo le va con sus alumnos" texto="Una nota de 0 a 100 que resume lo de abajo: venir a clase vale 30 puntos, aprobar 30, no abandonar 20 y estar al día en pagos 20. 80 o más es muy bien; de 60 a 79, regular.">
        <p className="flex flex-wrap items-center gap-2 font-bold uppercase text-gray-500">
          Cómo le va con sus alumnos
          {juicio && (
            <span className={`rounded-full px-2.5 py-1 normal-case text-white ${juicio.clase}`}>
              {juicio.texto} · {nota} de 100
            </span>
          )}
          <span aria-hidden className="grid h-5 w-5 place-items-center rounded-full bg-sky-100 text-azul-brillante">?</span>
        </p>
      </Ayuda>
      {nota === null ? (
        <p className="text-gray-400">Todavía no hay datos: no tiene alumnos asignados.</p>
      ) : (
        FILAS.map((f) => {
          const valor = datos?.[f.campo] ?? null;
          return (
            <Ayuda key={f.campo} bloque titulo={f.texto} texto={f.ayuda}>
              <span className="flex items-center justify-between gap-2">
                <span className="font-semibold">{f.texto}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="h-2 w-20 overflow-hidden rounded-full bg-gray-100">
                    <span className={`block h-full rounded-full ${f.color}`} style={{ width: `${valor ?? 0}%` }} />
                  </span>
                  <span className="w-14 text-right font-bold">{valor === null ? "sin dato" : `${valor}%`}</span>
                </span>
              </span>
            </Ayuda>
          );
        })
      )}
    </div>
  );
}
