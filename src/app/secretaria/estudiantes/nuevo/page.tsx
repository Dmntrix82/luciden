import type { Metadata } from "next";
import Link from "next/link";
import { hoyBolivia } from "@/lib/bolivia";
import { registrarEstudiante } from "@/lib/actions/secretaria";
import { FormularioInscripcion } from "@/components/panel/FormularioInscripcion";
import { TituloPagina } from "@/components/panel/Piezas";
import { PasosInscripcion } from "@/components/panel/PasosInscripcion";

export const metadata: Metadata = { title: "Registrar estudiante — Secretaría" };

export default function PaginaRegistrar() {
  return (
    <div className="flex flex-col gap-2">
      <Link href="/secretaria/estudiantes" className="text-sm font-bold text-azul-brillante hover:underline">
        ← Volver a estudiantes
      </Link>
      <TituloPagina titulo="Registrar estudiante nuevo" descripcion="Sus datos se escriben una sola vez. ¿Ya vino antes? Entonces usa «Inscribir a un curso»." />
      <PasosInscripcion paso={1} />
      <FormularioInscripcion soloDatos accion={registrarEstudiante} cursos={[]} hoy={hoyBolivia()} textoBoton="✔ Guardar y elegir curso" />
    </div>
  );
}
