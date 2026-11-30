import type { Metadata } from "next";
import { crearClienteServidor } from "@/lib/supabase/server";
import { formatearFechaHora } from "@/lib/fecha";
import { Seccion, TituloPagina } from "@/components/panel/Piezas";

export const metadata: Metadata = { title: "Secretaría — Dirección" };

export default async function PaginaSecretariasDirectora() {
  const supabase = await crearClienteServidor();
  const [{ data: secretarias }, { data: perfiles }] = await Promise.all([
    supabase.from("secretarias").select("*"),
    supabase.from("perfiles").select("id, nombre_completo, nombre_usuario").eq("rol", "secretaria"),
  ]);

  const ids = (secretarias ?? []).map((s) => s.id);
  const { data: actividad } = ids.length
    ? await supabase
        .from("historial_cambios")
        .select("descripcion_legible, fecha_hora, usuario_id")
        .in("usuario_id", ids)
        .order("fecha_hora", { ascending: false })
        .limit(40)
    : { data: [] };

  const nombre = new Map((perfiles ?? []).map((p) => [p.id, p.nombre_completo ?? p.nombre_usuario ?? "Sin nombre"]));
  type Actividad = { descripcion_legible: string; fecha_hora: string; usuario_id: string | null };
  const porSecretaria = new Map<string, Actividad[]>();
  for (const a of actividad ?? []) {
    const lista = porSecretaria.get(a.usuario_id ?? "") ?? [];
    lista.push(a);
    porSecretaria.set(a.usuario_id ?? "", lista);
  }

  return (
    <div className="flex flex-col gap-6">
      <TituloPagina titulo="Secretaría" descripcion="Quiénes son y qué actividad registraron en el sistema." />

      {(secretarias ?? []).length === 0 && <p className="text-gray-500">No hay secretarias registradas.</p>}

      {(secretarias ?? []).map((s, i) => {
        const lista = porSecretaria.get(s.id) ?? [];
        return (
          <div key={s.id} className="entrada" style={{ animationDelay: `${i * 80}ms` }}>
            <Seccion
              titulo={nombre.get(s.id) ?? "Secretaría"}
              descripcion={`${s.celular ?? "Sin celular"} · Contrato: ${s.fecha_inicio ?? "—"} a ${s.fecha_final ?? "sin vencimiento"}`}
            >
              {lista.length === 0 ? (
                <p className="text-sm text-gray-500">Todavía no hay actividad registrada.</p>
              ) : (
                <ul className="flex flex-col gap-3 text-sm">
                  {lista.slice(0, 10).map((a, k) => (
                    <li key={k} className="border-l-4 border-emerald-400/60 pl-3">
                      <p className="text-gray-800">{a.descripcion_legible}</p>
                      <p className="text-xs text-gray-400">{formatearFechaHora(a.fecha_hora)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Seccion>
          </div>
        );
      })}
    </div>
  );
}
