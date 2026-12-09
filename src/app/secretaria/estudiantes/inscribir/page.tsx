import type { Metadata } from "next";
import Link from "next/link";
import { obtenerCobranza, apellidosNombres } from "@/lib/panel-datos";
import { TituloPagina } from "@/components/panel/Piezas";

export const metadata: Metadata = { title: "Inscribir a un curso — Secretaría" };

const sinTildes = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Para quien ya está registrado: se busca por nombre o carnet y se elige el curso. */
export default async function PaginaBuscarParaInscribir({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const { filas } = await obtenerCobranza();
  const palabras = sinTildes(q).split(/\s+/).filter(Boolean);
  const encontrados = filas
    .filter((f) => {
      const texto = sinTildes(`${apellidosNombres(f.estudiante)} ${f.estudiante.cedula_identidad ?? ""} ${f.estudiante.codigo_estudiante}`);
      return palabras.every((p) => texto.includes(p));
    })
    .sort((a, b) => apellidosNombres(a.estudiante).localeCompare(apellidosNombres(b.estudiante)));
  const visibles = encontrados.slice(0, 30);

  return (
    <div className="flex flex-col gap-4">
      <Link href="/secretaria/estudiantes" className="text-sm font-bold text-azul-brillante hover:underline">
        ← Volver a estudiantes
      </Link>
      <TituloPagina titulo="Inscribir a un curso" descripcion="Busca a la persona que ya está registrada. No hace falta escribir sus datos otra vez." />

      <form action="/secretaria/estudiantes/inscribir" className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} autoFocus placeholder="🔎 Escribe su nombre, apellido o carnet…" aria-label="Buscar estudiante" className="min-w-0 flex-1 rounded-2xl border border-gray-200 bg-white px-5 py-3.5 text-lg shadow-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30" />
        <button className="rounded-2xl bg-azul-brillante px-6 py-3.5 text-base font-extrabold text-white shadow-lg active:scale-95">Buscar</button>
      </form>

      <ul className="flex flex-col gap-2">
        {visibles.map((f) => (
          <li key={f.estudiante.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow ring-1 ring-sky-100">
            <div className="min-w-0">
              <p className="truncate font-extrabold text-azul-oscuro">{apellidosNombres(f.estudiante)}</p>
              <p className="text-sm text-gray-500">
                CI {f.estudiante.cedula_identidad ?? "sin registrar"} · {f.cursos.length ? f.cursos.join(", ") : "Sin curso todavía"}
              </p>
            </div>
            <Link href={`/secretaria/estudiantes/${f.estudiante.id}/inscribir`} className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white shadow active:scale-95">
              Inscribir a un curso →
            </Link>
          </li>
        ))}
      </ul>
      {encontrados.length > visibles.length && <p className="text-center text-sm text-gray-500">Hay {encontrados.length - visibles.length} más: escribe su nombre para encontrarlo.</p>}
      {encontrados.length === 0 && (
        <div className="rounded-3xl bg-white p-6 text-center shadow ring-1 ring-sky-100">
          <p className="font-extrabold text-azul-oscuro">No se encontró a nadie con «{q}».</p>
          <Link href="/secretaria/estudiantes/nuevo" className="mt-3 inline-block rounded-xl bg-azul-brillante px-5 py-3 font-extrabold text-white shadow-lg active:scale-95">
            ➕ Es nuevo: registrarlo
          </Link>
        </div>
      )}
    </div>
  );
}
