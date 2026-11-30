import type { Metadata } from "next";
import Link from "next/link";
import { crearClienteServidor } from "@/lib/supabase/server";
import { Seccion, TituloPagina } from "@/components/panel/Piezas";
import { AccionesSolicitud } from "@/components/panel/AccionesSolicitud";
import { fechaCorta } from "@/lib/bolivia";

export const metadata: Metadata = { title: "Solicitudes — Secretaría" };

const FILTROS = [
  { clave: "pendiente", etiqueta: "Pendientes" },
  { clave: "atendida", etiqueta: "Entregadas" },
  { clave: "rechazada", etiqueta: "No atendidas" },
  { clave: "todas", etiqueta: "Todas" },
] as const;

const ESTILO = {
  pendiente: "bg-amber-100 text-amber-800",
  atendida: "bg-emerald-100 text-emerald-700",
  rechazada: "bg-rose-100 text-rose-700",
} as const;
const TEXTO = { pendiente: "Pendiente", atendida: "Entregado", rechazada: "No atendida" } as const;

interface Fila {
  id: string;
  descripcion: string;
  estado: "pendiente" | "atendida" | "rechazada";
  respuesta: string | null;
  created_at: string;
  docentes: { nombres: string } | null;
  cursos: { nombre: string } | null;
}

export default async function PaginaSolicitudes({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  const { estado = "pendiente" } = await searchParams;
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("solicitudes_material")
    .select("id, descripcion, estado, respuesta, created_at, docentes(nombres), cursos(nombre)")
    .order("created_at", { ascending: false })
    .limit(300);

  const todas = (data ?? []) as unknown as Fila[];
  const visibles = todas.filter((s) => estado === "todas" || s.estado === estado);
  const cuenta = (c: string) => (c === "todas" ? todas.length : todas.filter((s) => s.estado === c).length);

  return (
    <div className="flex flex-col gap-6">
      <TituloPagina
        titulo="Solicitudes de los docentes"
        descripcion="Materiales que piden los docentes (marcadores, hojas, borrador…). Márcalas cuando las entregues."
      />

      <div className="flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <Link
            key={f.clave}
            href={`/secretaria/solicitudes?estado=${f.clave}`}
            className={`rounded-full px-4 py-2 text-sm font-bold transition-all active:scale-95 ${
              estado === f.clave
                ? "bg-azul-brillante text-white shadow-lg shadow-azul-brillante/30"
                : "bg-white text-gray-600 shadow hover:-translate-y-0.5 hover:text-azul-brillante"
            }`}
          >
            {f.etiqueta} <span className="opacity-70">({cuenta(f.clave)})</span>
          </Link>
        ))}
      </div>

      <Seccion titulo={`${visibles.length} solicitud(es)`}>
        {visibles.length === 0 ? (
          <p className="py-8 text-center text-gray-500">
            {estado === "pendiente" ? "No hay solicitudes pendientes. 🎉" : "No hay solicitudes en esta lista."}
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {visibles.map((s) => (
              <li key={s.id} className="grid gap-3 py-4 md:grid-cols-[1.6fr_1fr]">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-azul-oscuro">{s.docentes?.nombres ?? "Docente"}</span>
                    {s.cursos && <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-sky-800">{s.cursos.nombre}</span>}
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${ESTILO[s.estado]}`}>{TEXTO[s.estado]}</span>
                    <span className="text-xs text-gray-400">{fechaCorta(s.created_at.slice(0, 10))}</span>
                  </div>
                  <p className="mt-1.5 text-gray-700">{s.descripcion}</p>
                  {s.respuesta && <p className="mt-1 text-sm text-gray-500">Respuesta: {s.respuesta}</p>}
                </div>
                <AccionesSolicitud id={s.id} estado={s.estado} />
              </li>
            ))}
          </ul>
        )}
      </Seccion>
    </div>
  );
}
