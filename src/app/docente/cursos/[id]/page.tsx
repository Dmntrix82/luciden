import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { esEditorActivo } from "@/lib/personal-estado";
import { hoyBolivia } from "@/lib/bolivia";
import { cargarDatosLista } from "@/lib/lista-asistencia";
import { ListaAsistencia } from "@/components/docente/ListaAsistencia";
import { TablaNotas } from "@/components/docente/TablaNotas";

export const metadata: Metadata = { title: "Lista de asistencia — Docente" };

export default async function PaginaCursoDocente({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usuario = await obtenerUsuarioActual();
  const supabase = await crearClienteServidor();

  const { data: docente } = await supabase.from("docentes").select("*").eq("perfil_id", usuario?.id ?? "").single();
  const { data: curso } = await supabase.from("cursos").select("*").eq("id", id).single();
  if (!docente || !curso || curso.docente_id !== docente.id) notFound();

  const puedeEditar = esEditorActivo(docente.fecha_final);
  const [datos, { data: calificaciones }] = await Promise.all([
    cargarDatosLista(id),
    supabase.from("calificaciones").select("*").eq("curso_id", id),
  ]);

  const notas = datos.estudiantes.map((e) => {
    const c = (calificaciones ?? []).find((x) => x.estudiante_id === e.id);
    return {
      id: e.id,
      nombreCompleto: `${e.apellidos}, ${e.nombres}`,
      notaFinal: c?.nota_final ?? null,
      estadoCalificacion: c?.estado ?? ("en_curso" as const),
    };
  });

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/docente" className="text-sm font-bold text-azul-brillante hover:underline">
          ← Mis cursos
        </Link>
        <h1 className="mt-1 text-2xl font-extrabold text-azul-oscuro">{curso.nombre}</h1>
        <p className="text-sm text-gray-500">Lista de asistencia · {datos.estudiantes.length} estudiantes</p>
        {!puedeEditar && <p className="mt-1 text-sm font-semibold text-amber-700">Tu contrato venció: puedes ver las listas pero no modificarlas.</p>}
      </div>

      <ListaAsistencia cursoId={id} datos={datos} hoy={hoyBolivia()} puedeEditar={puedeEditar} />
      <TablaNotas cursoId={id} filasIniciales={notas} puedeEditar={puedeEditar} />
    </div>
  );
}
