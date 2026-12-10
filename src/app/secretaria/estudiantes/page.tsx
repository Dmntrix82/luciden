import type { Metadata } from "next";
import { SubirLista } from "@/components/panel/SubirLista";
import { BotonesEstudiante } from "@/components/panel/BotonesEstudiante";
import Link from "next/link";
import { obtenerCobranza, apellidosNombres } from "@/lib/panel-datos";
import { fechaCorta } from "@/lib/bolivia";
import { enlaceWhatsApp } from "@/lib/whatsapp";
import { InsigniaCobro, Seccion, TituloPagina } from "@/components/panel/Piezas";
import { IconoWhatsApp } from "@/components/ui/IconosEducativos";
import { Ayuda } from "@/components/ui/Ayuda";

export const metadata: Metadata = { title: "Estudiantes — Secretaría" };
// La subida masiva de listas guarda muchos registros: puede tardar
export const maxDuration = 60;

const POR_PAGINA = 25;

const FILTROS = [
  { clave: "todos", etiqueta: "Todos" },
  { clave: "vencido", etiqueta: "🚫 Sin acceso" },
  { clave: "vence_hoy", etiqueta: "Vencen hoy" },
  { clave: "por_vencer", etiqueta: "Por vencer" },
  { clave: "al_dia", etiqueta: "Al día" },
  { clave: "inactivo", etiqueta: "Inactivos" },
] as const;

const AYUDA_FILTRO: Record<string, string> = {
  todos: "Todos los estudiantes inscritos, sin filtrar.",
  vencido: "Mensualidad vencida: NO deben ingresar a clase hasta que paguen.",
  vence_hoy: "Su mensualidad vence hoy: cóbrala o avísales por WhatsApp.",
  por_vencer: "Su mensualidad vence en los próximos 3 días.",
  al_dia: "Tienen todas las mensualidades pagadas hasta hoy.",
  inactivo: "Abandonaron el curso o fueron desactivados. No se les cobra.",
};

const COLORES_ETIQUETA = [
  "bg-sky-100 text-sky-800",
  "bg-violet-100 text-violet-800",
  "bg-emerald-100 text-emerald-800",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-800",
  "bg-teal-100 text-teal-800",
];

function colorCurso(nombre: string) {
  let h = 0;
  for (const c of nombre) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COLORES_ETIQUETA[h % COLORES_ETIQUETA.length];
}

