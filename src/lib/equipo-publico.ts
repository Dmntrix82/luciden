import { unstable_cache } from "next/cache";
import { crearClientePublico } from "@/lib/supabase/publico";
import { obtenerCursosPublicos, type CursoConHorario } from "@/lib/cursos-publico";
import type { EquipoPublico } from "@/types/database";

export type CursoDeDocente = Pick<
  CursoConHorario,
  "id" | "nombre" | "horarioFormateado" | "horarios" | "turnos" | "aula" | "imagen_url"
>;

export type MiembroEquipo = EquipoPublico & { cursos: CursoDeDocente[] };

/** Directora, secretaria y docentes visibles al público, con los cursos de cada docente. */
export const obtenerEquipoPublico = unstable_cache(
  async (): Promise<MiembroEquipo[]> => {
    const supabase = crearClientePublico();
    const [{ data: equipo }, cursos] = await Promise.all([
      supabase.from("equipo_publico").select("*").order("orden").order("nombre"),
      obtenerCursosPublicos(),
    ]);

    return (equipo ?? []).map((m) => ({
      ...m,
      cursos: m.docente_id
        ? cursos
            .filter((c) => c.docente_id === m.docente_id)
            .map((c) => ({
              id: c.id,
              nombre: c.nombre,
              horarioFormateado: c.horarioFormateado,
              horarios: c.horarios,
              turnos: c.turnos,
              aula: c.aula,
              imagen_url: c.imagen_url,
            }))
        : [],
    }));
  },
  ["equipo-publico"],
  { tags: ["cursos", "equipo"], revalidate: 60 }
);

export function iniciales(nombre: string): string {
  const limpio = nombre.replace(/^(Lic|Ing|Prof|Dr|Dra|Mg)\.?\s+/i, "");
  const partes = limpio.split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? "") + (partes[1]?.[0] ?? "")).toUpperCase();
}
