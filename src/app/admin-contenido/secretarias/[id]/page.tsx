import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { cuentasDeSecretarias } from "@/lib/secretarias-detalle";
import { formatearFechaHora } from "@/lib/fecha";
import { Seccion, TituloPagina } from "@/components/panel/Piezas";
import { DocumentosSecretaria } from "@/components/panel/DocumentosSecretaria";
import { FormularioSecretaria } from "@/components/admin/FormularioSecretaria";
import { BotonRestablecer } from "@/components/admin/BotonRestablecer";
import { actualizarSecretaria } from "@/lib/actions/secretarias";

export const metadata: Metadata = { title: "Detalle de secretaria — Dirección" };

export default async function PaginaDetalleSecretaria({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const [[cuenta], { data: ficha }, { data: actividad }] = await Promise.all([
    cuentasDeSecretarias(id),
    supabase.from("secretarias").select("*").eq("id", id).maybeSingle(),
    supabase.from("historial_cambios").select("descripcion_legible, fecha_hora").eq("usuario_id", id).order("fecha_hora", { ascending: false }).limit(15),
  ]);
  if (!cuenta) notFound();

  const datos = [
    ["Usuario", cuenta.usuario],
    ["Correo", cuenta.correo],
    ["Estado de la cuenta", cuenta.activo ? "Activa" : "Desactivada"],
    ["Último ingreso", cuenta.ultimoIngreso ? formatearFechaHora(cuenta.ultimoIngreso) : "Nunca ingresó"],
    ["Carnet de identidad", ficha?.carnet_identidad ?? "—"],
    ["Celular", ficha?.celular ?? "—"],
    ["Dirección", ficha?.direccion ?? "—"],
    ["Contrato", `${ficha?.fecha_inicio ?? "—"} a ${ficha?.fecha_final ?? "sin vencimiento"}`],
  ];

  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin-contenido/secretarias" className="text-sm font-bold text-azul-brillante hover:underline">
        ← Volver a secretarias
      </Link>
      <TituloPagina titulo={cuenta.nombre} descripcion="Cuenta, documentos presentados y actividad." />

      <Seccion titulo="Datos de la cuenta" descripcion="Si olvidó su contraseña, crea una nueva aquí y entrégasela.">
        <div className="mb-3"><BotonRestablecer perfilId={cuenta.id} nombre={cuenta.nombre} /></div>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {datos.map(([t, v]) => (
            <div key={t} className="rounded-xl bg-sky-50 px-3 py-2">
              <dt className="text-[11px] font-bold uppercase text-gray-500">{t}</dt>
              <dd className="break-words text-sm font-extrabold text-azul-oscuro">{v}</dd>
            </div>
          ))}
        </dl>
      </Seccion>

      <Seccion titulo="Documentos" descripcion="Marca abajo los que entregue y guarda.">
        <DocumentosSecretaria secretaria={ficha} />
        {ficha?.observaciones && <p className="mt-3 text-sm text-gray-600">Observaciones: {ficha.observaciones}</p>}
      </Seccion>

      {ficha && (
        <Seccion titulo="Editar datos y documentos">
          <FormularioSecretaria key={ficha.updated_at} accion={actualizarSecretaria.bind(null, id)} valoresIniciales={ficha} nombreCompleto={cuenta.nombre} textoBoton="Guardar cambios" />
        </Seccion>
      )}

      <Seccion titulo="Actividad reciente">
        {(actividad ?? []).length === 0 ? (
          <p className="text-sm text-gray-500">Todavía no hay actividad registrada.</p>
        ) : (
          <ul className="flex flex-col gap-3 text-sm">
            {(actividad ?? []).map((a, i) => (
              <li key={i} className="border-l-4 border-emerald-400/60 pl-3">
                <p className="text-gray-800">{a.descripcion_legible}</p>
                <p className="text-xs text-gray-400">{formatearFechaHora(a.fecha_hora)}</p>
              </li>
            ))}
          </ul>
        )}
      </Seccion>
    </div>
  );
}
