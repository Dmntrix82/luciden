import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { esEditorActivo } from "@/lib/personal-estado";
import { hoyBolivia } from "@/lib/bolivia";
import { cargarDatosLista } from "@/lib/lista-asistencia";
import { PestanasCurso } from "@/components/docente/PestanasCurso";
import { ListaAsistencia } from "@/components/docente/ListaAsistencia";

export const metadata: Metadata = { title: "Lista de asistencia — Docente" };

export default async function PaginaCursoDocente({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usuario = await obtenerUsuarioActual();
  const supabase = await crearClienteServidor();

  const { data: docente } = await supabase.from("docentes").select("*").eq("perfil_id", usuario?.id ?? "").single();
  const { data: curso } = await supabase.from("cursos").select("*").eq("id", id).single();
  if (!docente || !curso || curso.docente_id !== docente.id) notFound();

  const puedeEditar = esEditorActivo(docente.fecha_final);
  const datos = await cargarDatosLista(id);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/docente" className="text-sm font-bold text-azul-brillante hover:underline">
          ← Mis cursos
        </Link>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-azul-oscuro">{curso.nombre}</h1>
            <p className="text-sm text-gray-500">Lista de asistencia · {datos.estudiantes.length} estudiantes</p>
          </div>
          <PestanasCurso cursoId={id} activa="asistencia" />
        </div>
        {!puedeEditar && <p className="mt-1 text-sm font-semibold text-amber-700">Tu contrato venció: puedes ver las listas pero no modificarlas.</p>}
      </div>

      <ListaAsistencia cursoId={id} datos={datos} hoy={hoyBolivia()} puedeEditar={puedeEditar} />
    </div>
  );
}
