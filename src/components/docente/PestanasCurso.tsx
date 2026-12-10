import Link from "next/link";

/** Cambia entre la asistencia y las notas del mismo curso sin salir de él. */
export function PestanasCurso({ cursoId, activa }: { cursoId: string; activa: "asistencia" | "notas" }) {
  const base = "inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-sm font-extrabold transition-all active:scale-95";
  return (
    <div role="tablist" aria-label="Secciones del curso" className="inline-flex gap-1 rounded-2xl bg-white p-1 shadow-md ring-1 ring-sky-100">
      <Link role="tab" aria-selected={activa === "asistencia"} href={`/docente/cursos/${cursoId}`} className={`${base} ${activa === "asistencia" ? "bg-azul-brillante text-white shadow" : "text-azul-oscuro"}`}>
        📋 Asistencia
      </Link>
      <Link role="tab" aria-selected={activa === "notas"} href={`/docente/cursos/${cursoId}/notas`} className={`${base} ${activa === "notas" ? "bg-azul-brillante text-white shadow" : "text-azul-oscuro"}`}>
        📊 Notas
      </Link>
    </div>
  );
}
