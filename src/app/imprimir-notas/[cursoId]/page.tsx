import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RESOLUCION_LUCIDEN } from "@/lib/contenido-config";
import { accesoACurso, cargarDatosNotas } from "@/lib/notas";
import { formatoNota } from "@/lib/notas-calculo";
import { fechaCorta, hoyBolivia } from "@/lib/bolivia";
import { BotonImprimir } from "@/components/planificacion/BotonImprimir";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "notas-luciden", robots: { index: false } };

const TEXTO = { aprobado: "Aprobado", reprobado: "Reprobado", pendiente: "Pendiente", abandono: "Abandono" } as const;
const CLASE = { aprobado: "bg-emerald-100 text-emerald-800", reprobado: "bg-rose-100 text-rose-800", pendiente: "bg-gray-100 text-gray-600", abandono: "bg-violet-100 text-violet-800" } as const;

export default async function ImprimirNotas({ params }: { params: Promise<{ cursoId: string }> }) {
  const acceso = await accesoACurso((await params).cursoId);
  if (!acceso) notFound();
  const d = await cargarDatosNotas(acceso);
  const r = d.resumen;

  return (
    <div className="mx-auto max-w-4xl bg-white p-6 text-gray-900 print:max-w-none print:p-0">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <p className="text-sm text-gray-600">Vista previa. Elige «Guardar como PDF» al imprimir.</p>
        <BotonImprimir />
      </div>
      <header className="border-b-4 border-azul-oscuro pb-2">
        <h1 className="text-xl font-extrabold text-azul-oscuro">Instituto LUCIDEN — Registro de calificaciones</h1>
        <p className="text-sm font-semibold">
          {acceso.cursoNombre} · Docente: {acceso.docenteNombre}
        </p>
        <p className="text-xs text-gray-600">
          {RESOLUCION_LUCIDEN} · Emitido el {fechaCorta(hoyBolivia())} · Nota mínima de aprobación: {formatoNota(d.notaMinima)}
        </p>
      </header>

      <section className="mt-4 grid grid-cols-5 gap-2 text-center text-xs">
        {[
          ["Inscritos", String(r.total)],
          ["Promedio del curso", r.promedio === null ? "—" : `${formatoNota(r.promedio)}%`],
          ["Aprobados", `${r.aprobados} (${r.pctAprobados}%)`],
          ["Reprobados", `${r.reprobados} (${r.pctReprobados}%)`],
          ["Abandonos", `${r.abandonos} (${r.pctAbandonos}%)`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-lg bg-sky-50 p-2 ring-1 ring-sky-200">
            <p className="text-gray-600">{k}</p>
            <p className="text-sm font-extrabold text-azul-oscuro">{v}</p>
          </div>
        ))}
      </section>
      {r.pendientes > 0 && (
        <p className="mt-1 text-xs text-gray-600">
          Pendientes de evaluación: {r.pendientes} ({r.pctPendientes}%)
        </p>
      )}

      <table className="mt-4 w-full text-[11px]">
        <thead>
          <tr className="bg-azul-oscuro text-white">
            <th className="px-2 py-1 text-left">N°</th>
            <th className="px-2 py-1 text-left">Estudiante</th>
            {d.evaluaciones.map((e) => (
              <th key={e.id} className="px-2 py-1 text-center">
                {e.nombre}
                <br />
                <span className="font-normal">({e.porcentaje}%)</span>
              </th>
            ))}
            <th className="px-2 py-1 text-center">Promedio</th>
            <th className="px-2 py-1 text-center">Estado</th>
          </tr>
        </thead>
        <tbody>
          {d.filas.map((f, i) => (
            <tr key={f.id} className="border-b border-gray-200">
              <td className="px-2 py-1">{i + 1}</td>
              <td className="px-2 py-1 font-bold">
                {f.apellidos} {f.nombres}
              </td>
              {d.evaluaciones.map((e) => (
                <td key={e.id} className="px-2 py-1 text-center">
                  {f.notas[e.id] !== undefined ? formatoNota(f.notas[e.id]) : "—"}
                </td>
              ))}
              <td className="px-2 py-1 text-center font-extrabold">{f.promedio !== null ? `${formatoNota(f.promedio)}%` : "—"}</td>
              <td className="px-2 py-1 text-center">
                <span className={`rounded-full px-2 py-0.5 font-bold ${CLASE[f.estado]}`}>{TEXTO[f.estado]}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {d.filas.length === 0 && <p className="mt-3 text-xs text-gray-500">No hay estudiantes inscritos.</p>}
      <p className="mt-2 text-[10px] text-gray-500">Promedio final = suma de (nota × porcentaje) de cada evaluación. Los estudiantes con evaluaciones sin nota figuran como Pendiente.</p>
    </div>
  );
}
