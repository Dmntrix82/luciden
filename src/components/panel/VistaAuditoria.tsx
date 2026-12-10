import Link from "next/link";
import { crearClienteAdminLibre } from "@/lib/supabase/admin-libre";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { formatearFechaHora } from "@/lib/fecha";
import { Seccion, TituloPagina } from "@/components/panel/Piezas";

const POR_PAGINA = 40;

const CATEGORIAS = ["Inicios de sesión", "Cuentas y contraseñas", "Estudiantes", "Inscripciones", "Cobros", "Cursos", "Docentes", "Secretarias", "Asistencia de docentes", "Asistencia de estudiantes", "Pagos a docentes", "Notas", "Pedidos", "Horarios", "Importaciones", "Descargas", "Página web", "Otros"];
const ICONO: Record<string, string> = {
  "Inicios de sesión": "🔐",
  "Cuentas y contraseñas": "🔑",
  Estudiantes: "🎓",
  Inscripciones: "📝",
  Cobros: "💵",
  Cursos: "📚",
  Docentes: "👩‍🏫",
  Secretarias: "🗂️",
  "Asistencia de docentes": "⏰",
  "Asistencia de estudiantes": "📋",
  "Pagos a docentes": "🧾",
  Notas: "📊",
  Pedidos: "📨",
  Horarios: "🧩",
  Importaciones: "📥",
  Descargas: "📤",
  "Página web": "🌐",
  Otros: "•",
};
const ROLES: Record<string, string> = { admin_db: "Administrador BD", admin_contenido: "Directora", secretaria: "Secretaria", docente: "Docente", sistema: "Sistema", visitante: "Sin sesión", cliente: "Sin rol" };
const ACCIONES = ["creó", "modificó", "eliminó", "inició sesión", "falló el ingreso", "cambió contraseña", "restableció contraseña", "envió correo", "marcó asistencia", "suspendió", "reactivó", "descargó", "importó"];

function colorAccion(a: string) {
  if (a === "falló el ingreso" || a === "eliminó" || a === "suspendió") return "bg-rose-100 text-rose-700";
  if (a.includes("contraseña") || a === "envió correo") return "bg-amber-100 text-amber-800";
  if (a === "creó" || a === "importó" || a === "reactivó") return "bg-emerald-100 text-emerald-700";
  if (a === "inició sesión" || a === "marcó asistencia") return "bg-sky-100 text-sky-800";
  return "bg-indigo-100 text-indigo-700";
}

interface Fila {
  id: string;
  accion: string;
  descripcion_legible: string;
  usuario_nombre: string | null;
  rol_usuario: string | null;
  categoria: string | null;
  fecha_hora: string;
}

