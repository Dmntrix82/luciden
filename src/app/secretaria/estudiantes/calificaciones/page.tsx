import type { Metadata } from "next";
import Link from "next/link";
import { cargarPanoramaNotas } from "@/lib/notas-global";
import { promedioDe } from "@/lib/notas-global";
import { InsigniaEstado, textoPromedio } from "@/components/notas/PiezasNotas";
import { Seccion, TituloPagina } from "@/components/panel/Piezas";
import type { EstadoEstudiante } from "@/lib/notas-calculo";

export const metadata: Metadata = { title: "Calificaciones de estudiantes" };
export const dynamic = "force-dynamic";

const POR_PAGINA = 30;

export default async function PaginaCalificacionesEstudiantes({ searchParams }: { searchParams: Promise<{ q?: string; estado?: string; p?: string }> }) {
  const { q = "", estado = "todos", p = "1" } = await searchParams;
  const panorama = await cargarPanoramaNotas();
  if (!panorama) return <p className="text-gray-500">No tienes permiso para ver las calificaciones.</p>;

  const porEstudiante = new Map<string, { id: string; nombre: string; cursos: { curso: string; promedio: number | null; estado: EstadoEstudiante }[] }>();
  for (const c of panorama.cursos) {
    for (const f of c.filas) {
      const e = porEstudiante.get(f.id) ?? { id: f.id, nombre: `${f.apellidos} ${f.nombres}`, cursos: [] };
      e.cursos.push({ curso: c.nombre, promedio: f.promedio, estado: f.estado });
      porEstudiante.set(f.id, e);
    }
  }
  const buscar = q.trim().toLowerCase();
  const todos = Array.from(porEstudiante.values())
    .filter((e) => !buscar || e.nombre.toLowerCase().includes(buscar))
    .filter((e) => estado === "todos" || e.cursos.some((c) => c.estado === estado))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const pagina = Math.max(1, Number(p) || 1);
  const visibles = todos.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const paginas = Math.max(1, Math.ceil(todos.length / POR_PAGINA));
  const url = (o: { estado?: string; p?: number }) => `/secretaria/estudiantes/calificaciones?estado=${o.estado ?? estado}&p=${o.p ?? 1}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  const FILTROS = [["todos", "Todos"], ["reprobado", "Con reprobados"], ["abandono", "Con abandono"], ["pendiente", "Con notas pendientes"], ["aprobado", "Con aprobados"]];

  return (
    <div className="flex flex-col gap-6">
      <Link href="/secretaria/estudiantes" className="text-sm font-bold text-azul-brillante hover:underline">← Volver a estudiantes</Link>
      <TituloPagina titulo="Calificaciones" descripcion="Cómo va cada estudiante en todos sus cursos. Toca un nombre para ver (e imprimir) su reporte para los padres de familia." />

      <form action="/secretaria/estudiantes/calificaciones" className="flex flex-wrap gap-2">
        <input type="hidden" name="estado" value={estado} />
        <input name="q" defaultValue={q} placeholder="🔎 Buscar estudiante…" className="w-full max-w-md rounded-full border border-gray-200 bg-white px-5 py-3 text-sm shadow-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30" />
      </form>
      <div className="flex flex-wrap gap-2">
        {FILTROS.map(([k, t]) => (
          <Link key={k} href={url({ estado: k })} className={`rounded-full px-4 py-2 text-sm font-bold ${estado === k ? "bg-azul-brillante text-white shadow" : "bg-white text-gray-600 ring-1 ring-sky-100 hover:bg-sky-50"}`}>{t}</Link>
        ))}
      </div>

      <Seccion titulo={`${todos.length} estudiante(s)`}>
        <ul className="flex flex-col divide-y divide-gray-100">
          {visibles.map((e) => {
            const prom = promedioDe(e.cursos.flatMap((c) => (c.promedio === null ? [] : [c.promedio])));
            return (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <Link href={`/secretaria/estudiantes/${e.id}/calificaciones`} className="font-bold text-azul-oscuro hover:text-azul-brillante hover:underline">{e.nombre}</Link>
                  <p className="text-xs text-gray-500">{e.cursos.length} curso(s) · Promedio general {textoPromedio(prom)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {e.cursos.map((c) => (
                    <span key={c.curso} className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 py-0.5 pl-2.5 pr-1 text-xs font-bold text-sky-900">
                      {c.curso} {textoPromedio(c.promedio)} <InsigniaEstado estado={c.estado} />
                    </span>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
        {visibles.length === 0 && <p className="py-6 text-center text-gray-500">No hay estudiantes con ese filtro.</p>}
        {paginas > 1 && (
          <div className="mt-4 flex items-center justify-center gap-3 text-sm font-bold">
            {pagina > 1 && <Link href={url({ p: pagina - 1 })} className="text-azul-brillante hover:underline">← Anterior</Link>}
            <span className="text-gray-500">Página {pagina} de {paginas}</span>
            {pagina < paginas && <Link href={url({ p: pagina + 1 })} className="text-azul-brillante hover:underline">Siguiente →</Link>}
          </div>
        )}
      </Seccion>
    </div>
  );
}
