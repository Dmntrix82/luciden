import type { Metadata } from "next";
import Link from "next/link";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { esEditorActivo } from "@/lib/personal-estado";
import { formatearHorario } from "@/lib/dias-semana";
import { Mensaje } from "@/components/ui/Mensaje";

export const metadata: Metadata = { title: "Mis cursos — Docente" };

export default async function PaginaDocente() {
  const usuario = await obtenerUsuarioActual();
  const supabase = await crearClienteServidor();

  const { data: docente } = await supabase
    .from("docentes")
    .select("*")
    .eq("perfil_id", usuario?.id ?? "")
    .single();

  if (!docente) {
    return (
      <Mensaje
        tipo="error"
        texto="Tu cuenta todavía no tiene datos de docente asociados. Contacta al administrador."
      />
    );
  }

  const editor = esEditorActivo(docente.fecha_final);

  const { data: cursos } = await supabase
    .from("cursos")
    .select("*")
    .eq("docente_id", docente.id)
    .order("nombre");

  const { data: horarios } = await supabase
    .from("curso_horarios")
    .select("*")
    .in("curso_id", (cursos ?? []).map((c) => c.id));

  const horariosPorCurso = new Map<string, { dia_semana: number; hora_inicio: string; hora_fin: string }[]>();
  for (const h of horarios ?? []) {
    const lista = horariosPorCurso.get(h.curso_id) ?? [];
    lista.push(h);
    horariosPorCurso.set(h.curso_id, lista);
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-extrabold text-azul-oscuro">Hola, {docente.nombres} 👋</h1>
        <p className="text-sm text-gray-600">Toca tu curso para llamar asistencia.</p>
      </div>

      {!editor && <Mensaje tipo="info" texto="Tu contrato venció. Puedes ver tus cursos pero no registrar asistencia hasta que se reactive tu cuenta." />}

      <Link href="/asistencia" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-400 px-4 text-base font-extrabold text-azul-oscuro shadow-lg shadow-amber-400/30 active:scale-[0.98]">
        🕒 Marcar mi entrada o salida
      </Link>

      <div className="grid gap-3 sm:grid-cols-2">
        {(cursos ?? []).map((curso) => {
          const lista = horariosPorCurso.get(curso.id) ?? [];
          return (
            <Link key={curso.id} href={`/docente/cursos/${curso.id}`} className="flex items-center gap-3 rounded-3xl bg-white p-4 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100 transition-all active:scale-[0.98]">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-sky-400 to-azul-brillante text-2xl" aria-hidden>
                📋
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-extrabold text-azul-oscuro">{curso.nombre}</span>
                {lista.length > 0 && <span className="block text-sm text-gray-500">{formatearHorario(lista.map((h) => h.dia_semana), lista[0].hora_inicio, lista[0].hora_fin)}</span>}
              </span>
              <span className="text-2xl text-azul-brillante" aria-hidden>
                ›
              </span>
            </Link>
          );
        })}
      </div>
      {(cursos ?? []).length === 0 && <p className="rounded-2xl bg-white p-6 text-center text-sm text-gray-500 ring-1 ring-sky-100">Todavía no tienes cursos asignados.</p>}
    </div>
  );
}
