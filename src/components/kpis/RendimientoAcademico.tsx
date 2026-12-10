import Link from "next/link";
import type { PanoramaNotas } from "@/lib/notas-global";
import { Apiladas, Barras, Caja, Pastel } from "@/components/kpis/Graficas";
import { resumirCurso } from "@/lib/notas-calculo";

const textoProm = (n: number | null) => (n === null ? "—" : String(n));

/**
 * Análisis de calificaciones para dirección y secretaría: qué docente tiene más aprobados o mejores notas
 * y qué cursos tienen más reprobados o abandono. Todo sale de las notas que ponen los docentes.
 */
export function RendimientoAcademico({ panorama, enfoque = "todo" }: { panorama: PanoramaNotas; enfoque?: "todo" | "docentes" | "cursos" }) {
  const filas = panorama.cursos.flatMap((c) => c.filas);
  const g = resumirCurso(filas);

  if (g.total === 0 || panorama.cursos.every((c) => c.evaluaciones.length === 0)) {
    return (
      <Caja titulo="📊 Rendimiento académico" ayuda="Se llena con las notas que ponen los docentes.">
        <p className="py-4 text-center text-sm text-gray-500">
          Todavía no hay calificaciones registradas. Cuando los docentes creen evaluaciones y pongan notas, aquí verás quién tiene más aprobados, qué cursos tienen más reprobados y más abandono.
        </p>
      </Caja>
    );
  }

  const docentes = panorama.docentes.filter((d) => d.resumen.aprobados + d.resumen.reprobados > 0);
  const pctAprob = (r: { aprobados: number; reprobados: number }) => Math.round((r.aprobados / (r.aprobados + r.reprobados)) * 100);
  const porAprobados = [...docentes].sort((a, b) => pctAprob(b.resumen) - pctAprob(a.resumen));
  const porPromedio = [...docentes].filter((d) => d.resumen.promedio !== null).sort((a, b) => (b.resumen.promedio ?? 0) - (a.resumen.promedio ?? 0));
  const cursosConEstudiantes = panorama.cursos.filter((c) => c.resumen.total > 0);
  const masReprobados = [...cursosConEstudiantes].filter((c) => c.resumen.reprobados > 0).sort((a, b) => b.resumen.pctReprobados - a.resumen.pctReprobados).slice(0, 6);
  const masAbandono = [...cursosConEstudiantes].filter((c) => c.resumen.abandonos > 0).sort((a, b) => b.resumen.pctAbandonos - a.resumen.pctAbandonos).slice(0, 6);
  const mejorCurso = [...cursosConEstudiantes].filter((c) => c.resumen.promedio !== null).sort((a, b) => (b.resumen.promedio ?? 0) - (a.resumen.promedio ?? 0))[0];

  const mejorDocente = porAprobados[0];
  const peorCurso = masReprobados[0];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["✔", "Aprobados", `${g.pctAprobados}%`, `${g.aprobados} de ${g.total}`, "text-emerald-700"],
          ["✘", "Reprobados", `${g.pctReprobados}%`, `${g.reprobados} de ${g.total}`, "text-rose-700"],
          ["⚠", "Abandonos", `${g.pctAbandonos}%`, `${g.abandonos} de ${g.total}`, "text-amber-700"],
          ["⭐", "Promedio general", textoProm(g.promedio), `${g.pendientes} aún pendientes`, "text-azul-oscuro"],
        ].map(([i, t, v, s, c]) => (
          <div key={t} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-md shadow-azul-medio/10 ring-1 ring-sky-100">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sky-100 text-2xl" aria-hidden>{i}</span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-gray-500">{t}</p>
              <p className={`text-2xl font-extrabold ${c}`}>{v}</p>
              <p className="text-[11px] text-gray-500">{s}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {enfoque !== "docentes" && (
          <Caja titulo="Estado de los estudiantes" ayuda="Cada estudiante en cada curso que cursa." conclusion={mejorCurso ? `«${mejorCurso.nombre}» tiene el mejor promedio (${textoProm(mejorCurso.resumen.promedio)}).` : undefined}>
            <Pastel unidad="estudiantes" partes={[
              { nombre: "Aprobados", valor: g.aprobados, color: "#10b981" },
              { nombre: "Reprobados", valor: g.reprobados, color: "#f43f5e" },
              { nombre: "Abandono", valor: g.abandonos, color: "#fbbf24" },
              { nombre: "Pendientes", valor: g.pendientes, color: "#cbd5e1" },
            ]} />
          </Caja>
        )}

        {enfoque !== "cursos" && (
          <Caja
            titulo="👩‍🏫 Docentes con más aprobados"
            ayuda="Porcentaje de aprobados entre quienes ya tienen nota final."
            conclusion={mejorDocente ? `${mejorDocente.nombre} lidera con ${pctAprob(mejorDocente.resumen)}% de aprobados.` : undefined}
          >
            <Barras color="bg-emerald-500" datos={porAprobados.slice(0, 8).map((d) => ({ nombre: d.nombre, valor: pctAprob(d.resumen), texto: `${pctAprob(d.resumen)}% (${d.resumen.aprobados}/${d.resumen.aprobados + d.resumen.reprobados})` }))} vacio="Aún no hay notas finales." />
          </Caja>
        )}

        {enfoque !== "cursos" && (
          <Caja titulo="⭐ Docentes con mejores notas" ayuda="Promedio de las notas finales de sus estudiantes." conclusion={porPromedio[0] ? `${porPromedio[0].nombre} tiene el promedio más alto (${textoProm(porPromedio[0].resumen.promedio)}).` : undefined}>
            <Barras datos={porPromedio.slice(0, 8).map((d) => ({ nombre: d.nombre, valor: d.resumen.promedio ?? 0, texto: textoProm(d.resumen.promedio) }))} vacio="Aún no hay notas finales." />
          </Caja>
        )}

        {enfoque !== "docentes" && (
          <Caja titulo="📉 Cursos con más reprobados" ayuda="Porcentaje de estudiantes reprobados." conclusion={peorCurso ? `En «${peorCurso.nombre}» reprueba el ${peorCurso.resumen.pctReprobados}%: conviene revisar con ${peorCurso.docenteNombre}.` : "Ningún curso tiene reprobados por ahora."}>
            <Barras color="bg-rose-500" datos={masReprobados.map((c) => ({ nombre: c.nombre, valor: c.resumen.pctReprobados, texto: `${c.resumen.pctReprobados}% (${c.resumen.reprobados}/${c.resumen.total})` }))} vacio="Ningún curso tiene reprobados." />
          </Caja>
        )}

        {enfoque !== "docentes" && (
          <Caja titulo="🚪 Cursos con más abandono" ayuda="Porcentaje de estudiantes que dejaron el curso." conclusion={masAbandono[0] ? `«${masAbandono[0].nombre}» pierde al ${masAbandono[0].resumen.pctAbandonos}% de sus estudiantes.` : "Ningún curso tiene abandonos."}>
            <Barras color="bg-amber-400" datos={masAbandono.map((c) => ({ nombre: c.nombre, valor: c.resumen.pctAbandonos, texto: `${c.resumen.pctAbandonos}% (${c.resumen.abandonos}/${c.resumen.total})` }))} vacio="Ningún curso tiene abandonos." />
          </Caja>
        )}

        {enfoque !== "docentes" && (
          <Caja titulo="Todos los cursos" ayuda="Aprobados / reprobados / abandono / pendientes.">
            <Apiladas
              partes={[
                { nombre: "Aprobados", color: "#10b981" },
                { nombre: "Reprobados", color: "#f43f5e" },
                { nombre: "Abandono", color: "#fbbf24" },
                { nombre: "Pendientes", color: "#cbd5e1" },
              ]}
              filas={cursosConEstudiantes.map((c) => ({ nombre: c.nombre, valores: [c.resumen.aprobados, c.resumen.reprobados, c.resumen.abandonos, c.resumen.pendientes] }))}
            />
          </Caja>
        )}
      </div>

      <p className="text-sm text-gray-600">
        Para ver el detalle de cada docente y sus estudiantes entra a{" "}
        <Link href="/secretaria/docentes?vista=notas" className="font-bold text-azul-brillante hover:underline">Docentes → Calificaciones</Link>; el reporte de cada estudiante está en{" "}
        <Link href="/secretaria/estudiantes/calificaciones" className="font-bold text-azul-brillante hover:underline">Estudiantes → Calificaciones</Link>.
      </p>
    </div>
  );
}
