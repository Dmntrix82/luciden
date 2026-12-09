import Link from "next/link";
import { Ayuda } from "@/components/ui/Ayuda";

/** Los dos caminos: persona nueva, o alguien ya registrado que toma un curso. */
export function BotonesEstudiante() {
  const base = "flex flex-col rounded-2xl px-5 py-3 text-left text-white shadow-lg transition-all hover:-translate-y-0.5 active:scale-95";
  return (
    <div className="flex flex-wrap gap-2">
      <Ayuda className="!cursor-pointer" titulo="Registrar estudiante nuevo" texto="Úsalo SOLO la primera vez que viene una persona. Escribes sus datos, guardas y enseguida eliges su curso.">
        <Link href="/secretaria/estudiantes/nuevo" className={`${base} bg-gradient-to-b from-sky-500 to-azul-brillante`}>
          <span className="text-sm font-extrabold">➕ Registrar estudiante nuevo</span>
          <span className="text-xs text-white/85">Primera vez que viene</span>
        </Link>
      </Ayuda>
      <Ayuda className="!cursor-pointer" titulo="Inscribir a un curso" texto="Para quien ya está registrado y quiere tomar un curso (otro más, o volver a estudiar). Solo lo buscas y tocas el curso.">
        <Link href="/secretaria/estudiantes/inscribir" className={`${base} bg-gradient-to-b from-emerald-400 to-emerald-600`}>
          <span className="text-sm font-extrabold">📚 Inscribir a un curso</span>
          <span className="text-xs text-white/85">Ya está registrado</span>
        </Link>
      </Ayuda>
    </div>
  );
}
