import type { Metadata } from "next";
import { obtenerIndicadores } from "@/lib/indicadores";
import { BarraPorcentaje, GraficoBarras, Seccion, TarjetaKpi, TituloPagina } from "@/components/panel/Piezas";
import {
  IconoAlerta,
  IconoBirrete,
  IconoDinero,
  IconoEstrella,
  IconoGrafico,
} from "@/components/ui/IconosEducativos";

export const metadata: Metadata = { title: "Indicadores — Dirección" };

const ESTILO_TONO = {
  alerta: "border-red-200 bg-red-50 text-red-800",
  oportunidad: "border-emerald-200 bg-emerald-50 text-emerald-800",
  info: "border-sky-200 bg-sky-50 text-sky-800",
} as const;

export default async function PaginaIndicadores() {
  const ind = await obtenerIndicadores();
  const ganando = ind.margen >= 0;

  return (
    <div className="flex flex-col gap-8">
      <TituloPagina
        titulo="Indicadores"
        descripcion="Cómo va el instituto: dinero, estudiantes y efectividad de los docentes."
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <TarjetaKpi indice={0} tema="azul" etiqueta="Ingresos del mes" valor={`Bs. ${ind.ingresoMes.toFixed(0)}`}
          detalle={ind.variacionIngreso === null ? "Sin mes anterior" : `${ind.variacionIngreso >= 0 ? "▲" : "▼"} ${Math.abs(ind.variacionIngreso)}% vs. mes anterior`}
          icono={<IconoDinero className="h-6 w-6" />} />
        <TarjetaKpi indice={1} tema="violeta" etiqueta="Sueldos de docentes" valor={`Bs. ${ind.totalSueldos.toFixed(0)}`}
          detalle="Se registran en la pestaña Docentes" icono={<IconoBirrete className="h-6 w-6" />} />
        <TarjetaKpi indice={2} tema={ganando ? "verde" : "rojo"} etiqueta={ganando ? "Ganando este mes" : "Perdiendo este mes"}
          valor={`Bs. ${ind.margen.toFixed(0)}`} detalle="Ingresos − sueldos (sin otros gastos)" icono={<IconoGrafico className="h-6 w-6" />} />
        <TarjetaKpi indice={3} tema={ind.morososPct && ind.morososPct > 20 ? "rojo" : "naranja"} etiqueta="Estudiantes morosos"
          valor={ind.morososPct === null ? "—" : `${ind.morososPct}%`} detalle={`${ind.resumen.vencido} sin acceso`} icono={<IconoAlerta className="h-6 w-6" />} />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Seccion titulo="Ingresos por mes (Bs.)" descripcion="Pagos registrados en los últimos 6 meses.">
          <GraficoBarras datos={ind.serieIngresos} prefijo="" color="from-sky-400 to-azul-brillante" />
        </Seccion>
        <Seccion titulo="Nuevos inscritos por mes" descripcion="Según la fecha de inscripción.">
          <GraficoBarras datos={ind.serieAltas} color="from-emerald-300 to-teal-500" />
        </Seccion>
      </div>

      <Seccion titulo="Sugerencias para decidir" descripcion="Reglas automáticas orientativas: úsalas como punto de partida, no como veredicto.">
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {ind.sugerencias.map((s, i) => (
            <li key={i} className={`entrada rounded-2xl border p-4 ${ESTILO_TONO[s.tono]}`} style={{ animationDelay: `${i * 60}ms` }}>
              <p className="flex items-center gap-2 font-bold">
                <IconoEstrella className="h-4 w-4 shrink-0" /> {s.titulo}
              </p>
              <p className="mt-1 text-sm opacity-90">{s.detalle}</p>
            </li>
          ))}
        </ul>
      </Seccion>

      <Seccion titulo="Efectividad de docentes" descripcion="Puntaje 0–100: asistencia de estudiantes (30%), aprobación (30%), retención (20%) y pagos al día (20%).">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-gray-400">
              <tr>
                <th className="pb-2">Docente</th>
                <th className="pb-2">Estudiantes</th>
                <th className="pb-2">Asistencia</th>
                <th className="pb-2">Aprobación</th>
                <th className="pb-2">Retención</th>
                <th className="pb-2">Al día</th>
                <th className="pb-2">Días asistidos (30 d)</th>
                <th className="pb-2 text-right">Puntaje</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {[...ind.porDocente].sort((a, b) => (b.puntaje ?? -1) - (a.puntaje ?? -1)).map((d) => (
                <tr key={d.id} className="hover:bg-sky-50/60">
                  <td className="py-3 font-semibold text-azul-oscuro">{d.nombre}</td>
                  <td className="py-3">{d.estudiantes}</td>
                  <td className="py-3"><BarraPorcentaje valor={d.asistenciaPct} color="bg-sky-500" /></td>
                  <td className="py-3"><BarraPorcentaje valor={d.aprobacionPct} color="bg-emerald-500" /></td>
                  <td className="py-3"><BarraPorcentaje valor={d.retencionPct} color="bg-violet-500" /></td>
                  <td className="py-3"><BarraPorcentaje valor={d.alDiaPct} color="bg-amber-500" /></td>
                  <td className="py-3">{d.diasAsistidos30}</td>
                  <td className="py-3 text-right">
                    <span className={`rounded-full px-3 py-1 text-xs font-extrabold text-white ${d.puntaje === null ? "bg-gray-300" : d.puntaje >= 70 ? "bg-emerald-500" : d.puntaje >= 50 ? "bg-amber-500" : "bg-red-500"}`}>
                      {d.puntaje ?? "—"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {ind.porDocente.length === 0 && <p className="py-4 text-gray-500">Sin docentes registrados.</p>}
        </div>
      </Seccion>

      <Seccion titulo="Cursos" descripcion="Inscritos, ingreso mensual esperado y abandono por curso.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-gray-400">
              <tr>
                <th className="pb-2">Curso</th>
                <th className="pb-2">Docente</th>
                <th className="pb-2">Inscritos</th>
                <th className="pb-2">Mensualidad prom.</th>
                <th className="pb-2">Ingreso esperado</th>
                <th className="pb-2">Abandono</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {[...ind.porCurso].sort((a, b) => b.inscritos - a.inscritos).map((c) => (
                <tr key={c.id} className="hover:bg-sky-50/60">
                  <td className="py-3 font-semibold text-azul-oscuro">{c.nombre}</td>
                  <td className="py-3 text-gray-600">{c.docente ?? "—"}</td>
                  <td className="py-3 font-bold">{c.inscritos}</td>
                  <td className="py-3">Bs. {c.mensualidadPromedio.toFixed(0)}</td>
                  <td className="py-3 font-semibold text-emerald-600">Bs. {c.ingresoEsperado.toFixed(0)}</td>
                  <td className="py-3">{c.abandonoPct === null ? "—" : `${c.abandonoPct}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Seccion>
    </div>
  );
}
