import type { Metadata } from "next";
import Link from "next/link";
import { crearClienteServidor } from "@/lib/supabase/server";
import { crearCurso } from "@/lib/actions/cursos";
import { FormularioCurso } from "@/components/admin/FormularioCurso";
import { TituloPagina } from "@/components/panel/Piezas";

export const metadata: Metadata = { title: "Crear curso — Secretaría" };

export default async function PaginaNuevoCursoSecretaria() {
  const supabase = await crearClienteServidor();
  const { data: docentes } = await supabase.from("docentes").select("*").order("nombres");
  return (
    <div className="flex flex-col gap-2">
      <Link href="/secretaria/cursos" className="text-sm font-bold text-azul-brillante hover:underline">
        ← Volver a cursos
      </Link>
      <TituloPagina titulo="Crear curso" descripcion="Solo el nombre es obligatorio. Lo que completes aquí lo verán las familias en la página pública." />
      <div className="rounded-3xl border border-white bg-white/90 p-6 shadow-lg shadow-azul-medio/10">
        <FormularioCurso accion={crearCurso} docentes={docentes ?? []} textoBoton="Crear curso" volver="/secretaria/cursos" />
      </div>
    </div>
  );
}
