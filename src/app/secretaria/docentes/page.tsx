import { RUTA_ASISTENCIA } from "@/lib/rutas";
import type { Metadata } from "next";
import Link from "next/link";
import { SubirLista } from "@/components/panel/SubirLista";
import { SuspenderDocente } from "@/components/panel/SuspenderDocente";
import { docentesSuspendidos } from "@/lib/docentes-estado";
import { HorariosDocente } from "@/components/panel/HorariosDocente";
import { AjusteTolerancia } from "@/components/panel/AjusteTolerancia";
import { toleranciaActual } from "@/lib/tolerancia";
import { crearClienteServidor } from "@/lib/supabase/server";
import { horaMarca, hoyBolivia, minutosAhoraBolivia } from "@/lib/bolivia";
import { Seccion, TituloPagina } from "@/components/panel/Piezas";
import { EditorCodigo } from "@/components/panel/EditoresDocente";
import { Ayuda } from "@/components/ui/Ayuda";
import { BotonAsistenciaManual } from "@/components/panel/BotonAsistenciaManual";
import { IconoTeclado } from "@/components/ui/IconosEducativos";
import { gradienteDe } from "@/lib/publico-util";
import { iniciales } from "@/lib/equipo-publico";
import { cargarPanoramaNotas } from "@/lib/notas-global";
import { CalificacionesDocentes } from "@/components/notas/CalificacionesDocentes";

type Vista = "codigos" | "datos" | "notas";
const VISTAS: { id: Vista; texto: string; icono: string }[] = [
  { id: "codigos", texto: "Códigos y asistencia", icono: "🔢" },
  { id: "datos", texto: "Datos personales", icono: "🪪" },
  { id: "notas", texto: "Calificaciones por docente", icono: "📊" },
];

export const metadata: Metadata = { title: "Docentes — Secretaría" };
// La subida masiva crea una cuenta por docente: puede tardar
export const maxDuration = 60;

