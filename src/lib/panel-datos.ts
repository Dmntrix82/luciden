import { crearClienteServidor } from "@/lib/supabase/server";
import { hoyBolivia } from "@/lib/bolivia";
import { cuentasDelEstudiante, combinarCobros, type InscripcionFila, type PagoFila } from "@/lib/cobro-cursos";
import { todasLasFilas } from "@/lib/paginar";
import type { CobroEstudiante } from "@/lib/mora";
import type { Estudiante, EstudianteTelefono } from "@/types/database";

export interface FilaCobranza {
  estudiante: Estudiante;
  cursoNombre: string | null;
  /** Curso principal + cursos adicionales (para mostrar como etiquetas). */
  cursos: string[];
  docenteNombre: string | null;
  cobro: CobroEstudiante;
  totalPagado: number;
  contactos: Pick<EstudianteTelefono, "numero" | "etiqueta">[];
}

export interface ResumenCobranza {
  vencido: number;
  vence_hoy: number;
  por_vencer: number;
  al_dia: number;
  inactivo: number;
  montoVencido: number;
}

const ORDEN: Record<string, number> = { vencido: 0, vence_hoy: 1, por_vencer: 2, al_dia: 3, inactivo: 4 };

export async function obtenerCobranza(): Promise<{
  filas: FilaCobranza[];
  resumen: ResumenCobranza;
  hoy: string;
  /** Mensaje técnico si no se pudo leer la lista de estudiantes. */
  error?: string;
}> {
  const supabase = await crearClienteServidor();
  const hoy = hoyBolivia();

  // Las consultas se piden por tandas: con más de 1000 filas, los pagos incompletos harían aparecer deudas falsas
  const [{ data: estudiantes, error: errorEstudiantes }, { data: pagos }, { data: telefonos }, { data: extras }, { data: inscripciones }] = await Promise.all([
    todasLasFilas((i, f) => supabase.from("estudiantes").select("*, cursos!estudiantes_curso_id_fkey(nombre, docentes(nombres))").order("id").range(i, f)),
    todasLasFilas((i, f) => supabase.from("pagos").select("estudiante_id, inscripcion_id, monto").order("id").range(i, f)),
    todasLasFilas((i, f) => supabase.from("estudiante_telefonos").select("*").order("id").range(i, f)),
    todasLasFilas((i, f) => supabase.from("estudiante_cursos").select("estudiante_id, cursos(nombre)").order("estudiante_id").range(i, f)),
    todasLasFilas((i, f) => supabase.from("inscripciones").select("*").order("id").range(i, f)),
  ]);

  const extrasPorEstudiante = new Map<string, string[]>();
  for (const x of (extras ?? []) as unknown as { estudiante_id: string; cursos: { nombre: string } | null }[]) {
    if (!x.cursos) continue;
    const lista = extrasPorEstudiante.get(x.estudiante_id) ?? [];
    lista.push(x.cursos.nombre);
    extrasPorEstudiante.set(x.estudiante_id, lista);
  }

  const pagadoPorEstudiante = new Map<string, number>();
  for (const p of pagos ?? []) {
    pagadoPorEstudiante.set(p.estudiante_id, (pagadoPorEstudiante.get(p.estudiante_id) ?? 0) + Number(p.monto));
  }

  const contactosPorEstudiante = new Map<string, Pick<EstudianteTelefono, "numero" | "etiqueta">[]>();
  for (const t of telefonos ?? []) {
    const lista = contactosPorEstudiante.get(t.estudiante_id) ?? [];
    lista.push({ numero: t.numero, etiqueta: t.etiqueta });
    contactosPorEstudiante.set(t.estudiante_id, lista);
  }

  const insc = (inscripciones ?? []) as unknown as InscripcionFila[];
  const pagosFila = (pagos ?? []) as unknown as PagoFila[];
  const resumen: ResumenCobranza = { vencido: 0, vence_hoy: 0, por_vencer: 0, al_dia: 0, inactivo: 0, montoVencido: 0 };

  const filas: FilaCobranza[] = (estudiantes ?? []).map((fila) => {
    const { cursos, ...estudiante } = fila as unknown as Estudiante & {
      cursos: { nombre: string; docentes: { nombres: string } | null } | null;
    };
    const totalPagado = pagadoPorEstudiante.get(estudiante.id) ?? 0;
    const cuentas = cuentasDelEstudiante(estudiante, insc, pagosFila, hoy);
    const cobro = combinarCobros(estudiante, cuentas, insc.some((i) => i.estudiante_id === estudiante.id));
    resumen[cobro.estado]++;
    if (cobro.estado === "vencido") resumen.montoVencido += cobro.montoAdeudado;
    return {
      estudiante,
      cursoNombre: cursos?.nombre ?? null,
      cursos: [...(cursos?.nombre ? [cursos.nombre] : []), ...(extrasPorEstudiante.get(estudiante.id) ?? [])],
      docenteNombre: cursos?.docentes?.nombres ?? null,
      cobro,
      totalPagado,
      contactos: contactosPorEstudiante.get(estudiante.id) ?? [],
    };
  });

  filas.sort(
    (a, b) =>
      ORDEN[a.cobro.estado] - ORDEN[b.cobro.estado] ||
      (a.cobro.diasParaVencer ?? 9999) - (b.cobro.diasParaVencer ?? 9999) ||
      a.estudiante.apellido_paterno.localeCompare(b.estudiante.apellido_paterno)
  );

  if (errorEstudiantes) console.error("[obtenerCobranza]", errorEstudiantes);
  return { filas, resumen, hoy, error: errorEstudiantes ? errorEstudiantes.message : undefined };
}

export function nombreCompleto(e: Pick<Estudiante, "nombres" | "apellido_paterno" | "apellido_materno">) {
  return `${e.nombres} ${e.apellido_paterno} ${e.apellido_materno}`.trim();
}

/** Formato de lista: "APELLIDOS, Nombres" (apellidos primero). */
export function apellidosNombres(e: Pick<Estudiante, "nombres" | "apellido_paterno" | "apellido_materno">) {
  const apellidos = `${e.apellido_paterno} ${e.apellido_materno}`.trim();
  return `${apellidos}, ${e.nombres}`;
}
