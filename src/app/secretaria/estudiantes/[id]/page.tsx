import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { fechaCorta, hoyBolivia } from "@/lib/bolivia";
import { calcularCobro } from "@/lib/mora";
import { apellidosNombres } from "@/lib/panel-datos";
import { actualizarEstudianteSecretaria } from "@/lib/actions/secretaria";
import { FormularioInscripcion } from "@/components/panel/FormularioInscripcion";
import { RegistrarPago } from "@/components/panel/RegistrarPago";
import { ContactosWhatsApp, InsigniaCobro, Seccion } from "@/components/panel/Piezas";
import { mensajeCobro } from "@/lib/whatsapp";
import { Ayuda } from "@/components/ui/Ayuda";

export const metadata: Metadata = { title: "Ficha del estudiante — Secretaría" };

export default async function PaginaFichaEstudiante({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ nuevo?: string }>;
}) {
  const { id } = await params;
  const { nuevo } = await searchParams;
  const supabase = await crearClienteServidor();
  const hoy = hoyBolivia();

  const { data: estudiante } = await supabase.from("estudiantes").select("*").eq("id", id).single();
  if (!estudiante) notFound();

  const [{ data: cursos }, { data: extras }, { data: telefonos }, { data: autorizados }, { data: pagos }] =
    await Promise.all([
      supabase.from("cursos").select("id, nombre, precio_mensual").order("nombre"),
      supabase.from("estudiante_cursos").select("curso_id").eq("estudiante_id", id),
      supabase.from("estudiante_telefonos").select("*").eq("estudiante_id", id),
      supabase.from("estudiante_autorizados").select("*").eq("estudiante_id", id),
      supabase.from("pagos").select("*").eq("estudiante_id", id).order("fecha_pago", { ascending: false }),
    ]);

  const totalPagado = (pagos ?? []).reduce((s, p) => s + Number(p.monto), 0);
  const cobro = calcularCobro(estudiante, totalPagado, hoy);
  const idsExtra = (extras ?? []).map((x) => x.curso_id);
  const nombresCursos = [estudiante.curso_id, ...idsExtra]
    .map((cid) => (cursos ?? []).find((c) => c.id === cid)?.nombre)
    .filter(Boolean) as string[];
  const principal = (cursos ?? []).find((c) => c.id === estudiante.curso_id)?.nombre ?? null;
  const mensualidad = Number(estudiante.mensualidad);
  const contactos = (telefonos ?? []).map((t) => ({ numero: t.numero, etiqueta: t.etiqueta }));
  const sugerido = cobro.montoAdeudado > 0 ? cobro.montoAdeudado : mensualidad;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/secretaria/estudiantes" className="text-sm font-bold text-azul-brillante hover:underline">
          ← Volver a estudiantes
        </Link>
        <Ayuda className="!cursor-pointer" titulo="Inscribir a un curso" texto="Agrega un curso a este estudiante sin volver a escribir sus datos. La mensualidad se suma sola.">
          <Link href={`/secretaria/estudiantes/${id}/inscribir`} className="rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg transition-all hover:-translate-y-0.5 active:scale-95">
            📚 {estudiante.curso_id ? "Inscribir en otro curso" : "Inscribir a un curso"}
          </Link>
        </Ayuda>
      </div>
      {!estudiante.curso_id && (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800 ring-1 ring-amber-200">Está registrado pero todavía no tiene curso. Toca el botón verde para inscribirlo.</p>
      )}

      {nuevo && (
        <div className="entrada rounded-2xl bg-emerald-50 p-4 text-emerald-800 ring-1 ring-emerald-200">
          <b>¡Inscripción lista!</b> Ahora puedes registrar su primer pago más abajo, o volver a la lista.
        </div>
      )}

      {/* Cabecera */}
      <div className="hero-fondo relative overflow-hidden rounded-3xl p-6 text-white shadow-xl shadow-azul-oscuro/20 sm:p-8">
        <div className="hero-puntos pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="text-sm font-semibold text-white/70">
              {estudiante.codigo_estudiante} · CI {estudiante.cedula_identidad ?? "sin registrar"}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">{apellidosNombres(estudiante)}</h1>
            <div className="mt-3 flex flex-wrap gap-2">
              {nombresCursos.length === 0 && <span className="text-white/70">Sin curso</span>}
              {nombresCursos.map((c) => (
                <span key={c} className="rounded-full bg-white/15 px-3 py-1 text-sm font-bold ring-1 ring-white/30">
                  {c}
                </span>
              ))}
            </div>
          </div>
          <div className="rounded-2xl bg-white p-4 text-azul-oscuro shadow-lg">
            <InsigniaCobro estado={cobro.estado} dias={cobro.diasParaVencer} />
            <p className="mt-2 text-sm text-gray-500">
              Mensualidad: <b className="text-azul-oscuro">Bs. {mensualidad.toFixed(2)}</b>
            </p>
            {cobro.vencimiento && (
              <p className="text-sm text-gray-500">
                Próximo vencimiento: <b className="text-azul-oscuro">{fechaCorta(cobro.vencimiento)}</b>
              </p>
            )}
            {cobro.montoAdeudado > 0 && (
              <p className="text-sm font-bold text-red-600">Debe: Bs. {cobro.montoAdeudado.toFixed(2)}</p>
            )}
          </div>
        </div>
        {cobro.accesoBloqueado && (
          <p className="relative mt-4 rounded-xl bg-red-500/90 px-4 py-2 text-sm font-bold">
            🚫 Sin acceso: no debe ingresar a clase hasta pagar su mensualidad.
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <Seccion titulo="Contactos" descripcion="Toca una tarjeta verde para abrir WhatsApp con ese contacto (el mensaje ya viene escrito).">
            <ContactosWhatsApp
              contactos={contactos}
              mensaje={
                ["vencido", "vence_hoy", "por_vencer"].includes(cobro.estado)
                  ? mensajeCobro({ estudiante: estudiante.nombres, curso: principal, mensualidad, cobro })
                  : `Hola, le escribimos del Instituto LUCIDEN sobre ${estudiante.nombres}.`
              }
            />
            {(autorizados ?? []).length > 0 && (
              <div className="mt-5 border-t border-gray-100 pt-4">
                <p className="mb-2 text-xs font-bold uppercase text-gray-400">Autorizados a recoger</p>
                <ul className="flex flex-col gap-1.5 text-sm text-gray-700">
                  {(autorizados ?? []).map((a) => (
                    <li key={a.id} className="rounded-xl bg-slate-50 px-3 py-2">
                      <b>{a.nombre}</b>
                      {a.parentesco ? ` (${a.parentesco})` : ""}
                      {a.cedula_identidad ? ` · CI ${a.cedula_identidad}` : ""}
                      {a.telefono ? ` · ${a.telefono}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Seccion>

          <Seccion titulo="Estado de cuenta" descripcion="Cómo van sus pagos hoy.">
            <div className="grid grid-cols-2 gap-3">
              {[
                { t: "Mensualidad", v: `Bs. ${mensualidad.toFixed(2)}`, c: "bg-sky-50 text-azul-oscuro" },
                { t: "Total pagado", v: `Bs. ${totalPagado.toFixed(2)}`, c: "bg-emerald-50 text-emerald-800" },
                { t: "Próximo vencimiento", v: cobro.vencimiento ? fechaCorta(cobro.vencimiento) : "—", c: "bg-amber-50 text-amber-800" },
                {
                  t: cobro.montoAdeudado > 0 ? "Debe" : "Cuotas pendientes",
                  v: cobro.montoAdeudado > 0 ? `Bs. ${cobro.montoAdeudado.toFixed(2)}` : String(cobro.cuotasPendientes),
                  c: cobro.montoAdeudado > 0 ? "bg-rose-100 text-rose-700" : "bg-gray-50 text-gray-700",
                },
              ].map((x) => (
                <div key={x.t} className={`rounded-2xl p-3 ${x.c}`}>
                  <p className="text-[11px] font-extrabold uppercase tracking-wide opacity-70">{x.t}</p>
                  <p className="text-xl font-extrabold leading-tight">{x.v}</p>
                </div>
              ))}
            </div>
            {(pagos ?? []).length > 0 && (
              <p className="mt-3 text-xs font-semibold text-gray-500">
                Último pago: <b className="text-azul-oscuro">Bs. {Number(pagos![0].monto).toFixed(2)}</b> el {fechaCorta(pagos![0].fecha_pago)}
                {pagos![0].mes_correspondiente ? ` (${pagos![0].mes_correspondiente})` : ""}.
              </p>
            )}
          </Seccion>
        </div>

        <div id="pago">
          <Seccion titulo="Cobrar mensualidad" descripcion="Elige cuántos meses paga: el monto se calcula solo y el acceso se actualiza al instante.">
            <RegistrarPago
              estudianteId={id}
              mensualidad={mensualidad}
              sugerido={sugerido}
              hoy={hoy}
              cobro={{
                fecha_inicio: estudiante.fecha_inicio,
                fecha_inscripcion: estudiante.fecha_inscripcion,
                fecha_final: estudiante.fecha_final,
                mensualidad,
                estado_pago: estudiante.estado_pago,
                abandono: estudiante.abandono,
                ajuste_pagos: estudiante.ajuste_pagos,
                totalPagado,
              }}
            />
          </Seccion>
        </div>
      </div>

      <Seccion titulo={`Historial de pagos (${(pagos ?? []).length})`} descripcion={`Total pagado: Bs. ${totalPagado.toFixed(2)}`}>
        {(pagos ?? []).length === 0 ? (
          <p className="text-sm text-gray-500">Todavía no hay pagos registrados.</p>
        ) : (
          <ul className="divide-y divide-gray-100 text-sm">
            {(pagos ?? []).map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="text-gray-600">
                  {fechaCorta(p.fecha_pago)}
                  {p.mes_correspondiente ? ` · ${p.mes_correspondiente}` : ""}
                  {p.observaciones ? ` · ${p.observaciones}` : ""}
                </span>
                <span className="font-extrabold text-emerald-600">Bs. {Number(p.monto).toFixed(2)}</span>
              </li>
            ))}
          </ul>
        )}
      </Seccion>

      <div>
        <h2 className="mb-3 text-xl font-extrabold text-azul-oscuro">✏️ Editar datos del estudiante</h2>
        <FormularioInscripcion
          esEdicion
          accion={actualizarEstudianteSecretaria.bind(null, id)}
          cursos={cursos ?? []}
          hoy={hoy}
          valores={estudiante}
          contactosIniciales={(telefonos ?? []).map((t) => ({ numero: t.numero, etiqueta: t.etiqueta ?? "Otro" }))}
          autorizadosIniciales={autorizados ?? []}
          cursosExtraIniciales={idsExtra}
          textoBoton="💾 Guardar cambios"
        />
      </div>
    </div>
  );
}
