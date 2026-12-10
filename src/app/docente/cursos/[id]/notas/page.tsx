import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { accesoACurso, cargarDatosNotas } from "@/lib/notas";
import { PestanasCurso } from "@/components/docente/PestanasCurso";
import { NotasCurso } from "@/components/docente/NotasCurso";

export const metadata: Metadata = { title: "Notas — Docente" };
export const dynamic = "force-dynamic";

export default async function PaginaNotasCurso({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const acceso = await accesoACurso(id);
  if (!acceso) notFound();
  const datos = await cargarDatosNotas(acceso);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/docente/notas" className="text-sm font-bold text-azul-brillante hover:underline">
          ← Mis cursos
        </Link>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-azul-oscuro">{acceso.cursoNombre}</h1>
            <p className="text-sm text-gray-500">{datos.resumen.total} estudiantes</p>
          </div>
          <PestanasCurso cursoId={id} activa="notas" />
        </div>
        {!acceso.puedeEditar && <p className="mt-1 text-sm font-semibold text-amber-700">Tu contrato venció: puedes ver las notas pero no modificarlas.</p>}
      </div>
      <NotasCurso
        cursoId={id}
        evaluaciones={datos.evaluaciones}
        estudiantes={datos.filas.map((f) => ({ id: f.id, apellidos: f.apellidos, nombres: f.nombres, abandono: f.estado === "abandono", notas: f.notas }))}
        notaMinima={datos.notaMinima}
        cerrada={datos.cerrada}
        puedeEditar={acceso.puedeEditar}
        faltaSql={datos.faltaSql}
      />
    </div>
  );
}
