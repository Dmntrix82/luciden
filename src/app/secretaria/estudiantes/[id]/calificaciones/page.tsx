import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { cargarNotasEstudiante, promedioDe } from "@/lib/notas-global";
import { InsigniaEstado, textoPromedio } from "@/components/notas/PiezasNotas";
import { BotonImprimir } from "@/components/planificacion/BotonImprimir";
import { RESOLUCION_LUCIDEN } from "@/lib/contenido-config";
import { fechaCorta, hoyBolivia } from "@/lib/bolivia";
import { formatoNota } from "@/lib/notas-calculo";

export const metadata: Metadata = { title: "Reporte de calificaciones" };
export const dynamic = "force-dynamic";

export default async function ReporteCalificacionesEstudiante({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const { data: est } = await supabase.from("estudiantes").select("id, nombres, apellido_paterno, apellido_materno, codigo_estudiante").eq("id", id).maybeSingle();
  if (!est) notFound();
  const cursos = await cargarNotasEstudiante(id);
  if (!cursos) return <p className="text-gray-500">No tienes permiso para ver las calificaciones.</p>;

  const general = promedioDe(cursos.flatMap((c) => (c.promedio === null ? [] : [c.promedio])));
  const nombre = `${est.nombres} ${est.apellido_paterno} ${est.apellido_materno}`.trim();

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 print:max-w-none">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/secretaria/estudiantes/calificaciones" className="text-sm font-bold text-azul-brillante hover:underline">← Volver a calificaciones</Link>
        <BotonImprimir />
      </div>

      <div className="rounded-3xl bg-white p-6 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100 print:rounded-none print:p-0 print:shadow-none print:ring-0">
        <header className="border-b-4 border-azul-oscuro pb-2">
          <h1 className="text-xl font-extrabold text-azul-oscuro">Instituto LUCIDEN — Reporte de rendimiento</h1>
          <p className="text-sm font-semibold text-gray-700">{nombre}{est.codigo_estudiante ? ` · Código ${est.codigo_estudiante}` : ""}</p>
          <p className="text-xs text-gray-500">{RESOLUCION_LUCIDEN} · Emitido el {fechaCorta(hoyBolivia())}</p>
        </header>

        <p className="mt-4 text-sm text-gray-700">
          Promedio general: <b className="text-lg text-azul-oscuro">{textoPromedio(general)}</b>
          {cursos.length > 0 && <> · {cursos.length} curso(s)</>}
        </p>

        {cursos.length === 0 && <p className="mt-4 text-gray-500">Este estudiante no tiene cursos activos con notas.</p>}

        <div className="mt-4 flex flex-col gap-4">
          {cursos.map((c) => (
            <section key={c.cursoId} className="break-inside-avoid rounded-2xl border border-gray-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-extrabold text-azul-oscuro">{c.curso}</h2>
                  <p className="text-xs text-gray-500">Docente: {c.docente} · Nota mínima para aprobar: {c.notaMinima}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-extrabold text-azul-oscuro">{textoPromedio(c.promedio)}</p>
                  <InsigniaEstado estado={c.estado} />
                </div>
              </div>
              {c.evaluaciones.length === 0 ? (
                <p className="mt-3 text-sm text-gray-400">El docente aún no registra evaluaciones.</p>
              ) : (
                <table className="mt-3 w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase text-gray-500"><th className="py-1">Evaluación</th><th className="py-1">Peso</th><th className="py-1 text-right">Nota</th></tr>
                  </thead>
                  <tbody>
                    {c.evaluaciones.map((e) => (
                      <tr key={e.nombre} className="border-t border-gray-100">
                        <td className="py-1.5">{e.nombre}</td>
                        <td className="py-1.5 text-gray-500">{formatoNota(e.porcentaje)}%</td>
                        <td className="py-1.5 text-right font-bold">{e.nota === null ? <span className="font-normal text-gray-400">sin nota</span> : formatoNota(e.nota)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {c.estado === "pendiente" && c.faltan > 0 && <p className="mt-2 text-xs text-gray-500">Faltan {c.faltan} evaluación(es) por calificar: el promedio final se calcula cuando estén todas.</p>}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
