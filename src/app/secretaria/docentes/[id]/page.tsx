import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { FormularioDocente } from "@/components/admin/FormularioDocente";
import { TituloPagina } from "@/components/panel/Piezas";
import { BotonRestablecer } from "@/components/admin/BotonRestablecer";
import { actualizarDocente } from "@/lib/actions/docentes";

export const metadata: Metadata = { title: "Editar docente — Secretaría" };

export default async function PaginaEditarDocenteSecretaria({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const { data: docente } = await supabase.from("docentes").select("*").eq("id", id).single();
  if (!docente) notFound();

  return (
    <div className="flex flex-col gap-2">
      <Link href="/secretaria/docentes" className="text-sm font-bold text-azul-brillante hover:underline">
        ← Volver a docentes
      </Link>
      <TituloPagina
        titulo={docente.nombres}
        descripcion="Datos de contrato y documentos presentados."
        acciones={docente.perfil_id ? <BotonRestablecer perfilId={docente.perfil_id} nombre={docente.nombres} /> : undefined}
      />
      <div className="rounded-3xl border border-white bg-white/90 p-6 shadow-lg shadow-azul-medio/10">
        <FormularioDocente accion={actualizarDocente.bind(null, id)} valoresIniciales={docente} textoBoton="Guardar cambios" />
      </div>
    </div>
  );
}
