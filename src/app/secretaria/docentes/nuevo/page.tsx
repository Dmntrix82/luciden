import type { Metadata } from "next";
import Link from "next/link";
import { FormularioDocente } from "@/components/admin/FormularioDocente";
import { TituloPagina } from "@/components/panel/Piezas";
import { crearDocente } from "@/lib/actions/docentes";

export const metadata: Metadata = { title: "Registrar docente — Secretaría" };

export default function PaginaNuevoDocenteSecretaria() {
  return (
    <div className="flex flex-col gap-2">
      <Link href="/secretaria/docentes" className="text-sm font-bold text-azul-brillante hover:underline">
        ← Volver a docentes
      </Link>
      <TituloPagina
        titulo="Registrar docente"
        descripcion="Solo el nombre y la cuenta de acceso son obligatorios. Después podrás darle su código de asistencia y asignarle cursos."
      />
      <div className="rounded-3xl border border-white bg-white/90 p-6 shadow-lg shadow-azul-medio/10">
        <FormularioDocente accion={crearDocente} textoBoton="Registrar docente" volver="/secretaria/docentes" />
      </div>
    </div>
  );
}