export default async function PaginaEstudiantesSecretaria({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; curso?: string; estado?: string; sexo?: string; pagina?: string }>;
}) {
  const { q = "", curso = "", estado = "todos", sexo = "", pagina = "1" } = await searchParams;
  const { filas, resumen, error } = await obtenerCobranza();

  const cursos = Array.from(new Set(filas.flatMap((f) => f.cursos))).sort((a, b) => a.localeCompare(b));
  const buscar = q.trim().toLowerCase();

  const visibles = filas
    .filter((f) => {
      if (estado !== "todos" && f.cobro.estado !== estado) return false;
      if (curso && !f.cursos.includes(curso)) return false;
      if (sexo && f.estudiante.sexo !== sexo) return false;
      if (!buscar) return true;
      const e = f.estudiante;
      const texto = `${e.apellido_paterno} ${e.apellido_materno} ${e.nombres} ${e.cedula_identidad ?? ""} ${e.codigo_estudiante} ${f.contactos.map((c) => c.numero).join(" ")}`.toLowerCase();
      return texto.includes(buscar);
    })
    // Lista alfabética por apellidos
    .sort(
      (a, b) =>
        a.estudiante.apellido_paterno.localeCompare(b.estudiante.apellido_paterno) ||
        a.estudiante.apellido_materno.localeCompare(b.estudiante.apellido_materno) ||
        a.estudiante.nombres.localeCompare(b.estudiante.nombres)
    );

  const totalPaginas = Math.max(1, Math.ceil(visibles.length / POR_PAGINA));
  const paginaActual = Math.min(Math.max(1, Number(pagina) || 1), totalPaginas);
  const pagina_ = visibles.slice((paginaActual - 1) * POR_PAGINA, paginaActual * POR_PAGINA);

  const cuenta: Record<string, number> = {
    todos: filas.length,
    vencido: resumen.vencido,
    vence_hoy: resumen.vence_hoy,
    por_vencer: resumen.por_vencer,
    al_dia: resumen.al_dia,
    inactivo: resumen.inactivo,
  };

  const enlace = (cambios: Record<string, string>) => {
    const p = new URLSearchParams();
    const base: Record<string, string> = { q, curso, estado, sexo, ...cambios };
    for (const [k, v] of Object.entries(base)) if (v && !(k === "estado" && v === "todos")) p.set(k, v);
    const s = p.toString();
    return `/secretaria/estudiantes${s ? `?${s}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-6">
      <TituloPagina
        titulo="Estudiantes"
        descripcion="Busca por apellido, nombre, carnet, código o celular. Toca un nombre para ver su ficha, cobrar o editar."
        acciones={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/secretaria/estudiantes/calificaciones" className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-4 py-3 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/30 transition-all hover:-translate-y-0.5 active:scale-95">
              📊 Calificaciones
            </Link>
            <BotonesEstudiante />
            <SubirLista tipo="estudiantes" />
          </div>
        }
      />

      {error && (
        <div className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 ring-1 ring-rose-200" role="alert">
          No se pudo cargar la lista de estudiantes.
          {process.env.NODE_ENV !== "production" && <span className="block font-mono text-xs font-normal">Detalle técnico: {error}</span>}
        </div>
      )}

      {/* Filtros por estado */}
      <div className="flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <Ayuda key={f.clave} titulo={f.etiqueta} texto={AYUDA_FILTRO[f.clave]}>
            <Link
              href={enlace({ estado: f.clave, pagina: "" })}
              className={`rounded-full px-4 py-2 text-sm font-bold transition-all active:scale-95 ${
                estado === f.clave
                  ? "bg-azul-brillante text-white shadow-lg shadow-azul-brillante/30"
                  : "bg-white text-gray-600 shadow hover:-translate-y-0.5 hover:text-azul-brillante"
              }`}
            >
              {f.etiqueta} <span className="opacity-70">({cuenta[f.clave]})</span>
            </Link>
          </Ayuda>
        ))}
      </div>

      {/* Buscador */}
      <form action="/secretaria/estudiantes" className="flex flex-wrap items-center gap-2">
        {estado !== "todos" && <input type="hidden" name="estado" value={estado} />}
        <input
          name="q"
          defaultValue={q}
          placeholder="🔎 Buscar: apellido, nombre, carnet, código, celular…"
          className="min-w-64 flex-1 rounded-full border border-gray-200 bg-white px-5 py-3 text-sm shadow-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30"
        />
        <select name="curso" defaultValue={curso} className="rounded-full border border-gray-200 bg-white px-4 py-3 text-sm shadow-sm">
          <option value="">Todos los cursos</option>
          {cursos.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select name="sexo" defaultValue={sexo} className="rounded-full border border-gray-200 bg-white px-4 py-3 text-sm shadow-sm">
          <option value="">Ambos sexos</option>
          <option value="Femenino">Femenino</option>
          <option value="Masculino">Masculino</option>
        </select>
        <button className="rounded-full bg-azul-brillante px-6 py-3 text-sm font-bold text-white shadow-lg shadow-azul-brillante/30 transition-all hover:-translate-y-0.5 active:scale-95">
          Buscar
        </button>
        {(q || curso || sexo || estado !== "todos") && (
          <Link href="/secretaria/estudiantes" className="text-sm font-bold text-gray-500 hover:text-azul-brillante">
            Limpiar
          </Link>
        )}
      </form>

      <Seccion titulo={`${visibles.length} estudiante(s)`} descripcion={`Página ${paginaActual} de ${totalPaginas}`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-gray-400">
              <tr>
                <th className="pb-2 pr-3"><Ayuda titulo="Carnet / Código" texto="Arriba: cédula de identidad. Abajo en gris: código interno del estudiante, que el sistema crea solo.">Carnet / Código</Ayuda></th>
                <th className="pb-2 pr-3">Apellidos y nombres</th>
                <th className="pb-2 pr-3">Cursos</th>
                <th className="pb-2 pr-3">Celular</th>
                <th className="pb-2 pr-3"><Ayuda titulo="Mensualidad" texto="Lo que paga cada mes por sus cursos, en bolivianos.">Mensualidad</Ayuda></th>
                <th className="pb-2 pr-3"><Ayuda titulo="Vence" texto="Fecha de su próxima mensualidad. Siempre vence el mismo día de cada mes en que empezó el curso.">Vence</Ayuda></th>
                <th className="pb-2 pr-3">Cobrar</th>
                <th className="pb-2"><Ayuda titulo="Estado" texto="Si está al día, por vencer, vencido (sin acceso) o inactivo. Pasa el cursor sobre cada etiqueta para ver qué significa.">Estado</Ayuda></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {pagina_.map((f) => {
                const e = f.estudiante;
                return (
                  <tr key={e.id} className="align-top transition-colors hover:bg-sky-50/60">
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-gray-700">{e.cedula_identidad ?? "—"}</p>
                      <p className="text-xs text-gray-400">{e.codigo_estudiante}</p>
                    </td>
                    <td className="py-3 pr-3 font-bold">
                      <Link href={`/secretaria/estudiantes/${e.id}`} className="text-azul-oscuro hover:text-azul-brillante hover:underline">
                        {apellidosNombres(e)}
                      </Link>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex max-w-56 flex-wrap gap-1">
                        {f.cursos.length === 0 && <span className="text-gray-400">—</span>}
                        {f.cursos.map((c) => (
                          <span key={c} className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${colorCurso(c)}`}>
                            {c}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      {f.contactos.length === 0 && <span className="text-gray-400">—</span>}
                      {f.contactos.slice(0, 2).map((c, i) => {
                        const wa = enlaceWhatsApp(c.numero, `Hola, le escribimos del Instituto LUCIDEN sobre ${e.nombres}.`);
                        return (
                          <p key={i} className="flex items-center gap-1.5 text-gray-700">
                            <span>{c.numero}</span>
                            {c.etiqueta && <span className="text-xs text-gray-400">({c.etiqueta})</span>}
                            {wa && (
                              <a href={wa} target="_blank" rel="noopener noreferrer" title="Abrir WhatsApp" className="text-[#25D366] transition-transform hover:scale-125">
                                <IconoWhatsApp className="h-4 w-4" />
                              </a>
                            )}
                          </p>
                        );
                      })}
                    </td>
                    <td className="py-3 pr-3 text-gray-700">Bs. {Number(e.mensualidad).toFixed(2)}</td>
                    <td className="py-3 pr-3 text-gray-600">{f.cobro.vencimiento ? fechaCorta(f.cobro.vencimiento) : "—"}</td>
                    <td className="py-3 pr-3">
                      <Link href={`/secretaria/estudiantes/${e.id}#pago`} className="whitespace-nowrap rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:scale-95">
                        💵 Cobrar
                      </Link>
                    </td>
                    <td className="py-3">
                      <InsigniaCobro estado={f.cobro.estado} dias={f.cobro.diasParaVencer} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {visibles.length === 0 && (
            <p className="py-10 text-center text-gray-500">
              No encontramos estudiantes con ese filtro.{" "}
              <Link href="/secretaria/estudiantes/nuevo" className="font-bold text-azul-brillante hover:underline">
                Registrar uno nuevo
              </Link>
            </p>
          )}
        </div>

        {totalPaginas > 1 && (
          <div className="mt-5 flex items-center justify-between gap-3 border-t border-gray-100 pt-4 text-sm">
            {paginaActual > 1 ? (
              <Link href={enlace({ pagina: String(paginaActual - 1) })} className="rounded-full bg-white px-4 py-2 font-bold text-azul-brillante shadow hover:-translate-y-0.5">
                ← Anterior
              </Link>
            ) : (
              <span />
            )}
            <span className="text-gray-500">
              Página {paginaActual} de {totalPaginas}
            </span>
            {paginaActual < totalPaginas ? (
              <Link href={enlace({ pagina: String(paginaActual + 1) })} className="rounded-full bg-white px-4 py-2 font-bold text-azul-brillante shadow hover:-translate-y-0.5">
                Siguiente →
              </Link>
            ) : (
              <span />
            )}
          </div>
        )}
      </Seccion>
    </div>
  );
}
