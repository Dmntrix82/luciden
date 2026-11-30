import type { Metadata } from "next";
import Link from "next/link";
import { obtenerCobranza, nombreCompleto } from "@/lib/panel-datos";
import { fechaCorta } from "@/lib/bolivia";
import { InsigniaCobro, Seccion, TituloPagina } from "@/components/panel/Piezas";

export const metadata: Metadata = { title: "Estudiantes — Dirección" };

export default async function PaginaEstudiantesDirectora({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; curso?: string }>;
}) {
  const { q = "", curso = "" } = await searchParams;
  const { filas } = await obtenerCobranza();

  const cursos = Array.from(new Set(filas.map((f) => f.cursoNombre).filter(Boolean))) as string[];
  const buscar = q.trim().toLowerCase();
  const visibles = filas.filter((f) => {
    if (curso && f.cursoNombre !== curso) return false;
    if (!buscar) return true;
    return `${nombreCompleto(f.estudiante)} ${f.estudiante.cedula_identidad} ${f.estudiante.codigo_estudiante}`
      .toLowerCase()
      .includes(buscar);
  });

  return (
    <div className="flex flex-col gap-6">
      <TituloPagina titulo="Estudiantes" descripcion={`${filas.length} registrados. Toca un nombre para ver contactos y pagos.`} />

      <form className="flex flex-wrap gap-2" action="/admin-contenido/estudiantes">
        <input
          name="q"
          defaultValue={q}
          placeholder="Buscar por nombre, carnet o código…"
          className="w-72 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm shadow-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30"
        />
        <select
          name="curso"
          defaultValue={curso}
          className="rounded-full border border-gray-200 bg-white px-4 py-2 text-sm shadow-sm"
        >
          <option value="">Todos los cursos</option>
          {cursos.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <button className="rounded-full bg-azul-brillante px-5 py-2 text-sm font-bold text-white shadow-lg shadow-azul-brillante/30 transition-all hover:-translate-y-0.5 active:scale-95">
          Buscar
        </button>
      </form>

      <Seccion titulo={`${visibles.length} resultado(s)`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-gray-400">
              <tr>
                <th className="pb-2">Estudiante</th>
                <th className="pb-2">Curso</th>
                <th className="pb-2">Mensualidad</th>
                <th className="pb-2">Próximo vencimiento</th>
                <th className="pb-2">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {visibles.map((f) => (
                <tr key={f.estudiante.id} className="transition-colors hover:bg-sky-50/60">
                  <td className="py-3 font-semibold">
                    <Link href={`/admin-contenido/estudiantes/${f.estudiante.id}`} className="text-azul-oscuro hover:underline">
                      {nombreCompleto(f.estudiante)}
                    </Link>
                  </td>
                  <td className="py-3 text-gray-600">{f.cursoNombre ?? "—"}</td>
                  <td className="py-3 text-gray-600">Bs. {Number(f.estudiante.mensualidad).toFixed(2)}</td>
                  <td className="py-3 text-gray-600">{f.cobro.vencimiento ? fechaCorta(f.cobro.vencimiento) : "—"}</td>
                  <td className="py-3">
                    <InsigniaCobro estado={f.cobro.estado} dias={f.cobro.diasParaVencer} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {visibles.length === 0 && <p className="py-6 text-center text-gray-500">Sin resultados.</p>}
        </div>
      </Seccion>
    </div>
  );
}
