import type { Metadata } from "next";
import Link from "next/link";
import { crearClienteServidor } from "@/lib/supabase/server";
import { formatearHorario } from "@/lib/dias-semana";
import { gradienteDe } from "@/lib/publico-util";
import { TituloPagina } from "@/components/panel/Piezas";
import { Ayuda } from "@/components/ui/Ayuda";

export const metadata: Metadata = { title: "Cursos — Secretaría" };

export default async function PaginaCursosSecretaria() {
  const supabase = await crearClienteServidor();
  const [{ data: cursos }, { data: horarios }, { data: estudiantes }, { data: extras }] = await Promise.all([
    supabase.from("cursos").select("*, docentes(nombres)").order("nombre"),
    supabase.from("curso_horarios").select("*"),
    supabase.from("estudiantes").select("curso_id, abandono, estado_pago").limit(5000),
    supabase.from("estudiante_cursos").select("curso_id, estudiantes(abandono, estado_pago)").limit(20000),
  ]);

  const ocupados = new Map<string, number>();
  for (const e of estudiantes ?? []) {
    if (!e.curso_id || e.abandono || e.estado_pago === "desactivado") continue;
    ocupados.set(e.curso_id, (ocupados.get(e.curso_id) ?? 0) + 1);
  }
  for (const x of (extras ?? []) as unknown as { curso_id: string; estudiantes: { abandono: boolean; estado_pago: string } | null }[]) {
    if (!x.estudiantes || x.estudiantes.abandono || x.estudiantes.estado_pago === "desactivado") continue;
    ocupados.set(x.curso_id, (ocupados.get(x.curso_id) ?? 0) + 1);
  }

  const horariosPor = new Map<string, { dia_semana: number; hora_inicio: string; hora_fin: string }[]>();
  for (const h of horarios ?? []) {
    const l = horariosPor.get(h.curso_id) ?? [];
    l.push(h);
    horariosPor.set(h.curso_id, l);
  }

  return (
    <div className="flex flex-col gap-6">
      <TituloPagina
        titulo="Cursos"
        descripcion="Cupos, docentes y horarios. Entra a un curso para pasar lista o editarlo."
        acciones={
          <Link
            href="/secretaria/cursos/nuevo"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-5 py-3 text-sm font-extrabold text-azul-oscuro shadow-lg shadow-amber-400/30 transition-all hover:-translate-y-0.5 active:scale-95"
          >
            ＋ Crear curso
          </Link>
        }
      />

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {(cursos ?? []).map((c, i) => {
          const lista = horariosPor.get(c.id) ?? [];
          const usados = ocupados.get(c.id) ?? 0;
          const pct = c.cupo_total ? Math.min(100, Math.round((usados / c.cupo_total) * 100)) : null;
          return (
            <div
              key={c.id}
              className="entrada tarjeta-elevada flex flex-col overflow-hidden rounded-3xl border border-white bg-white shadow-lg shadow-azul-medio/10"
              style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}
            >
              <div
                className={`relative h-28 bg-gradient-to-br ${gradienteDe(c.nombre)} bg-cover bg-center`}
                style={c.imagen_url ? { backgroundImage: `url(${c.imagen_url})` } : undefined}
              >
                {!c.activo && (
                  <span className="absolute left-3 top-3 rounded-full bg-black/60 px-3 py-1 text-xs font-bold text-white">Oculto en la web</span>
                )}
              </div>
              <div className="flex flex-1 flex-col gap-2 p-5">
                <h3 className="text-lg font-extrabold text-azul-oscuro">{c.nombre}</h3>
                <p className="text-sm text-gray-500">
                  {c.docentes?.nombres ?? "Sin docente asignado"}
                  {c.aula ? ` · ${c.aula}` : ""}
                </p>
                <p className="text-sm text-gray-600">
                  {lista.length > 0
                    ? formatearHorario(lista.map((h) => h.dia_semana), lista[0].hora_inicio, lista[0].hora_fin)
                    : "Sin horario definido"}
                </p>
                <Ayuda
                  bloque
                  titulo="Inscritos / cupos"
                  texto={
                    c.cupo_total
                      ? `${usados} estudiantes inscritos y ${c.cupo_total} lugares en el curso. ${
                          usados > c.cupo_total
                            ? `Hay ${usados - c.cupo_total} de más: está en sobrecupo (barra roja). Sube el cupo en Editar o pasa a alguien a otro curso.`
                            : usados === c.cupo_total
                              ? "Está completo (barra roja): no entran más estudiantes."
                              : `Quedan ${c.cupo_total - usados} lugares libres. Verde: hay lugar · Amarillo: casi lleno (80% o más) · Rojo: lleno.`
                        } El precio es la mensualidad del curso.`
                      : `${usados} estudiantes inscritos. Este curso no tiene un límite de cupos definido (puedes ponerlo en Editar).`
                  }
                >
                <div>
                  <div className="flex justify-between text-xs font-bold text-gray-500">
                    <span>
                      {usados}
                      {c.cupo_total ? ` / ${c.cupo_total}` : ""} inscritos
                    </span>
                    {c.precio_mensual !== null && <span>Bs. {Number(c.precio_mensual).toFixed(0)}/mes</span>}
                  </div>
                  {pct !== null && (
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-gray-100">
                      <div className={`barra h-full rounded-full ${pct >= 100 ? "bg-red-500" : pct >= 80 ? "bg-amber-400" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </div>
                </Ayuda>
                <div className="mt-auto flex gap-2 pt-2">
                  <Ayuda bloque className="flex-1" titulo="Pasar lista" texto="Abre la lista de asistencia de este curso: crea la columna del día y marca quién vino, quién tiene permiso y quién faltó.">
                    <Link href={`/secretaria/cursos/${c.id}`} className="block rounded-xl bg-azul-brillante px-3 py-2 text-center text-sm font-bold text-white shadow-md transition-all hover:-translate-y-0.5 active:scale-95">
                      Pasar lista
                    </Link>
                  </Ayuda>
                  <Ayuda bloque className="flex-1" titulo="Editar curso" texto="Cambia el nombre, docente, horario, cupos, precio mensual, aula y lo que ven las familias en la página pública.">
                    <Link href={`/secretaria/cursos/${c.id}/editar`} className="block rounded-xl bg-sky-50 px-3 py-2 text-center text-sm font-bold text-azul-brillante transition-all hover:bg-sky-100 active:scale-95">
                      Editar
                    </Link>
                  </Ayuda>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {(cursos ?? []).length === 0 && (
        <p className="rounded-2xl bg-white p-10 text-center text-gray-500 shadow">Aún no hay cursos. Crea el primero con el botón amarillo.</p>
      )}
    </div>
  );
}
