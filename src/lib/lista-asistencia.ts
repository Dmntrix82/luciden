import { crearClienteServidor } from "@/lib/supabase/server";
import { estudiantesBloqueados, type Bloqueo } from "@/lib/bloqueo-pago";
import type { EstadoAsistencia } from "@/types/database";

export interface EstudianteLista {
  id: string;
  /** Apellidos (primera línea) */
  apellidos: string;
  /** Nombres (segunda línea) */
  nombres: string;
}

export interface DatosLista {
  estudiantes: EstudianteLista[];
  /** Fechas de las listas creadas, de la más reciente a la más antigua. */
  listas: string[];
  /** Clave `${estudianteId}|${fecha}` → estado. Las casillas vacías no aparecen. */
  marcas: Record<string, EstadoAsistencia>;
  /** Estudiantes que deben pagar (mensualidad vencida): no pueden pasar clases. */
  bloqueados: Record<string, Bloqueo>;
}

/** Estudiantes activos del curso (principal + adicional), ordenados por apellido. */
export async function estudiantesDelCurso(cursoId: string): Promise<EstudianteLista[]> {
  const supabase = await crearClienteServidor();
  const [{ data: principales }, { data: extras }] = await Promise.all([
    supabase
      .from("estudiantes")
      .select("id, apellido_paterno, apellido_materno, nombres")
      .eq("curso_id", cursoId)
      .eq("abandono", false)
      .neq("estado_pago", "desactivado"),
    supabase.from("estudiante_cursos").select("estudiante_id").eq("curso_id", cursoId),
  ]);

  const idsExtra = (extras ?? []).map((e) => e.estudiante_id);
  const { data: adicionales } = idsExtra.length
    ? await supabase
        .from("estudiantes")
        .select("id, apellido_paterno, apellido_materno, nombres")
        .in("id", idsExtra)
        .eq("abandono", false)
        .neq("estado_pago", "desactivado")
    : { data: [] as NonNullable<typeof principales> };

  const porId = new Map<string, EstudianteLista & { orden: string }>();
  for (const e of [...(principales ?? []), ...(adicionales ?? [])]) {
    const apellidos = `${e.apellido_paterno} ${e.apellido_materno}`.trim();
    porId.set(e.id, { id: e.id, apellidos, nombres: e.nombres, orden: `${apellidos} ${e.nombres}`.toLowerCase() });
  }
  return Array.from(porId.values())
    .sort((a, b) => a.orden.localeCompare(b.orden, "es"))
    .map(({ id, apellidos, nombres }) => ({ id, apellidos, nombres }));
}

/** Carga los estudiantes del curso (principal + adicional), sus listas y sus marcas. */
export async function cargarDatosLista(cursoId: string): Promise<DatosLista> {
  const supabase = await crearClienteServidor();

  const [estudiantes, { data: listas }, { data: marcas }] = await Promise.all([
    estudiantesDelCurso(cursoId),
    supabase.from("listas_asistencia").select("fecha").eq("curso_id", cursoId).order("fecha", { ascending: false }),
    supabase.from("asistencias").select("estudiante_id, fecha, estado").eq("curso_id", cursoId).limit(50000),
  ]);

  const fechas = new Set((listas ?? []).map((l) => l.fecha));
  const mapaMarcas: Record<string, EstadoAsistencia> = {};
  for (const m of marcas ?? []) {
    mapaMarcas[`${m.estudiante_id}|${m.fecha}`] = m.estado;
    fechas.add(m.fecha); // por si hay marcas antiguas sin lista registrada
  }

  const bloqueos = await estudiantesBloqueados(estudiantes.map((e) => e.id));

  return {
    estudiantes,
    listas: Array.from(fechas).sort().reverse(),
    marcas: mapaMarcas,
    bloqueados: Object.fromEntries(bloqueos),
  };
}
