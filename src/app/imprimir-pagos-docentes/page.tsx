import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RESOLUCION_LUCIDEN } from "@/lib/contenido-config";
import { cargarLiquidacion, mesValido, quienPaga } from "@/lib/pagos-docentes";
import { dinero, horasMinutos } from "@/lib/pagos-calculo";
import { BotonImprimir } from "@/components/planificacion/BotonImprimir";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "pagos-docentes-luciden", robots: { index: false } };

const hhmm = (h: string | null) => (h ? h.slice(0, 5) : "—");

export default async function ImprimirPagosDocentes({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  if (!(await quienPaga())) notFound();
  const mes = mesValido((await searchParams).mes);
  const liq = await cargarLiquidacion(mes);
  const t = liq.totales;

  return (
    <div className="mx-auto max-w-4xl bg-white p-6 text-gray-900 print:max-w-none print:p-0">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <p className="text-sm text-gray-600">Vista previa del reporte. Elige «Guardar como PDF» al imprimir.</p>
        <BotonImprimir />
      </div>

      <header className="border-b-4 border-azul-oscuro pb-2">
        <h1 className="text-xl font-extrabold text-azul-oscuro">Instituto LUCIDEN — Pagos a docentes</h1>
        <p className="text-sm font-semibold">{liq.etiqueta}</p>
        <p className="text-xs text-gray-600">{RESOLUCION_LUCIDEN}</p>
      </header>

      <section className="mt-4 grid grid-cols-4 gap-2 text-center text-xs">
        {[
          ["Docentes", String(t.docentes)],
          ["Horas acumuladas", horasMinutos(t.minutos)],
          ["Total a pagar", dinero(t.total)],
          ["Registros", String(t.registros)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-lg bg-sky-50 p-2 ring-1 ring-sky-200">
            <p className="text-gray-600">{k}</p>
            <p className="text-sm font-extrabold text-azul-oscuro">{v}</p>
          </div>
        ))}
      </section>

      <h2 className="mt-5 border-b-2 border-azul-oscuro pb-1 text-sm font-extrabold uppercase text-azul-oscuro">Resumen general de pagos</h2>
      <table className="mt-1 w-full text-[11px]">
        <thead>
          <tr className="bg-azul-oscuro text-white">
            {["N°", "Docente", "Curso", "Tarifa", "Horas", "Tardanza", "Anticip.", "Total a pagar"].map((c) => (
              <th key={c} className="px-2 py-1 text-left font-extrabold">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {liq.docentes.map((d, i) => (
            <tr key={d.id} className="border-b border-gray-200">
              <td className="px-2 py-1">{i + 1}</td>
              <td className="px-2 py-1 font-bold">{d.nombre}</td>
              <td className="px-2 py-1">{d.cursos}</td>
              <td className="px-2 py-1">{d.tarifa === null ? "Sin tarifa" : dinero(d.tarifa)}</td>
              <td className="px-2 py-1">{horasMinutos(d.minutos)}</td>
              <td className="px-2 py-1">{horasMinutos(d.tardanza)}</td>
              <td className="px-2 py-1">{horasMinutos(d.anticipacion)}</td>
              <td className="px-2 py-1 text-right font-extrabold">{dinero(d.total)}</td>
            </tr>
          ))}
          <tr className="bg-amber-100 font-extrabold">
            <td colSpan={4} className="px-2 py-1.5 text-right">
              TOTAL:
            </td>
            <td className="px-2 py-1.5">{horasMinutos(t.minutos)}</td>
            <td className="px-2 py-1.5">{horasMinutos(t.tardanza)}</td>
            <td className="px-2 py-1.5">{horasMinutos(t.anticipacion)}</td>
            <td className="px-2 py-1.5 text-right">{dinero(t.total)}</td>
          </tr>
        </tbody>
      </table>
      <p className="mt-1 text-[10px] text-gray-500">Total a pagar = horas trabajadas × tarifa por hora. No hay pago adicional por llegar antes o salir después. Registros incompletos: {t.incompletos} (no se pagan).</p>

      <h2 className="mt-6 border-b-2 border-azul-oscuro pb-1 text-sm font-extrabold uppercase text-azul-oscuro">Detalle de asistencia por docente</h2>
      {liq.docentes
        .filter((d) => d.registros > 0)
        .map((d) => (
          <section key={d.id} className="mt-3 break-inside-avoid">
            <h3 className="text-xs font-extrabold text-azul-oscuro">
              {d.nombre} <span className="font-normal text-gray-600">— {d.cursos} — {d.tarifa === null ? "sin tarifa" : `${dinero(d.tarifa)}/h`}</span>
            </h3>
            <table className="mt-0.5 w-full text-[10px]">
              <thead>
                <tr className="bg-sky-100">
                  {["Fecha", "Ingreso", "Salida", "Horas trabajadas", "Tardanza", "Anticipación"].map((c) => (
                    <th key={c} className="px-2 py-0.5 text-left font-extrabold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {liq.registros
                  .filter((r) => r.docenteId === d.id)
                  .map((r) => (
                    <tr key={r.id} className="border-b border-gray-100">
                      <td className="px-2 py-0.5">{r.fecha.split("-").reverse().join("/")}</td>
                      <td className="px-2 py-0.5">{hhmm(r.ingreso)}</td>
                      <td className="px-2 py-0.5">{hhmm(r.salida)}</td>
                      <td className="px-2 py-0.5">{r.incompleto ? "Incompleto" : horasMinutos(r.minutos)}</td>
                      <td className="px-2 py-0.5">{horasMinutos(r.tardanza)}</td>
                      <td className="px-2 py-0.5">{horasMinutos(r.anticipacion)}</td>
                    </tr>
                  ))}
                <tr className="bg-gray-50 font-extrabold">
                  <td colSpan={3} className="px-2 py-0.5 text-right">
                    Total:
                  </td>
                  <td className="px-2 py-0.5">{horasMinutos(d.minutos)}</td>
                  <td className="px-2 py-0.5">{horasMinutos(d.tardanza)}</td>
                  <td className="px-2 py-0.5">{horasMinutos(d.anticipacion)} · {dinero(d.total)}</td>
                </tr>
              </tbody>
            </table>
          </section>
        ))}
    </div>
  );
}
