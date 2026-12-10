import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { fechaCorta, hoyBolivia } from "@/lib/bolivia";
import { combinarCobros, cuentasDelEstudiante, type InscripcionFila, type PagoFila } from "@/lib/cobro-cursos";
import { apellidosNombres } from "@/lib/panel-datos";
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

  const [{ data: cursos }, , { data: telefonos }, { data: autorizados }, { data: pagos }, { data: inscripciones }] =
    await Promise.all([
      supabase.from("cursos").select("id, nombre, precio_mensual").order("nombre"),
      supabase.from("estudiante_cursos").select("curso_id").eq("estudiante_id", id),
      supabase.from("estudiante_telefonos").select("*").eq("estudiante_id", id),
      supabase.from("estudiante_autorizados").select("*").eq("estudiante_id", id),
      supabase.from("pagos").select("*").eq("estudiante_id", id).order("fecha_pago", { ascending: false }),
      supabase.from("inscripciones").select("*").eq("estudiante_id", id).order("created_at"),
    ]);

  const totalPagado = (pagos ?? []).reduce((s, p) => s + Number(p.monto), 0);
  const insc = (inscripciones ?? []) as unknown as InscripcionFila[];
  const cuentas = cuentasDelEstudiante(estudiante, insc, (pagos ?? []) as unknown as PagoFila[], hoy);
  const cobro = combinarCobros(estudiante, cuentas, insc.length > 0);
  const nombreCurso = (cid: string) => (cursos ?? []).find((c) => c.id === cid)?.nombre ?? "Curso";
  const nombresCursos = cuentas.filter((c) => c.activa).map((c) => nombreCurso(c.inscripcion.curso_id));
  const anteriores = insc.filter((i) => i.estado !== "activa" && !cuentas.some((c) => c.inscripcion.id === i.id));
  const cursoDePago = new Map(insc.map((i) => [i.id, nombreCurso(i.curso_id)]));
  const principal = nombresCursos.join(" y ") || null;
  const mensualidad = cuentas.filter((c) => c.activa).reduce((s, c) => s + Number(c.inscripcion.mensualidad), 0);
  const contactos = (telefonos ?? []).map((t) => ({ numero: t.numero, etiqueta: t.etiqueta }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/secretaria/estudiantes" className="text-sm font-bold text-azul-brillante hover:underline">
          ← Volver a estudiantes
        </Link>
        <div className="flex flex-wrap items-center gap-2">
        <Link href={`/secretaria/estudiantes/${id}/calificaciones`} className="rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/30 transition-all hover:-translate-y-0.5 active:scale-95">
          📊 Calificaciones
        </Link>
        <Ayuda className="!cursor-pointer" titulo="Datos del estudiante" texto="Para ver o corregir su nombre, carnet, teléfonos y quién puede recogerlo. Aquí no se cobra.">
          <Link href={`/secretaria/estudiantes/${id}/editar`} className="rounded-xl bg-white px-5 py-3 text-sm font-extrabold text-azul-oscuro shadow ring-1 ring-sky-200 transition-all hover:-translate-y-0.5 active:scale-95">
            ✏️ Ver o editar sus datos
          </Link>
        </Ayuda>
        <Ayuda className="!cursor-pointer" titulo="Inscribir a un curso" texto="Agrega un curso a este estudiante sin volver a escribir sus datos. Cada curso lleva su propia cuenta de pagos.">
          <Link href={`/secretaria/estudiantes/${id}/inscribir`} className="rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg transition-all hover:-translate-y-0.5 active:scale-95">
            📚 {estudiante.curso_id ? "Inscribir en otro curso" : "Inscribir a un curso"}
          </Link>
        </Ayuda>
        </div>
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
              Paga en total: <b className="text-azul-oscuro">Bs. {mensualidad.toFixed(2)}</b> al mes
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
                { t: "Paga al mes (todos sus cursos)", v: `Bs. ${mensualidad.toFixed(2)}`, c: "bg-sky-50 text-azul-oscuro" },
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
          <Seccion titulo="Cobrar por curso" descripcion="Cada curso tiene su propia cuenta. Marca el curso que viene a pagar: lo que ya pagó de otro curso no se mezcla.">
            <RegistrarPago
              // Al registrar un pago, el formulario empieza de nuevo con lo que aún falta cobrar
              key={cuentas.map((c) => `${c.inscripcion.id}:${c.pagado}`).join("|")}
              estudianteId={id}
              hoy={hoy}
              cuentas={cuentas.map((c) => ({
                id: c.inscripcion.id,
                curso: nombreCurso(c.inscripcion.curso_id),
                mensualidad: Number(c.inscripcion.mensualidad),
                fecha_inicio: c.inscripcion.fecha_inicio,
                fecha_final: c.inscripcion.fecha_final,
                pagado: c.pagado,
                activa: c.activa,
              }))}
            />
            {anteriores.length > 0 && (
              <div className="mt-4 border-t border-gray-100 pt-3">
                <p className="mb-1 text-xs font-bold uppercase text-gray-400">Cursos que ya no lleva</p>
                <ul className="flex flex-col gap-1 text-sm text-gray-600">
                  {anteriores.map((i) => (
                    <li key={i.id}>
                      {nombreCurso(i.curso_id)} · {i.estado === "terminada" ? "terminó" : "dejó de venir"} {i.fecha_baja ? fechaCorta(i.fecha_baja) : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}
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
                  {p.inscripcion_id && cursoDePago.get(p.inscripcion_id) ? ` · ${cursoDePago.get(p.inscripcion_id)}` : ""}
                  {p.mes_correspondiente ? ` · ${p.mes_correspondiente}` : ""}
                  {p.observaciones ? ` · ${p.observaciones}` : ""}
                </span>
                <span className="font-extrabold text-emerald-600">Bs. {Number(p.monto).toFixed(2)}</span>
              </li>
            ))}
          </ul>
        )}
      </Seccion>
    </div>
  );
}
