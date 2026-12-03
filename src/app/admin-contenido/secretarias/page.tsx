import type { Metadata } from "next";
import Link from "next/link";
import { crearClienteServidor } from "@/lib/supabase/server";
import { cuentasDeSecretarias } from "@/lib/secretarias-detalle";
import { esEditorActivo } from "@/lib/personal-estado";
import { TituloPagina } from "@/components/panel/Piezas";
import { DocumentosSecretaria } from "@/components/panel/DocumentosSecretaria";

export const metadata: Metadata = { title: "Secretarias — Dirección" };

export default async function PaginaSecretariasDirectora() {
  const supabase = await crearClienteServidor();
  const [cuentas, { data: fichas }] = await Promise.all([cuentasDeSecretarias(), supabase.from("secretarias").select("*")]);
  const ficha = new Map((fichas ?? []).map((s) => [s.id, s]));

  return (
    <div className="flex flex-col gap-6">
      <TituloPagina
        titulo="Secretarias"
        descripcion="Crea sus cuentas y revisa sus datos, documentos y actividad."
        acciones={
          <Link href="/admin-contenido/secretarias/nueva" className="rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/30 transition-all hover:-translate-y-0.5 active:scale-95">
            ➕ Nueva secretaria
          </Link>
        }
      />

      {cuentas.length === 0 && <p className="rounded-3xl bg-white p-8 text-center text-gray-500 shadow ring-1 ring-sky-100">Aún no hay cuentas de secretaria.</p>}

      <ul className="grid gap-4 md:grid-cols-2">
        {cuentas.map((c) => {
          const s = ficha.get(c.id);
          const vigente = c.activo && (!s || esEditorActivo(s.fecha_final));
          return (
            <li key={c.id} className="flex flex-col gap-3 rounded-3xl bg-white p-5 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-lg font-extrabold text-azul-oscuro">{c.nombre}</p>
                  <p className="truncate text-sm font-semibold text-gray-500">
                    Usuario: <b>{c.usuario}</b>
                  </p>
                  <p className="truncate text-sm text-gray-500">{c.correo}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${vigente ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>
                  {!c.activo ? "Desactivada" : vigente ? "Activa" : "Contrato vencido"}
                </span>
              </div>
              <DocumentosSecretaria secretaria={s} />
              <Link href={`/admin-contenido/secretarias/${c.id}`} className="mt-auto rounded-xl bg-azul-brillante px-4 py-2.5 text-center text-sm font-extrabold text-white shadow active:scale-95">
                Ver detalles y documentos
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
