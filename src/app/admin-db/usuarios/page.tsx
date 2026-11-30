import type { Metadata } from "next";
import Link from "next/link";
import { crearClienteServidor } from "@/lib/supabase/server";
import { esEditorActivo } from "@/lib/personal-estado";
import { NOMBRE_ROL } from "@/lib/usuarios-personal";
import { BotonDesactivar, FormularioReactivar } from "@/components/admin/AccionesUsuario";
import { BotonRestablecer } from "@/components/admin/BotonRestablecer";
import { Seccion, TituloPagina } from "@/components/panel/Piezas";
import {
  IconoBirrete,
  IconoLibro,
  IconoUsuarios,
  IconoEstrella,
} from "@/components/ui/IconosEducativos";

export const metadata: Metadata = { title: "Gestión de usuarios — Administración" };

const FILTROS = [
  { clave: "todos", etiqueta: "Todos" },
  { clave: "admin_contenido", etiqueta: "Directores" },
  { clave: "secretaria", etiqueta: "Secretarias" },
  { clave: "docente", etiqueta: "Docentes" },
  { clave: "admin_db", etiqueta: "Base de datos" },
  { clave: "cliente", etiqueta: "Sin rol" },
] as const;

const COLOR_ROL: Record<string, string> = {
  admin_contenido: "bg-violet-100 text-violet-800",
  secretaria: "bg-sky-100 text-sky-800",
  docente: "bg-emerald-100 text-emerald-800",
  admin_db: "bg-amber-100 text-amber-800",
  cliente: "bg-gray-100 text-gray-600",
};

