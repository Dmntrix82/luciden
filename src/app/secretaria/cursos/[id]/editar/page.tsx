import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { actualizarCurso } from "@/lib/actions/cursos";
import { FormularioCurso } from "@/components/admin/FormularioCurso";
import { FormularioImagenCurso } from "@/components/admin/FormularioImagenCurso";
import { TituloPagina } from "@/components/panel/Piezas";

export const metadata: Metadata = { title: "Editar curso — Secretaría" };

export default async function PaginaEditarCursoSecretaria({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const [{ data: curso }, { data: docentes }, { data: horarios }] = await Promise.all([
    supabase.from("cursos").select("*").eq("id", id).single(),
    supabase.from("docentes").select("*").order("nombres"),
    supabase.from("curso_horarios").select("*").eq("curso_id", id).order("dia_semana"),
  ]);
  if (!curso) notFound();

  return (
    <div className="flex flex-col gap-2">
      <Link href="/secretaria/cursos" className="text-sm font-bold text-azul-brillante hover:underline">
        ← Volver a cursos
      </Link>
      <TituloPagina titulo={`Editar: ${curso.nombre}`} />
      <div className="rounded-3xl border border-white bg-white/90 p-6 shadow-lg shadow-azul-medio/10">
        <FormularioCurso
          accion={actualizarCurso.bind(null, id)}
          valoresIniciales={curso}
          horariosIniciales={horarios ?? []}
          docentes={docentes ?? []}
          textoBoton="Guardar cambios"
        />
      </div>
      <div className="mt-4">
        <FormularioImagenCurso cursoId={curso.id} imagenUrl={curso.imagen_url} />
      </div>
    </div>
  );
}
