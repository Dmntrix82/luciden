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

export const metadata: Metadata = { title: "Lista de asistencia — Secretaría" };

export default async function PaginaCursoSecretaria({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usuario = await obtenerUsuarioActual();
  const supabase = await crearClienteServidor();

  const { data: secretaria } = await supabase.from("secretarias").select("*").eq("id", usuario?.id ?? "").maybeSingle();
  const { data: curso } = await supabase.from("cursos").select("*").eq("id", id).single();
  if (!curso) notFound();

  const esDireccion = usuario?.perfil?.rol === "admin_contenido";
  const puedeEditar = esDireccion || (secretaria ? esEditorActivo(secretaria.fecha_final) : false);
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
        <Link href="/secretaria/cursos" className="text-sm font-bold text-azul-brillante hover:underline">
          ← Volver a cursos
        </Link>
        <h1 className="mt-1 text-2xl font-extrabold text-azul-oscuro">{curso.nombre}</h1>
        <p className="text-sm text-gray-500">Lista de asistencia · {datos.estudiantes.length} estudiantes</p>
      </div>

      <ListaAsistencia cursoId={id} datos={datos} hoy={hoyBolivia()} puedeEditar={puedeEditar} rutaCobro="/secretaria/estudiantes" />
      <TablaNotas cursoId={id} filasIniciales={notas} puedeEditar={false} />
    </div>
  );
}
