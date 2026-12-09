import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { hoyBolivia } from "@/lib/bolivia";
import { apellidosNombres } from "@/lib/panel-datos";
import { inscritosActivos } from "@/lib/cupos";
import { formatearHorario } from "@/lib/dias-semana";
import { inscribirEnCurso } from "@/lib/actions/secretaria";
import { ElegirCurso } from "@/components/panel/ElegirCurso";
import { PasosInscripcion } from "@/components/panel/PasosInscripcion";
import { TituloPagina } from "@/components/panel/Piezas";

export const metadata: Metadata = { title: "Inscribir a un curso — Secretaría" };

export default async function PaginaElegirCurso({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const hoy = hoyBolivia();
  const [{ data: est }, { data: extras }, { data: cursos }, { data: horarios }] = await Promise.all([
    supabase.from("estudiantes").select("*").eq("id", id).single(),
    supabase.from("estudiante_cursos").select("curso_id").eq("estudiante_id", id),
    supabase.from("cursos").select("id, nombre, precio_mensual, cupo_total, activo").order("nombre"),
    supabase.from("curso_horarios").select("curso_id, dia_semana, hora_inicio, hora_fin"),
  ]);
  if (!est) notFound();

  const { data: activas } = await supabase.from("inscripciones").select("curso_id").eq("estudiante_id", id).eq("estado", "activa");
  const suyos = new Set(activas && activas.length > 0 ? activas.map((i) => i.curso_id) : !est.abandono && est.estado_pago !== "desactivado" ? [est.curso_id, ...(extras ?? []).map((x) => x.curso_id)] : []);

  const disponibles = await Promise.all(
    (cursos ?? [])
      .filter((c) => c.activo && !suyos.has(c.id))
      .map(async (c) => {
        const h = (horarios ?? []).filter((x) => x.curso_id === c.id);
        return {
          id: c.id,
          nombre: c.nombre,
          precio: Number(c.precio_mensual ?? 0),
          horario: h.length ? formatearHorario(h.map((x) => x.dia_semana), h[0].hora_inicio, h[0].hora_fin) : "",
          libres: c.cupo_total === null ? null : c.cupo_total - (await inscritosActivos(supabase, c.id)),
        };
      })
  );
  const actuales = (cursos ?? []).filter((c) => suyos.has(c.id)).map((c) => c.nombre);

  return (
    <div className="flex flex-col gap-3">
      <Link href={`/secretaria/estudiantes/${id}`} className="text-sm font-bold text-azul-brillante hover:underline">
        ← Ver su ficha
      </Link>
      <TituloPagina titulo={`Inscribir: ${apellidosNombres(est)}`} descripcion={actuales.length ? `Ya está llevando: ${actuales.join(", ")}.` : "Todavía no está llevando ningún curso."} />
      <PasosInscripcion paso={2} />

      <ElegirCurso accion={inscribirEnCurso.bind(null, id)} cursos={disponibles} hoy={hoy} volver={`/secretaria/estudiantes/${id}`} />
    </div>
  );
}
