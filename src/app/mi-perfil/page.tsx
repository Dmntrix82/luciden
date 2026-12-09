import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { esEditorActivo } from "@/lib/personal-estado";
import { fechaCorta } from "@/lib/bolivia";
import { NOMBRE_ROL } from "@/lib/usuarios-personal";
import { FormularioFotoPerfil } from "@/components/perfil/FormularioFotoPerfil";
import { FormularioDatosPerfil } from "@/components/perfil/FormularioDatosPerfil";
import { FormularioCambiarCorreo } from "@/components/perfil/FormularioCambiarCorreo";
import { FormularioCambiarContrasena } from "@/components/perfil/FormularioCambiarContrasena";

export const metadata: Metadata = { title: "Mi perfil — Instituto LUCIDEN" };

const QUE_PUEDES_HACER: Record<string, string[]> = {
  secretaria: ["Registrar estudiantes, inscribirlos en cursos y cobrar", "Registrar docentes y crear cursos", "Armar horarios y atender los pedidos de los docentes", "Editar los textos de la página pública"],
  admin_contenido: ["Ver indicadores, cobranza y docentes", "Crear cuentas de secretarias y docentes", "Hacer todo lo que hace la secretaría", "Editar los textos de la página pública"],
  admin_db: ["Crear y administrar todas las cuentas", "Restablecer contraseñas", "Gestionar cursos y estudiantes", "Revisar el historial de cambios"],
  docente: ["Pasar lista en tus cursos", "Pedir materiales a secretaría y ver su respuesta", "Cambiar tu foto, tus datos y tu contraseña"],
};

export default async function PaginaMiPerfil() {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) redirect("/login");

  const perfil = usuario.perfil;
  const rol = perfil?.rol ?? "cliente";
  const supabase = await crearClienteServidor();

  // Contrato (solo secretaría y docentes lo tienen)
  let contrato: { inicio: string | null; final: string | null } | null = null;
  if (rol === "secretaria") {
    const { data } = await supabase.from("secretarias").select("fecha_inicio, fecha_final").eq("id", usuario.id).maybeSingle();
    if (data) contrato = { inicio: data.fecha_inicio, final: data.fecha_final };
  } else if (rol === "docente") {
    const { data } = await supabase.from("docentes").select("fecha_inicio, fecha_final").eq("perfil_id", usuario.id).maybeSingle();
    if (data) contrato = { inicio: data.fecha_inicio, final: data.fecha_final };
  }
  const vigente = contrato ? esEditorActivo(contrato.final) : null;
  const desde = perfil?.created_at ? fechaCorta(perfil.created_at.slice(0, 10)) : null;
  const tareas = QUE_PUEDES_HACER[rol] ?? [];

  return (
    <div className="flex flex-col gap-6">
      {/* ===== Tarjeta de identidad ===== */}
      <section className="hero-fondo relative overflow-hidden rounded-3xl p-6 text-white shadow-xl shadow-azul-oscuro/25 sm:p-8">
        <div className="hero-puntos pointer-events-none absolute inset-0 opacity-60" />
        <div className="mancha -right-16 -top-20 h-64 w-64 bg-amber-300/60" />
        <div className="relative grid items-center gap-7 lg:grid-cols-[auto_1fr_20rem]">
          <FormularioFotoPerfil fotoUrl={perfil?.foto_url ?? null} nombreCompleto={perfil?.nombre_completo ?? null} />

          <div className="text-center lg:text-left">
            <span className="inline-block rounded-full bg-amber-300 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-azul-oscuro">
              {NOMBRE_ROL[rol] ?? rol}
            </span>
            <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">{perfil?.nombre_completo ?? "Mi perfil"}</h1>
            <p className="mt-1 font-mono text-lg text-sky-200">@{perfil?.nombre_usuario ?? "—"}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2 lg:justify-start">
              <span className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-semibold ring-1 ring-white/25">✉️ {usuario.email ?? "—"}</span>
              {desde && <span className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-semibold ring-1 ring-white/25">📅 Cuenta desde el {desde}</span>}
              <span className="rounded-full bg-emerald-400/90 px-3 py-1.5 text-sm font-extrabold text-azul-oscuro">● Cuenta activa</span>
            </div>
          </div>

          <div className="rounded-2xl bg-white/12 p-4 ring-1 ring-white/25 backdrop-blur">
            {contrato ? (
              <>
                <p className="text-xs font-extrabold uppercase tracking-wider text-white/70">Mi contrato</p>
                <p className={`mt-1 inline-block rounded-full px-3 py-1 text-sm font-extrabold ${vigente ? "bg-emerald-400 text-azul-oscuro" : "bg-rose-500 text-white"}`}>
                  {vigente ? "✔ Vigente" : "⚠ Vencido (solo lectura)"}
                </p>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-white/70">Desde</dt>
                    <dd className="font-bold">{contrato.inicio ? fechaCorta(contrato.inicio) : "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-white/70">Hasta</dt>
                    <dd className="font-bold">{contrato.final ? fechaCorta(contrato.final) : "Sin vencimiento"}</dd>
                  </div>
                </dl>
              </>
            ) : (
              <>
                <p className="text-xs font-extrabold uppercase tracking-wider text-white/70">Con tu rol puedes</p>
                <ul className="mt-2 space-y-1.5 text-sm font-semibold">
                  {tareas.map((t) => (
                    <li key={t}>✔ {t}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>

        {contrato && tareas.length > 0 && (
          <ul className="relative mt-6 grid gap-2 border-t border-white/20 pt-5 text-sm font-semibold sm:grid-cols-2 lg:grid-cols-4">
            {tareas.map((t) => (
              <li key={t} className="rounded-xl bg-white/10 px-3 py-2">
                ✔ {t}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ===== Formularios ===== */}
      <div className="grid gap-6 lg:grid-cols-3">
        <FormularioDatosPerfil nombreCompleto={perfil?.nombre_completo ?? null} nombreUsuario={perfil?.nombre_usuario ?? null} />
        <FormularioCambiarCorreo correoActual={usuario.email ?? "—"} />
        <FormularioCambiarContrasena />
      </div>
    </div>
  );
}