/** Registro de todo lo que se hace en el sistema: quién, qué, cuándo. Lo ven la dirección y el administrador. */
export async function VistaAuditoria({ ruta, searchParams }: { ruta: string; searchParams: { q?: string; categoria?: string; rol?: string; accion?: string; desde?: string; hasta?: string; pagina?: string } }) {
  const u = await obtenerUsuarioActual();
  if (!u?.perfil?.activo || !["admin_contenido", "admin_db"].includes(u.perfil.rol)) {
    return <p className="rounded-2xl bg-rose-50 p-4 text-sm font-bold text-rose-700">No tienes permiso para ver la auditoría.</p>;
  }
  const { q = "", categoria = "", rol = "", accion = "", desde = "", hasta = "" } = searchParams;
  const pagina = Math.max(1, Number(searchParams.pagina) || 1);

  let consulta = crearClienteAdminLibre().from("historial_cambios").select("id, accion, descripcion_legible, usuario_nombre, rol_usuario, categoria, fecha_hora", { count: "exact" }).order("fecha_hora", { ascending: false });
  if (categoria) consulta = consulta.eq("categoria", categoria);
  if (rol) consulta = consulta.eq("rol_usuario", rol);
  if (accion) consulta = consulta.eq("accion", accion);
  if (desde) consulta = consulta.gte("fecha_hora", `${desde}T00:00:00-04:00`);
  if (hasta) consulta = consulta.lte("fecha_hora", `${hasta}T23:59:59-04:00`);
  const buscar = q.trim().replace(/[%,()*]/g, " ");
  if (buscar) consulta = consulta.or(`descripcion_legible.ilike.%${buscar}%,usuario_nombre.ilike.%${buscar}%`);
  const { data, count, error } = await consulta.range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);
  const filas = (data ?? []) as Fila[];
  const totalPaginas = Math.max(1, Math.ceil((count ?? 0) / POR_PAGINA));

  const enlace = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, categoria, rol, accion, desde, hasta, pagina: String(p) })) if (v && !(k === "pagina" && v === "1")) sp.set(k, v);
    return `${ruta}${sp.toString() ? `?${sp}` : ""}`;
  };
  const campo = "min-h-11 rounded-xl border border-sky-200 bg-white px-3 text-sm outline-none focus:border-azul-brillante";

  return (
    <div className="flex flex-col gap-5">
      <TituloPagina titulo="Auditoría" descripcion="Registro de todo lo que se hace en el sistema: quién lo hizo, qué hizo y cuándo. Nadie puede borrarlo ni cambiarlo desde la aplicación." />

      <form method="get" className="grid grid-cols-1 gap-3 rounded-3xl bg-white/90 p-4 shadow ring-1 ring-sky-100 sm:grid-cols-2 lg:grid-cols-6">
        <input name="q" defaultValue={q} placeholder="Buscar persona o palabra…" className={`${campo} lg:col-span-2`} />
        <select name="categoria" defaultValue={categoria} className={campo}>
          <option value="">Todas las áreas</option>
          {CATEGORIAS.map((c) => (
            <option key={c} value={c}>
              {ICONO[c]} {c}
            </option>
          ))}
        </select>
        <select name="rol" defaultValue={rol} className={campo}>
          <option value="">Todos los roles</option>
          {Object.entries(ROLES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select name="accion" defaultValue={accion} className={campo}>
          <option value="">Toda acción</option>
          {ACCIONES.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2 lg:col-span-3">
          <label className="flex items-center gap-1 text-xs font-bold text-gray-600">
            Desde <input type="date" name="desde" defaultValue={desde} className={campo} />
          </label>
          <label className="flex items-center gap-1 text-xs font-bold text-gray-600">
            Hasta <input type="date" name="hasta" defaultValue={hasta} className={campo} />
          </label>
        </div>
        <div className="flex gap-2 lg:col-span-3 lg:justify-end">
          <button type="submit" className="min-h-11 rounded-xl bg-azul-brillante px-5 text-sm font-extrabold text-white shadow active:scale-95">
            Filtrar
          </button>
          <Link href={ruta} className="inline-flex min-h-11 items-center rounded-xl bg-gray-100 px-4 text-sm font-bold text-gray-700">
            Limpiar
          </Link>
        </div>
      </form>

      {error && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800 ring-1 ring-amber-200">Falta un paso: ejecuta el archivo <b>supabase/aplicar_auditoria.sql</b> en el SQL Editor de Supabase para activar los filtros y el registro completo.</p>}

      <Seccion titulo={`${(count ?? 0).toLocaleString("es-BO")} registro(s)`} descripcion="Lo más reciente primero. Las horas son de La Paz.">
        {filas.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-500">No hay actividad con esos filtros.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-gray-100">
            {filas.map((f) => (
              <li key={f.id} className="flex gap-3 py-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-xl" aria-hidden>
                  {ICONO[f.categoria ?? "Otros"] ?? "•"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-gray-900">{f.descripcion_legible}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
                    <span className={`rounded-full px-2 py-0.5 font-bold ${colorAccion(f.accion)}`}>{f.accion}</span>
                    {f.categoria && <span className="rounded-full bg-gray-100 px-2 py-0.5 font-semibold">{f.categoria}</span>}
                    {f.usuario_nombre && (
                      <span>
                        👤 {f.usuario_nombre}
                        {f.rol_usuario ? ` · ${ROLES[f.rol_usuario] ?? f.rol_usuario}` : ""}
                      </span>
                    )}
                    <span>· {formatearFechaHora(f.fecha_hora)}</span>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Seccion>

      <div className="flex items-center justify-between text-sm text-gray-600">
        <span>
          Página {pagina} de {totalPaginas}
        </span>
        <div className="flex gap-2">
          <Link href={enlace(Math.max(1, pagina - 1))} aria-disabled={pagina <= 1} className={`rounded-xl border px-4 py-2 font-bold ${pagina <= 1 ? "pointer-events-none border-gray-200 text-gray-300" : "border-sky-200 bg-white text-azul-oscuro"}`}>
            ← Anterior
          </Link>
          <Link href={enlace(Math.min(totalPaginas, pagina + 1))} aria-disabled={pagina >= totalPaginas} className={`rounded-xl border px-4 py-2 font-bold ${pagina >= totalPaginas ? "pointer-events-none border-gray-200 text-gray-300" : "border-sky-200 bg-white text-azul-oscuro"}`}>
            Siguiente →
          </Link>
        </div>
      </div>
    </div>
  );
}
