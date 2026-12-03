import type { Metadata } from "next";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { fechaCorta } from "@/lib/bolivia";
import { FormularioSolicitud } from "@/components/docente/FormularioSolicitud";
import { Mensaje } from "@/components/ui/Mensaje";

export const metadata: Metadata = { title: "Pedir material — Docente" };

const ESTADO = {
  pendiente: { texto: "⏳ Pendiente", clase: "bg-amber-100 text-amber-800" },
  atendida: { texto: "✔ Entregado", clase: "bg-emerald-100 text-emerald-700" },
  rechazada: { texto: "✕ No se pudo", clase: "bg-rose-100 text-rose-700" },
} as const;

export default async function PaginaSolicitudesDocente() {
  const usuario = await obtenerUsuarioActual();
  const supabase = await crearClienteServidor();
  const { data: docente } = await supabase.from("docentes").select("id").eq("perfil_id", usuario?.id ?? "").maybeSingle();
  if (!docente) return <Mensaje tipo="error" texto="Tu cuenta todavía no tiene datos de docente asociados. Avisa en secretaría." />;

  const [{ data: cursos }, { data: solicitudes }] = await Promise.all([
    supabase.from("cursos").select("id, nombre").eq("docente_id", docente.id).order("nombre"),
    supabase.from("solicitudes_material").select("*").eq("docente_id", docente.id).order("created_at", { ascending: false }).limit(30),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold text-azul-oscuro">Pedir algo</h1>
        <p className="text-sm text-gray-600">Tu pedido llega a la secretaría y a la dirección.</p>
      </div>
      <FormularioSolicitud cursos={cursos ?? []} />

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-extrabold text-azul-oscuro">Mis pedidos</h2>
        {(solicitudes ?? []).length === 0 && <p className="rounded-2xl bg-white p-6 text-center text-sm text-gray-500 ring-1 ring-sky-100">Aún no enviaste pedidos.</p>}
        {(solicitudes ?? []).map((s) => (
          <article key={s.id} className="rounded-2xl bg-white p-4 shadow ring-1 ring-sky-100">
            <div className="flex items-center justify-between gap-2">
              <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${ESTADO[s.estado].clase}`}>{ESTADO[s.estado].texto}</span>
              <span className="text-xs text-gray-400">{fechaCorta(s.created_at.slice(0, 10))}</span>
            </div>
            <p className="mt-2 break-words text-gray-800">{s.descripcion}</p>
            {s.respuesta && <p className="mt-2 rounded-xl bg-sky-50 px-3 py-2 text-sm font-semibold text-azul-oscuro">Respuesta: {s.respuesta}</p>}
          </article>
        ))}
      </section>
    </div>
  );
}
