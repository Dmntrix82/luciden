import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { fechaCorta, horaMarca } from "@/lib/bolivia";
import { ESTADO_LLEGADA, tiempo } from "@/lib/puntualidad";
import { Seccion, TituloPagina } from "@/components/panel/Piezas";

export const metadata: Metadata = { title: "Asistencias del docente — Dirección" };

const hhmm = (h?: string | null) => (h ? h.slice(0, 5) : "—");

/** Todas las marcas de un docente: fecha, entrada, salida, puntualidad y tiempo extra. */
export default async function PaginaAsistenciasDocente({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mes?: string }> }) {
  const { id } = await params;
  const { mes } = await searchParams;
  const supabase = await crearClienteServidor();
  const [{ data: docente }, { data }] = await Promise.all([
    supabase.from("docentes").select("nombres").eq("id", id).maybeSingle(),
    supabase.from("asistencia_docentes").select("*").eq("docente_id", id).order("fecha", { ascending: false }).limit(1000),
  ]);
  if (!docente) notFound();

  const todas = data ?? [];
  const meses = [...new Set(todas.map((m) => m.fecha.slice(0, 7)))];
  const filtro = mes && meses.includes(mes) ? mes : null;
  const filas = filtro ? todas.filter((m) => m.fecha.startsWith(filtro)) : todas;
  const atraso = filas.reduce((s, m) => s + (m.minutos_atraso ?? 0), 0);
  const extra = filas.reduce((s, m) => s + (m.minutos_extra ?? 0), 0);

  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin-contenido/kpis/docentes" className="text-sm font-bold text-azul-brillante hover:underline">
        ← Volver a indicadores de docentes
      </Link>
      <TituloPagina titulo={docente.nombres} descripcion="Todas sus asistencias." />

      <div className="flex flex-wrap gap-1.5">
        {[null, ...meses].map((m) => (
          <Link key={m ?? "todo"} href={`/admin-contenido/kpis/docente/${id}${m ? `?mes=${m}` : ""}`} className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${filtro === m ? "bg-azul-oscuro text-white" : "bg-white text-gray-600 ring-1 ring-sky-100"}`}>
            {m ?? "Todo"}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Días marcados", filas.length],
          ["Llegadas tarde", filas.filter((m) => m.estado_llegada === "tarde").length],
          ["Atraso acumulado", tiempo(atraso)],
          ["Tiempo extra", tiempo(extra)],
        ].map(([t, v]) => (
          <div key={t} className="rounded-2xl bg-white p-4 shadow ring-1 ring-sky-100">
            <p className="text-2xl font-extrabold text-azul-oscuro">{v}</p>
            <p className="text-xs font-bold uppercase text-gray-500">{t}</p>
          </div>
        ))}
      </div>

      <Seccion titulo={`${filas.length} registro(s)`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase text-gray-400">
              <tr>
                {["Fecha", "Le tocaba", "Entrada", "Salida", "Llegada", "Atraso", "Extra"].map((t) => (
                  <th key={t} className="pb-2">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filas.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 font-bold">{fechaCorta(m.fecha)}</td>
                  <td className="py-2.5 text-gray-500">{m.programada_entrada ? `${hhmm(m.programada_entrada)}–${hhmm(m.programada_salida)}` : "Sin horario"}</td>
                  <td className="py-2.5 font-mono">{horaMarca(m.hora_llegada, m.origen)}</td>
                  <td className="py-2.5 font-mono">{m.hora_salida ? horaMarca(m.hora_salida, m.origen) : "—"}</td>
                  <td className="py-2.5">
                    {m.estado_llegada ? <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${ESTADO_LLEGADA[m.estado_llegada].clase}`}>{ESTADO_LLEGADA[m.estado_llegada].texto}</span> : "—"}
                  </td>
                  <td className="py-2.5 font-bold text-rose-600">{m.minutos_atraso ? tiempo(m.minutos_atraso) : "—"}</td>
                  <td className="py-2.5 font-bold text-violet-700">{m.minutos_extra ? tiempo(m.minutos_extra) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {filas.length === 0 && <p className="py-6 text-center text-gray-500">Sin registros.</p>}
        </div>
      </Seccion>
    </div>
  );
}
