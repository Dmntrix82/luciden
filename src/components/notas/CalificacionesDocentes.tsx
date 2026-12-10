import type { PanoramaNotas } from "@/lib/notas-global";
import { RendimientoAcademico } from "@/components/kpis/RendimientoAcademico";
import { BarraEstados, ChipsResumen, InsigniaEstado, textoPromedio } from "@/components/notas/PiezasNotas";

/** Por docente: cada curso suyo y cómo van sus estudiantes. */
export function CalificacionesDocentes({ panorama, buscar }: { panorama: PanoramaNotas; buscar: string }) {
  const docentes = panorama.docentes.filter((d) => !buscar || d.nombre.toLowerCase().includes(buscar));
  return (
    <div className="flex flex-col gap-4">
      {panorama.faltaSql && (
        <p className="rounded-2xl bg-amber-50 p-4 text-sm font-semibold text-amber-800">
          Aún no se activó el módulo de notas en la base de datos (ejecutar aplicar_pagos_notas.sql).
        </p>
      )}
      <RendimientoAcademico panorama={panorama} enfoque="docentes" />
      {docentes.map((d) => (
        <section key={d.id} className="rounded-3xl bg-white p-5 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-extrabold text-azul-oscuro">{d.nombre}</h3>
              <p className="text-xs text-gray-500">
                {d.cursos.length} curso(s) · {d.resumen.total} estudiante(s) · Promedio general{" "}
                <b className="text-azul-oscuro">{textoPromedio(d.resumen.promedio)}</b>
              </p>
            </div>
            <div className="w-full max-w-xs">
              <BarraEstados r={d.resumen} />
              <p className="mt-1 text-right text-xs font-bold text-emerald-700">{d.resumen.pctAprobados}% aprobados</p>
            </div>
          </div>

          {d.cursos.length === 0 && <p className="text-sm text-gray-400">Sin cursos asignados.</p>}
          <div className="flex flex-col gap-3">
            {d.cursos.map((c) => (
              <details key={c.id} className="group rounded-2xl border border-gray-100 bg-sky-50/40 p-4">
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-azul-oscuro">{c.nombre}</p>
                    <p className="text-xs text-gray-500">
                      {c.resumen.total} estudiantes · Promedio <b>{textoPromedio(c.resumen.promedio)}</b> · Mínima {c.notaMinima}
                      {c.evaluaciones.length === 0 ? " · Sin evaluaciones aún" : c.sumaPorcentajes !== 100 ? ` · Porcentajes suman ${c.sumaPorcentajes}%` : ` · ${c.evaluaciones.length} evaluaciones`}
                    </p>
                  </div>
                  <ChipsResumen r={c.resumen} />
                </summary>
                <div className="mt-3">
                  <BarraEstados r={c.resumen} />
                  {c.filas.length > 0 && (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full min-w-[28rem] text-sm">
                        <thead>
                          <tr className="text-left text-xs uppercase text-gray-500">
                            <th className="py-1">Estudiante</th>
                            <th className="py-1">Notas puestas</th>
                            <th className="py-1">Promedio</th>
                            <th className="py-1">Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {c.filas.map((f) => (
                            <tr key={f.id} className="border-t border-sky-100">
                              <td className="py-1.5 font-semibold text-gray-800">{f.apellidos} {f.nombres}</td>
                              <td className="py-1.5 text-gray-600">{c.evaluaciones.length - f.faltan}/{c.evaluaciones.length}</td>
                              <td className="py-1.5 font-extrabold text-azul-oscuro">{textoPromedio(f.promedio)}</td>
                              <td className="py-1.5"><InsigniaEstado estado={f.estado} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </details>
            ))}
          </div>
        </section>
      ))}
      {docentes.length === 0 && <p className="py-6 text-center text-gray-500">No hay docentes con ese filtro.</p>}
    </div>
  );
}
