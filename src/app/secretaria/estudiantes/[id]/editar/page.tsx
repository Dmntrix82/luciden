import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { hoyBolivia } from "@/lib/bolivia";
import { apellidosNombres } from "@/lib/panel-datos";
import { actualizarEstudianteSecretaria } from "@/lib/actions/secretaria";
import { FormularioInscripcion } from "@/components/panel/FormularioInscripcion";
import { TituloPagina } from "@/components/panel/Piezas";

export const metadata: Metadata = { title: "Datos del estudiante — Secretaría" };

/** Datos personales y de contacto, separados de la pantalla de cobro. */
export default async function PaginaEditarEstudiante({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const [{ data: estudiante }, { data: cursos }, { data: extras }, { data: telefonos }, { data: autorizados }] = await Promise.all([
    supabase.from("estudiantes").select("*").eq("id", id).single(),
    supabase.from("cursos").select("id, nombre, precio_mensual").order("nombre"),
    supabase.from("estudiante_cursos").select("curso_id").eq("estudiante_id", id),
    supabase.from("estudiante_telefonos").select("*").eq("estudiante_id", id),
    supabase.from("estudiante_autorizados").select("*").eq("estudiante_id", id),
  ]);
  if (!estudiante) notFound();

  return (
    <div className="flex flex-col gap-2">
      <Link href={`/secretaria/estudiantes/${id}`} className="text-sm font-bold text-azul-brillante hover:underline">
        ← Volver a sus pagos
      </Link>
      <TituloPagina titulo={`Datos de ${apellidosNombres(estudiante)}`} descripcion="Corrige o completa su información y toca «Guardar cambios»." />
      <FormularioInscripcion
        esEdicion
        accion={actualizarEstudianteSecretaria.bind(null, id)}
        cursos={cursos ?? []}
        hoy={hoyBolivia()}
        valores={estudiante}
        contactosIniciales={(telefonos ?? []).map((t) => ({ numero: t.numero, etiqueta: t.etiqueta ?? "Otro" }))}
        autorizadosIniciales={autorizados ?? []}
        cursosExtraIniciales={(extras ?? []).map((x) => x.curso_id)}
        textoBoton="💾 Guardar cambios"
        volver={`/secretaria/estudiantes/${id}`}
      />
    </div>
  );
}