export default async function PaginaGestionUsuarios({
  searchParams,
}: {
  searchParams: Promise<{ rol?: string; q?: string }>;
}) {
  const { rol = "todos", q = "" } = await searchParams;
  const supabase = await crearClienteServidor();

  const [{ data: perfiles }, { data: docentes }, { data: secretarias }] = await Promise.all([
    supabase.from("perfiles").select("*").order("created_at", { ascending: false }),
    supabase.from("docentes").select("id, perfil_id, fecha_final"),
    supabase.from("secretarias").select("id, fecha_final"),
  ]);

  const docentePorPerfil = new Map((docentes ?? []).filter((d) => d.perfil_id).map((d) => [d.perfil_id!, d]));
  const secretariaPorId = new Map((secretarias ?? []).map((s) => [s.id, s]));

  const buscar = q.trim().toLowerCase();
  const todos = perfiles ?? [];
  const visibles = todos.filter((p) => {
    if (rol !== "todos" && p.rol !== rol) return false;
    if (!buscar) return true;
    return `${p.nombre_completo ?? ""} ${p.nombre_usuario ?? ""}`.toLowerCase().includes(buscar);
  });
  const cuenta = (clave: string) => (clave === "todos" ? todos.length : todos.filter((p) => p.rol === clave).length);

  const crear = [
    { href: "/admin-db/usuarios/nuevo-director", titulo: "Director/a", nota: "Panel de dirección", icono: <IconoEstrella className="h-7 w-7" />, color: "from-violet-400 to-indigo-600" },
    { href: "/admin-db/secretarias/nueva", titulo: "Secretaria", nota: "Inscripciones y cobros", icono: <IconoUsuarios className="h-7 w-7" />, color: "from-sky-400 to-azul-brillante" },
    { href: "/admin-db/docentes/nuevo", titulo: "Docente", nota: "Clases y asistencia", icono: <IconoLibro className="h-7 w-7" />, color: "from-emerald-300 to-teal-500" },
    { href: "/admin-db/nuevo-estudiante", titulo: "Estudiante", nota: "Ficha (sin cuenta de acceso)", icono: <IconoBirrete className="h-7 w-7" />, color: "from-amber-300 to-orange-500" },
  ];

  const enlace = (r: string) => `/admin-db/usuarios?rol=${r}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <div className="flex flex-col gap-6">
      <TituloPagina
        titulo="Gestión de usuarios"
        descripcion="Crea cuentas y restablece contraseñas. El usuario se genera solo (ej. maria.docente) y la contraseña también."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {crear.map((c, i) => (
          <Link
            key={c.href}
            href={c.href}
            className={`entrada tarjeta-elevada flex flex-col items-center gap-1.5 rounded-2xl bg-gradient-to-br p-4 text-center text-white shadow-lg ${c.color}`}
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/20 ring-1 ring-white/30">{c.icono}</span>
            <span className="text-sm font-extrabold">＋ Crear {c.titulo}</span>
            <span className="text-xs text-white/85">{c.nota}</span>
          </Link>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {FILTROS.map((f) => (
          <Link
            key={f.clave}
            href={enlace(f.clave)}
            className={`rounded-full px-4 py-2 text-sm font-bold transition-all active:scale-95 ${
              rol === f.clave
                ? "bg-azul-brillante text-white shadow-lg shadow-azul-brillante/30"
                : "bg-white text-gray-600 shadow hover:-translate-y-0.5 hover:text-azul-brillante"
            }`}
          >
            {f.etiqueta} <span className="opacity-70">({cuenta(f.clave)})</span>
          </Link>
        ))}
        <form action="/admin-db/usuarios" className="ml-auto">
          <input type="hidden" name="rol" value={rol} />
          <input
            name="q"
            defaultValue={q}
            placeholder="🔎 Buscar nombre o usuario…"
            className="w-60 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm shadow-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30"
          />
        </form>
      </div>

      <Seccion titulo={`${visibles.length} cuenta(s)`}>
        {visibles.length === 0 ? (
          <p className="py-8 text-center text-gray-500">No hay cuentas en esta lista.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {visibles.map((p) => {
              const docente = docentePorPerfil.get(p.id);
              const secretaria = secretariaPorId.get(p.id);
              const contrato = p.rol === "docente" ? docente : p.rol === "secretaria" ? secretaria : null;
              const faltanDatos = (p.rol === "docente" && !docente) || (p.rol === "secretaria" && !secretaria);
              const nombre = p.nombre_completo ?? "(sin nombre)";
              return (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0 flex-1 basis-60">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-azul-oscuro">{nombre}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${COLOR_ROL[p.rol] ?? COLOR_ROL.cliente}`}>
                        {NOMBRE_ROL[p.rol] ?? p.rol}
                      </span>
                      {!p.activo && <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700">Desactivada</span>}
                    </div>
                    <p className="font-mono text-sm text-gray-500">@{p.nombre_usuario ?? "—"}</p>
                    {contrato && (
                      <p className="text-xs text-gray-500">
                        {esEditorActivo(contrato.fecha_final) ? "Contrato vigente" : "Contrato vencido (solo lectura)"}
                        {contrato.fecha_final ? ` · hasta ${contrato.fecha_final}` : ""}
                      </p>
                    )}
                    {faltanDatos && (
                      <p className="text-xs font-semibold text-amber-700">
                        Faltan sus datos de contrato —{" "}
                        <Link
                          href={`/admin-db/usuarios/completar-${p.rol === "docente" ? "docente" : "secretaria"}/${p.id}`}
                          className="underline"
                        >
                          completar
                        </Link>
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <BotonRestablecer perfilId={p.id} nombre={nombre} />
                    {docente && (
                      <Link href={`/admin-db/docentes/${docente.id}`} className="rounded-xl bg-sky-50 px-3 py-1.5 text-xs font-bold text-azul-brillante hover:bg-sky-100">
                        Editar datos
                      </Link>
                    )}
                    {secretaria && (
                      <Link href={`/admin-db/secretarias/${p.id}`} className="rounded-xl bg-sky-50 px-3 py-1.5 text-xs font-bold text-azul-brillante hover:bg-sky-100">
                        Editar datos
                      </Link>
                    )}
                    {(p.rol === "docente" || p.rol === "secretaria") &&
                      (p.activo ? (
                        <BotonDesactivar perfilId={p.id} />
                      ) : (
                        <FormularioReactivar perfilId={p.id} tipo={p.rol === "docente" ? "docente" : "secretaria"} />
                      ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Seccion>
    </div>
  );
}
