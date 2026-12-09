import { RESOLUCION_LUCIDEN } from "@/lib/contenido-config";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { BotonImprimir } from "@/components/planificacion/BotonImprimir";
import { DIAS_HORARIO, GRILLA_FIN, GRILLA_INICIO, bordeFicha, duracionDe, fondoFicha, formatoHora, textoDuracion } from "@/lib/horarios";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("horarios_planificaciones").select("nombre").eq("id", id).maybeSingle();
  // El título es el nombre sugerido al guardar como PDF
  return { title: data?.nombre ?? "Horario", robots: { index: false } };
}

const TOTAL = GRILLA_FIN - GRILLA_INICIO;
const HORAS = Array.from({ length: TOTAL / 60 + 1 }, (_, i) => GRILLA_INICIO / 60 + i);
const pct = (min: number) => `${((min - GRILLA_INICIO) / TOTAL) * 100}%`;

/**
 * Hoja lista para imprimir o guardar como PDF (A4 horizontal, sin márgenes).
 * Usa porcentajes para que cada ficha mida exactamente lo que dura y los mismos colores de la pantalla.
 */
export default async function PaginaImprimirHorario({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ vista?: string }> }) {
  const { id } = await params;
  const { vista } = await searchParams;
  const porDias = vista === "dias";
  const completo = vista === "completo";
  const supabase = await crearClienteServidor();
  const [{ data: plan }, { data: aulas }, { data: cursos }, { data: bloques }] = await Promise.all([
    supabase.from("horarios_planificaciones").select("*").eq("id", id).maybeSingle(),
    supabase.from("horarios_aulas").select("*").eq("planificacion_id", id).order("orden"),
    supabase.from("horarios_cursos").select("*").eq("planificacion_id", id).order("orden"),
    supabase.from("horarios_bloques").select("*").eq("planificacion_id", id),
  ]);
  if (!plan) notFound();
  const { data: docs } = await supabase.from("docentes").select("id, nombres");
  const nombresDocentes = new Map((docs ?? []).map((d) => [d.id, d.nombres]));

  const mapa = new Map((cursos ?? []).map((c) => [c.id, c]));
  // Cada hoja: columnas con su etiqueta y sus bloques
  type Col = { etiqueta: string; sub?: string; nuevoDia?: boolean; bloques: NonNullable<typeof bloques> };
  const hojas: { titulo: string; columnas: Col[] }[] = completo
    ? [
        {
          titulo: "Todos los días y aulas",
          columnas: DIAS_HORARIO.flatMap((d) => (aulas ?? []).map((a, i) => ({ etiqueta: a.nombre, sub: d.corto, nuevoDia: i === 0, bloques: (bloques ?? []).filter((b) => b.dia === d.valor && b.aula_id === a.id) }))),
        },
      ]
    : porDias
    ? DIAS_HORARIO.map((d) => ({
        titulo: d.largo,
        columnas: (aulas ?? []).map((a) => ({ etiqueta: a.nombre, bloques: (bloques ?? []).filter((b) => b.dia === d.valor && b.aula_id === a.id) })),
      }))
    : (aulas ?? []).map((a) => ({
        titulo: a.nombre,
        columnas: DIAS_HORARIO.map((d) => ({ etiqueta: d.largo, bloques: (bloques ?? []).filter((b) => b.dia === d.valor && b.aula_id === a.id) })),
      }));

  return (
    <div className="hoja-impresion">
      <style>{`
        @page { size: A4 landscape; margin: 0; }
        html, body { background: #fff; }
        .hoja-impresion * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .pagina { width: 297mm; height: 209mm; padding: 8mm 10mm; box-sizing: border-box; display: flex; flex-direction: column; page-break-after: always; break-after: page; background: #fff; }
        .pagina:last-child { page-break-after: auto; break-after: auto; }
        @media screen { .pagina { margin: 12px auto; box-shadow: 0 4px 24px rgba(0,0,0,.18); } body { background: #e5edf6; } }
        @media print { .no-imprimir { display: none !important; } }
      `}</style>

      <div className="no-imprimir sticky top-0 z-50 flex flex-wrap items-center justify-center gap-3 bg-azul-oscuro px-4 py-3 text-white">
        <span className="text-sm font-bold">Elige «Guardar como PDF» y desactiva márgenes y encabezados.</span>
        <BotonImprimir />
      </div>

      {hojas.map((h) => (
        <section key={h.titulo} className="pagina">
          <header className="mb-2 flex items-end justify-between border-b-2 border-azul-oscuro pb-1.5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Instituto LUCIDEN · {RESOLUCION_LUCIDEN} · {plan.periodo || "Horario"}</p>
              <h1 className="text-xl font-extrabold leading-none text-azul-oscuro">
                {plan.nombre} — {h.titulo}
              </h1>
            </div>
            <p className="text-[10px] font-semibold text-gray-500">{porDias ? "Un día, todas las aulas" : "Semana de esta aula"}</p>
          </header>

          <div className="flex min-h-0 flex-1 flex-col">
            <div className="grid" style={{ gridTemplateColumns: `34px repeat(${h.columnas.length}, 1fr)` }}>
              <div />
              {h.columnas.map((c) => (
                <div key={`${c.sub ?? ""}${c.etiqueta}`} className={`${c.nuevoDia ? "border-l-2 border-slate-500" : "border-l border-slate-300"} bg-sky-100 py-1 text-center font-extrabold leading-tight text-azul-oscuro ${completo ? "text-[7px]" : "text-[11px]"}`}>
                  {c.sub && <span className="block text-[8px] text-azul-brillante">{c.sub}</span>}
                  {c.etiqueta}
                </div>
              ))}
            </div>
            <div className="grid min-h-0 flex-1" style={{ gridTemplateColumns: `34px repeat(${h.columnas.length}, 1fr)` }}>
              <div className="relative">
                {HORAS.map((hr) => (
                  <span key={hr} className="absolute right-1 -translate-y-1/2 text-[8px] font-bold text-gray-500" style={{ top: pct(hr * 60) }}>
                    {formatoHora(hr * 60)}
                  </span>
                ))}
              </div>
              {h.columnas.map((c) => (
                <div key={`${c.sub ?? ""}${c.etiqueta}`} className={`relative ${c.nuevoDia ? "border-l-2 border-slate-500" : "border-l border-slate-300"}`}>
                  {HORAS.map((hr) => (
                    <div key={hr} className="absolute inset-x-0 border-t border-slate-200" style={{ top: pct(hr * 60) }} />
                  ))}
                  {c.bloques.map((b) => {
                    const cu = mapa.get(b.curso_id);
                    if (!cu) return null;
                    const dur = duracionDe(b, cu);
                    const grande = dur >= 75;
                    return (
                      <div
                        key={b.id}
                        className="absolute inset-x-[3px] overflow-hidden rounded-md px-1 text-center"
                        style={{ top: pct(b.inicio_min), height: `${(dur / TOTAL) * 100}%`, background: fondoFicha(cu.color), border: `1.5px solid ${bordeFicha(cu.color)}`, color: "#0b2545" }}
                      >
                        <div className="flex h-full flex-col items-center justify-between py-[2px]">
                          <span className="text-[8px] font-extrabold" style={{ color: bordeFicha(cu.color) }}>
                            {formatoHora(b.inicio_min)}
                          </span>
                          <span className="leading-tight">
                            <span className={`block font-extrabold ${grande ? "text-[10px]" : "text-[8px]"}`}>{cu.nombre}</span>
                            {cu.docente_id && grande && <span className="block text-[7px] font-bold">{nombresDocentes.get(cu.docente_id)}</span>}
                            {cu.grupo && grande && <span className="block text-[7px] font-semibold opacity-80">{cu.grupo}</span>}
                          </span>
                          <span className="text-[8px] font-extrabold" style={{ color: bordeFicha(cu.color) }}>
                            {formatoHora(b.inicio_min + dur)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          <footer className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[8px] font-bold text-gray-600">
            {(cursos ?? []).map((c) => (
              <span key={c.id} className="inline-flex items-center gap-1">
                <i className="inline-block h-2 w-2 rounded-sm" style={{ background: c.color }} />
                {c.nombre}
                {c.grupo ? ` (${c.grupo})` : ""} · {textoDuracion(c.duracion_min)}
              </span>
            ))}
          </footer>
        </section>
      ))}
    </div>
  );
}
