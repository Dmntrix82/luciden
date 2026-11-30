import type { Metadata } from "next";
import Link from "next/link";
import { crearClienteServidor } from "@/lib/supabase/server";
import { hoyBolivia } from "@/lib/bolivia";
import { inscribirEstudiante } from "@/lib/actions/secretaria";
import { FormularioInscripcion } from "@/components/panel/FormularioInscripcion";
import { TituloPagina } from "@/components/panel/Piezas";

export const metadata: Metadata = { title: "Inscribir estudiante — Secretaría" };

export default async function PaginaInscribir() {
  const supabase = await crearClienteServidor();
  const { data: cursos } = await supabase
    .from("cursos")
    .select("id, nombre, precio_mensual")
    .eq("activo", true)
    .order("nombre");

  return (
    <div className="flex flex-col gap-2">
      <Link href="/secretaria/estudiantes" className="text-sm font-bold text-azul-brillante hover:underline">
        ← Volver a estudiantes
      </Link>
      <TituloPagina titulo="Inscribir estudiante" descripcion="Cinco pasos cortos. Lo opcional puedes dejarlo vacío." />
      <FormularioInscripcion
        accion={inscribirEstudiante}
        cursos={cursos ?? []}
        hoy={hoyBolivia()}
        textoBoton="✔ Inscribir estudiante"
      />
    </div>
  );
}