export default async function PaginaDocentesSecretaria({ searchParams }: { searchParams: Promise<{ q?: string; vista?: string }> }) {
  const { q = "", vista: vistaParam } = await searchParams;
  const vista: Vista = VISTAS.some((v) => v.id === vistaParam) ? (vistaParam as Vista) : "codigos";
  const supabase = await crearClienteServidor();
  const hoy = hoyBolivia();
  const tolerancia = await toleranciaActual();
  const suspendidos = await docentesSuspendidos();
  const minutosAhora = minutosAhoraBolivia();

  const [{ data: docentes }, { data: marcas }, { data: cursos }] = await Promise.all([
    supabase.from("docentes").select("id, nombres, celular, codigo_asistencia, fecha_final, carnet_identidad, direccion, fecha_inicio, documento_cv, documento_carnet, documento_contrato, observaciones").order("nombres"),
    supabase.from("asistencia_docentes").select("docente_id, hora_llegada, hora_salida, origen").eq("fecha", hoy).order("hora_llegada"),
    supabase.from("cursos").select("id, nombre, docente_id, activo").order("nombre"),
  ]);
  const { data: horarios } = await supabase.from("curso_horarios").select("id, curso_id, dia_semana, hora_inicio, hora_fin").order("dia_semana");

  const marcasDe = (id: string) => (marcas ?? []).filter((m) => m.docente_id === id);
  const horariosDe = (id: string) =>
    (cursos ?? [])
      .filter((c) => c.docente_id === id)
      .map((c) => ({
        id: c.id,
        nombre: c.nombre,
        activo: c.activo,
        clases: (horarios ?? []).filter((h) => h.curso_id === c.id).map((h) => ({ id: h.id, dia: h.dia_semana, inicio: h.hora_inicio.slice(0, 5), fin: h.hora_fin.slice(0, 5) })),
      }));
  const cursosPor = new Map<string, string[]>();
  for (const c of cursos ?? []) {
    if (!c.docente_id) continue;
    cursosPor.set(c.docente_id, [...(cursosPor.get(c.docente_id) ?? []), c.nombre]);
  }

  const buscar = q.trim().toLowerCase();
  const visibles = (docentes ?? []).filter((d) => !buscar || `${d.nombres} ${d.celular ?? ""}`.toLowerCase().includes(buscar));

  const panorama = vista === "notas" ? await cargarPanoramaNotas() : null;
  const urlVista = (v: Vista) => `/secretaria/docentes?vista=${v}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <div className="flex flex-col gap-6">
      <TituloPagina
        titulo="Docentes"
        descripcion="Registra docentes, cambia su código de 4 dígitos y marca su asistencia si olvidaron hacerlo."
        acciones={
          <div className="flex flex-wrap gap-2">
            <Link
              href={`${RUTA_ASISTENCIA}?volver=secretaria`}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-4 py-3 text-sm font-extrabold text-azul-oscuro shadow-lg shadow-amber-400/30 transition-all hover:-translate-y-0.5 active:scale-95"
            >
              <IconoTeclado className="h-5 w-5" /> Pantalla de asistencia
            </Link>
            <Link
              href="/secretaria/docentes/nuevo"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-azul-brillante to-azul-medio px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-azul-brillante/30 transition-all hover:-translate-y-0.5 active:scale-95"
            >
              ＋ Registrar docente
            </Link>
            <SubirLista tipo="docentes" />
          </div>
        }
      />

      {vista === "codigos" && <AjusteTolerancia actual={tolerancia} />}

      <nav aria-label="Secciones" className="flex flex-wrap gap-2">
        {VISTAS.map((v) => (
          <Link key={v.id} href={urlVista(v.id)} aria-current={v.id === vista ? "page" : undefined} className={`inline-flex min-h-11 items-center gap-2 rounded-t-2xl px-4 text-sm font-extrabold transition-colors sm:px-5 ${v.id === vista ? "bg-azul-brillante text-white shadow-md" : "bg-white text-gray-600 ring-1 ring-sky-100 hover:bg-sky-50"}`}>
            <span aria-hidden>{v.icono}</span>
            {v.texto}
          </Link>
        ))}
      </nav>

      <form action="/secretaria/docentes">
        <input type="hidden" name="vista" value={vista} />
        <input
          name="q"
          defaultValue={q}
          placeholder="🔎 Buscar docente por nombre o celular…"
          className="w-full max-w-md rounded-full border border-gray-200 bg-white px-5 py-3 text-sm shadow-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30"
        />
      </form>

      {vista === "datos" && (
        <Seccion titulo={`${visibles.length} docente(s)`} descripcion="Datos personales, contrato y documentos entregados.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-gray-500">
                  {["Docente", "Carnet", "Celular", "Dirección", "Contrato", "Documentos", "Observaciones", ""].map((c) => (
                    <th key={c} className="px-2 py-2">{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibles.map((d) => {
                  const docs: [string, boolean][] = [["CV", d.documento_cv], ["Carnet", d.documento_carnet], ["Contrato", d.documento_contrato]];
                  return (
                    <tr key={d.id} className={`border-t border-gray-100 align-top ${suspendidos.has(d.id) ? "bg-rose-50/60" : ""}`}>
                      <td className="px-2 py-3 font-bold text-azul-oscuro">{d.nombres}{suspendidos.has(d.id) && <span className="ml-2 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] text-white">Suspendido</span>}</td>
                      <td className="px-2 py-3">{d.carnet_identidad ?? "—"}</td>
                      <td className="px-2 py-3">{d.celular ?? "—"}</td>
                      <td className="px-2 py-3">{d.direccion ?? "—"}</td>
                      <td className="px-2 py-3 whitespace-nowrap">{d.fecha_inicio ?? "—"} → {d.fecha_final ?? "sin vencimiento"}</td>
                      <td className="px-2 py-3">
                        <div className="flex flex-wrap gap-1">
                          {docs.map(([n, ok]) => (
                            <span key={n} className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${ok ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-700"}`}>{ok ? "✓" : "✗"} {n}</span>
                          ))}
                        </div>
                      </td>
                      <td className="max-w-[14rem] px-2 py-3 text-gray-600">{d.observaciones ?? "—"}</td>
                      <td className="px-2 py-3"><Link href={`/secretaria/docentes/${d.id}`} className="rounded-xl bg-sky-50 px-3 py-1.5 text-xs font-bold text-azul-brillante hover:bg-sky-100">Editar</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {visibles.length === 0 && <p className="py-6 text-center text-gray-500">No hay docentes con ese filtro.</p>}
        </Seccion>
      )}

      {vista === "notas" && (panorama ? <CalificacionesDocentes panorama={panorama} buscar={buscar} /> : <p className="text-gray-500">No tienes permiso para ver las calificaciones.</p>)}

      {vista === "codigos" && <Seccion titulo={`${visibles.length} docente(s)`} descripcion="El código es único por docente y no se puede repetir.">
        <ul className="flex flex-col divide-y divide-gray-100">
          {visibles.map((d) => {
            const suyas = marcasDe(d.id);
            const suspendido = suspendidos.has(d.id);
            const suyos = cursosPor.get(d.id) ?? [];
            return (
              <li key={d.id} className={`grid grid-cols-1 items-center gap-4 py-4 lg:grid-cols-[1.5fr_1.3fr_1fr_auto] ${suspendido ? "bg-rose-50/60" : ""}`}>
                <div className="flex items-center gap-3">
                  <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br text-sm font-extrabold text-white shadow ${gradienteDe(d.nombres)}`}>
                    {iniciales(d.nombres)}
                  </span>
                  <div className="min-w-0">
                    <Link href={`/secretaria/docentes/${d.id}`} className="font-bold text-azul-oscuro hover:text-azul-brillante hover:underline">
                      {d.nombres}
                    </Link>
                    <p className="text-xs text-gray-500">{d.celular ?? "Sin celular"}</p>
                    {suspendido && <span className="mt-1 inline-block rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">🚫 Suspendido: ya no trabaja aquí</span>}
                    <div className="mt-1 flex flex-wrap gap-1">
                      {suyos.length === 0 && <span className="text-xs text-gray-400">Sin cursos asignados</span>}
                      {suyos.map((c) => (
                        <span key={c} className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-800">
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <div>
                  <Ayuda className="mb-1" titulo="Código de asistencia" texto="Número de 4 dígitos que el docente teclea en la tablet para marcar su entrada y su salida. Es único: no se puede repetir entre docentes. «Crear otro» inventa uno nuevo."><p className="text-xs font-bold uppercase text-gray-400">Código de asistencia</p></Ayuda>
                  <EditorCodigo docenteId={d.id} codigo={d.codigo_asistencia} />
                </div>
                <div>
                  <Ayuda className="mb-1" titulo="Hoy" texto="La hora a la que marcó hoy. Con segundos si marcó con su código en la tablet; sin segundos y con «cuaderno» si la secretaria la anotó a mano."><p className="text-xs font-bold uppercase text-gray-400">Hoy</p></Ayuda>
                  <div className="flex flex-col items-start gap-1">
                    {suyas.length === 0 && <p className="rounded-full bg-gray-100 px-3 py-1 text-xs font-bold text-gray-500">Aún no marcó</p>}
                    {suyas.map((m) => (
                      <p key={m.hora_llegada} className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                        Entrada {horaMarca(m.hora_llegada, m.origen)}
                        {m.hora_salida ? ` · Salida ${horaMarca(m.hora_salida, m.origen)}` : ""}
                        {m.origen === "manual" ? " · cuaderno" : ""}
                      </p>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <HorariosDocente docenteId={d.id} nombre={d.nombres} cursos={horariosDe(d.id)} />
                  <BotonAsistenciaManual docenteId={d.id} nombre={d.nombres} hoy={hoy} minutosAhora={minutosAhora} yaMarcado={suyas.length > 0} />
                  <Link href={`/secretaria/docentes/${d.id}`} className="rounded-xl bg-sky-50 px-3 py-1.5 text-xs font-bold text-azul-brillante hover:bg-sky-100">
                    Editar
                  </Link>
                  <SuspenderDocente docenteId={d.id} nombre={d.nombres} suspendido={suspendido} cursos={suyos.length} />
                </div>
              </li>
            );
          })}
        </ul>
        {visibles.length === 0 && <p className="py-6 text-center text-gray-500">No hay docentes con ese filtro.</p>}
      </Seccion>}
    </div>
  );
}
