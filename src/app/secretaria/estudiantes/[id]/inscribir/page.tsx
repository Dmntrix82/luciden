import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { hoyBolivia } from "@/lib/bolivia";
import { calcularCobro } from "@/lib/mora";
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
  const [{ data: est }, { data: extras }, { data: pagos }, { data: cursos }, { data: horarios }] = await Promise.all([
    supabase.from("estudiantes").select("*").eq("id", id).single(),
    supabase.from("estudiante_cursos").select("curso_id").eq("estudiante_id", id),
    supabase.from("pagos").select("monto").eq("estudiante_id", id),
    supabase.from("cursos").select("id, nombre, precio_mensual, cupo_total, activo").order("nombre"),
    supabase.from("curso_horarios").select("curso_id, dia_semana, hora_inicio, hora_fin"),
  ]);
  if (!est) notFound();

  const periodoNuevo = !est.curso_id || est.abandono || est.estado_pago === "desactivado" || (!!est.fecha_final && est.fecha_final < hoy);
  const suyos = new Set(periodoNuevo ? [] : [est.curso_id, ...(extras ?? []).map((x) => x.curso_id)]);
  const deuda = calcularCobro(est, (pagos ?? []).reduce((s, p) => s + Number(p.monto), 0), hoy).montoAdeudado;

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

      {deuda > 0 ? (
        <div className="rounded-3xl bg-rose-50 p-6 text-center ring-2 ring-rose-200">
          <p className="text-lg font-extrabold text-rose-700">Tiene una deuda de Bs. {deuda.toFixed(2)}</p>
          <p className="mt-1 text-sm text-rose-700">Primero se cobra lo que debe y después se inscribe en otro curso.</p>
          <Link href={`/secretaria/estudiantes/${id}#pago`} className="mt-4 inline-block rounded-xl bg-rose-600 px-6 py-3 font-extrabold text-white shadow-lg active:scale-95">
            💵 Ir a cobrar
          </Link>
        </div>
      ) : (
        <ElegirCurso accion={inscribirEnCurso.bind(null, id)} cursos={disponibles} hoy={hoy} mensualidadActual={periodoNuevo ? 0 : Number(est.mensualidad)} volver={`/secretaria/estudiantes/${id}`} />
      )}
    </div>
  );
}
