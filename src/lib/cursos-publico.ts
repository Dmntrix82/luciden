import { unstable_cache } from "next/cache";
import { crearClientePublico } from "@/lib/supabase/publico";
import { formatearHorario } from "@/lib/dias-semana";
import type { CursoPublico } from "@/types/database";

export type Turno = "Mañana" | "Tarde" | "Noche";

export interface HorarioCurso {
  dia: number;
  inicio: string;
  fin: string;
}

export type CursoConHorario = CursoPublico & {
  horarioFormateado: string | null;
  horarios: HorarioCurso[];
  turnos: Turno[];
  cuposDisponibles: number | null;
};

export function turnoDe(horaInicio: string): Turno {
  const h = Number(horaInicio.slice(0, 2));
  if (h < 12) return "Mañana";
  if (h < 18) return "Tarde";
  return "Noche";
}

/** Cursos visibles al público, con horarios y cupos. En caché (1 min) y se refresca al editar cursos o estudiantes. */
export const obtenerCursosPublicos = unstable_cache(
  async (): Promise<CursoConHorario[]> => {
    const supabase = crearClientePublico();
    const [{ data: cursos }, { data: horarios }] = await Promise.all([
      supabase.rpc("cursos_publicos"),
      supabase.from("curso_horarios").select("*"),
    ]);

    const horariosPorCurso = new Map<string, HorarioCurso[]>();
    for (const h of horarios ?? []) {
      const lista = horariosPorCurso.get(h.curso_id) ?? [];
      lista.push({ dia: h.dia_semana, inicio: h.hora_inicio, fin: h.hora_fin });
      horariosPorCurso.set(h.curso_id, lista);
    }

    return (cursos ?? []).map((curso) => {
      const lista = (horariosPorCurso.get(curso.id) ?? []).sort((a, b) => a.dia - b.dia);
      const turnos = Array.from(new Set(lista.map((h) => turnoDe(h.inicio))));
      const ocupados = Number(curso.ocupados);
      return {
        ...curso,
        ocupados,
        horarios: lista,
        turnos,
        horarioFormateado:
          lista.length > 0
            ? formatearHorario(
                lista.map((h) => h.dia),
                lista[0].inicio,
                lista[0].fin
              )
            : null,
        cuposDisponibles: curso.cupo_total === null ? null : Math.max(curso.cupo_total - ocupados, 0),
      };
    });
  },
  ["cursos-publicos"],
  { tags: ["cursos"], revalidate: 60 }
);
