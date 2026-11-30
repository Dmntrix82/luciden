import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { TituloPagina } from "@/components/panel/Piezas";
import { HistorialPlanificaciones, type ResumenPlan } from "@/components/planificacion/HistorialPlanificaciones";
import { EditorHorario } from "@/components/planificacion/EditorHorario";

/** Página de historial, compartida por los paneles de secretaría y dirección. */
export async function PaginaHistorialPlanificacion({ base }: { base: string }) {
  const supabase = await crearClienteServidor();
  const [{ data: planes }, { data: aulas }, { data: cursos }, { data: bloques }] = await Promise.all([
    supabase.from("horarios_planificaciones").select("*").order("updated_at", { ascending: false }),
    supabase.from("horarios_aulas").select("planificacion_id"),
    supabase.from("horarios_cursos").select("planificacion_id"),
    supabase.from("horarios_bloques").select("planificacion_id"),
  ]);
  const contar = (filas: { planificacion_id: string }[] | null) => {
    const m = new Map<string, number>();
    for (const f of filas ?? []) m.set(f.planificacion_id, (m.get(f.planificacion_id) ?? 0) + 1);
    return m;
  };
  const a = contar(aulas);
  const c = contar(cursos);
  const b = contar(bloques);
  const resumen: ResumenPlan[] = (planes ?? []).map((p) => ({
    id: p.id,
    nombre: p.nombre,
    periodo: p.periodo,
    estado: p.estado,
    created_at: p.created_at,
    updated_at: p.updated_at,
    aulas: a.get(p.id) ?? 0,
    cursos: c.get(p.id) ?? 0,
    clases: b.get(p.id) ?? 0,
  }));

  return (
    <>
      <TituloPagina titulo="Planificación de horarios" descripcion="Arma el horario de cada periodo como un rompecabezas. Los horarios anteriores quedan guardados: ábrelos o úsalos de base." />
      <HistorialPlanificaciones planes={resumen} base={base} />
    </>
  );
}

/** Editor de una planificación. */
export async function PaginaEditorPlanificacion({ id, base }: { id: string; base: string }) {
  const supabase = await crearClienteServidor();
  const [{ data: plan }, { data: aulas }, { data: cursos }, { data: bloques }, { data: docentes }] = await Promise.all([
    supabase.from("horarios_planificaciones").select("*").eq("id", id).maybeSingle(),
    supabase.from("horarios_aulas").select("*").eq("planificacion_id", id).order("orden"),
    supabase.from("horarios_cursos").select("*").eq("planificacion_id", id).order("orden"),
    supabase.from("horarios_bloques").select("*").eq("planificacion_id", id),
    supabase.from("docentes").select("id, nombres").order("nombres"),
  ]);
  if (!plan) notFound();

  return (
    <EditorHorario
      key={plan.id}
      plan={plan}
      aulas={aulas ?? []}
      cursos={cursos ?? []}
      bloques={bloques ?? []}
      docentes={(docentes ?? []).map((d) => ({ id: d.id, nombre: d.nombres }))}
      base={base}
      puedeEditarBase
    />
  );
}
