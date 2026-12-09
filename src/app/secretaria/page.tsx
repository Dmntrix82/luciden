import { RUTA_ASISTENCIA } from "@/lib/rutas";
import { BotonRespaldo } from "@/components/panel/BotonRespaldo";
import type { Metadata } from "next";
import { Ayuda } from "@/components/ui/Ayuda";
import { docentesSuspendidos } from "@/lib/docentes-estado";
import Link from "next/link";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerCobranza, apellidosNombres, type FilaCobranza } from "@/lib/panel-datos";
import { fechaCorta, fechaLarga, hoyBolivia, minutosAhoraBolivia } from "@/lib/bolivia";
import { BotonesWhatsApp, InsigniaCobro, Seccion, TarjetaKpi } from "@/components/panel/Piezas";
import { BotonAsistenciaManual } from "@/components/panel/BotonAsistenciaManual";
import {
  IconoAlerta,
  IconoBirrete,
  IconoBolsa,
  IconoCalendario,
  IconoLibro,
  IconoReloj,
  IconoTeclado,
  IconoUsuarios,
} from "@/components/ui/IconosEducativos";

export const metadata: Metadata = { title: "Inicio — Secretaría" };

function FilaUrgente({ f }: { f: FilaCobranza }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <Link href={`/secretaria/estudiantes/${f.estudiante.id}`} className="font-bold text-azul-oscuro hover:underline">
          {apellidosNombres(f.estudiante)}
        </Link>
        <p className="text-xs text-gray-500">{f.cursos.join(" · ") || "Sin curso"}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-600">
          <InsigniaCobro estado={f.cobro.estado} dias={f.cobro.diasParaVencer} />
          {f.cobro.vencimiento && <span>Vence: {fechaCorta(f.cobro.vencimiento)}</span>}
          {f.cobro.montoAdeudado > 0 && (
            <span className="font-bold text-red-600">Debe Bs. {f.cobro.montoAdeudado.toFixed(2)}</span>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <BotonesWhatsApp
          contactos={f.contactos}
          estudiante={f.estudiante.nombres}
          curso={f.cursoNombre}
          mensualidad={Number(f.estudiante.mensualidad)}
          cobro={f.cobro}
        />
        <Link
          href={`/secretaria/estudiantes/${f.estudiante.id}#pago`}
          className="rounded-full bg-azul-brillante px-3 py-1 text-xs font-bold text-white shadow-md transition-all hover:-translate-y-0.5 active:scale-95"
        >
          Cobrar
        </Link>
      </div>
    </li>
  );
}

export default async function PaginaInicioSecretaria() {
  const supabase = await crearClienteServidor();
  const hoy = hoyBolivia();
  const minutosAhora = minutosAhoraBolivia();

  const [{ filas, resumen }, { data: docentes }, { data: marcas }, { data: solicitudes }, { count: totalCursos }] =
    await Promise.all([
      obtenerCobranza(),
      supabase.from("docentes").select("id, nombres").order("nombres"),
      supabase.from("asistencia_docentes").select("docente_id, hora_llegada, hora_salida").eq("fecha", hoy),
      supabase
        .from("solicitudes_material")
        .select("id, descripcion, created_at, docentes(nombres), cursos(nombre)")
        .eq("estado", "pendiente")
        .order("created_at", { ascending: true })
        .limit(5),
      supabase.from("cursos").select("id", { count: "exact", head: true }).eq("activo", true),
    ]);

  const sinAcceso = filas.filter((f) => f.cobro.estado === "vencido");
  const hoyVencen = filas.filter((f) => f.cobro.estado === "vence_hoy");
  const porVencer = filas.filter((f) => f.cobro.estado === "por_vencer");
  const inscritos = filas.length - resumen.inactivo;

  const marcaPor = new Map((marcas ?? []).map((m) => [m.docente_id, m]));
  const suspendidos = await docentesSuspendidos();
  const vigentes = (docentes ?? []).filter((d) => !suspendidos.has(d.id));
  const sinMarcar = vigentes.filter((d) => !marcaPor.has(d.id));
  const presentes = vigentes.length - sinMarcar.length;

  const pendientes = (solicitudes ?? []) as unknown as {
    id: string;
    descripcion: string;
    created_at: string;
    docentes: { nombres: string } | null;
    cursos: { nombre: string } | null;
  }[];

  const acciones = [
    { href: "/secretaria/estudiantes/nuevo", titulo: "Registrar estudiante nuevo", ayuda: "Solo la primera vez que viene una persona: escribes sus datos y luego eliges su curso.", icono: <IconoBirrete className="h-7 w-7" />, color: "from-sky-400 to-azul-brillante" },
    { href: "/secretaria/estudiantes/inscribir", titulo: "Inscribir a un curso", ayuda: "Para alguien que ya está registrado: lo buscas y tocas el curso. No se escriben sus datos otra vez.", icono: <IconoCalendario className="h-7 w-7" />, color: "from-emerald-400 to-emerald-600" },
    { href: "/secretaria/estudiantes", titulo: "Buscar / cobrar", ayuda: "Encontrar a un estudiante, ver sus datos y cobrarle su mensualidad.", icono: <IconoUsuarios className="h-7 w-7" />, color: "from-emerald-300 to-teal-500" },
    { href: "/secretaria/docentes/nuevo", titulo: "Registrar docente", ayuda: "Dar de alta a un profesor nuevo y crearle su usuario.", icono: <IconoLibro className="h-7 w-7" />, color: "from-violet-400 to-indigo-600" },
    { href: "/secretaria/cursos/nuevo", titulo: "Crear curso", ayuda: "Abrir un curso nuevo con su precio, horario y cupos.", icono: <IconoCalendario className="h-7 w-7" />, color: "from-amber-300 to-orange-500" },
    { href: `${RUTA_ASISTENCIA}?volver=secretaria`, titulo: "Asistencia (tablet)", ayuda: "La pantalla donde los docentes teclean su código para marcar entrada y salida.", icono: <IconoTeclado className="h-7 w-7" />, color: "from-rose-400 to-red-500" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-extrabold text-azul-oscuro sm:text-3xl">Buen día 👋</h1>
        <p className="mt-1 capitalize text-gray-600">{fechaLarga(hoy)}</p>
      </div>

      <BotonRespaldo />

      {/* Accesos rápidos */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {acciones.map((a, i) => (
          <Ayuda key={a.href} bloque className="h-full !cursor-pointer" titulo={a.titulo} texto={a.ayuda}>
          <Link
            href={a.href}
            className={`entrada tarjeta-elevada flex h-full flex-col items-center gap-2 rounded-2xl bg-gradient-to-br p-4 text-center text-sm font-extrabold text-white shadow-lg ${a.color}`}
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/20 ring-1 ring-white/30">{a.icono}</span>
            {a.titulo}
          </Link>
          </Ayuda>
        ))}
      </div>

      {/* Lo más importante */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <TarjetaKpi indice={0} tema="rojo" etiqueta="Sin acceso" ayuda="Estudiantes con la mensualidad VENCIDA. No deben ingresar a clase hasta que paguen. Toca para ver la lista." valor={resumen.vencido} detalle="Vencidos: no deben ingresar" icono={<IconoAlerta className="h-6 w-6" />} href="/secretaria/estudiantes?estado=vencido" />
        <TarjetaKpi indice={1} tema="naranja" etiqueta="Vencen hoy" ayuda="Estudiantes cuya mensualidad vence hoy. Cóbrala o avísales por WhatsApp antes de que termine el día." valor={resumen.vence_hoy} detalle="Cobrar hoy" icono={<IconoReloj className="h-6 w-6" />} href="/secretaria/estudiantes?estado=vence_hoy" />
        <TarjetaKpi indice={2} tema="amarillo" etiqueta="Por vencer" ayuda="Estudiantes cuya mensualidad vence en los próximos 3 días. Es el momento de recordárselo." valor={resumen.por_vencer} detalle="En los próximos 3 días" icono={<IconoCalendario className="h-6 w-6" />} href="/secretaria/estudiantes?estado=por_vencer" />
        <TarjetaKpi indice={3} tema="verde" etiqueta="Inscritos activos" ayuda="Estudiantes que siguen cursando (sin contar a quienes abandonaron). Debajo: cuántos están al día y cuántos cursos hay activos." valor={inscritos} detalle={`${resumen.al_dia} al día · ${totalCursos ?? 0} cursos`} icono={<IconoBirrete className="h-6 w-6" />} href="/secretaria/estudiantes" />
        <TarjetaKpi indice={4} tema="azul" etiqueta="Docentes hoy" ayuda="Docentes que ya marcaron su asistencia hoy, sobre el total de docentes registrados." valor={`${presentes}/${vigentes.length}`} detalle="Marcaron asistencia" icono={<IconoLibro className="h-6 w-6" />} href="/secretaria/docentes" />
        <TarjetaKpi indice={5} tema="violeta" etiqueta="Solicitudes" ayuda="Materiales que pidieron los docentes (marcadores, hojas, etc.) y que aún no se entregan." valor={pendientes.length} detalle="Pendientes de docentes" icono={<IconoBolsa className="h-6 w-6" />} href="/secretaria/solicitudes" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="flex flex-col gap-6">
          <Seccion
            titulo={`🚫 Sin acceso (${sinAcceso.length})`}
            descripcion="Su mensualidad venció y no pagaron: no deben ingresar a clase hasta regularizar."
            acciones={
              sinAcceso.length > 8 && (
                <Link href="/secretaria/estudiantes?estado=vencido" className="text-sm font-bold text-azul-brillante hover:underline">
                  Ver los {sinAcceso.length}
                </Link>
              )
            }
          >
            {sinAcceso.length === 0 ? (
              <p className="py-4 text-center text-gray-500">Nadie con deuda vencida. ¡Todo al día! 🎉</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {sinAcceso.slice(0, 8).map((f) => (
                  <FilaUrgente key={f.estudiante.id} f={f} />
                ))}
              </ul>
            )}
          </Seccion>

          <Seccion
            titulo={`⏰ Vencen hoy o en 3 días (${hoyVencen.length + porVencer.length})`}
            descripcion="Avísales por WhatsApp antes de que pierdan el acceso."
          >
            {hoyVencen.length + porVencer.length === 0 ? (
              <p className="py-4 text-center text-gray-500">Ningún vencimiento próximo.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {[...hoyVencen, ...porVencer].slice(0, 8).map((f) => (
                  <FilaUrgente key={f.estudiante.id} f={f} />
                ))}
              </ul>
            )}
          </Seccion>
        </div>

        <div className="flex flex-col gap-6">
          <Seccion titulo={`Docentes sin marcar hoy (${sinMarcar.length})`} descripcion="Si un docente olvidó marcar con su código, márcalo tú.">
            {sinMarcar.length === 0 ? (
              <p className="py-3 text-center text-gray-500">Todos marcaron asistencia ✅</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {sinMarcar.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2 py-2.5">
                    <span className="text-sm font-semibold text-azul-oscuro">{d.nombres}</span>
                    <BotonAsistenciaManual docenteId={d.id} nombre={d.nombres} hoy={hoy} minutosAhora={minutosAhora} />
                  </li>
                ))}
              </ul>
            )}
          </Seccion>

          <Seccion
            titulo={`Solicitudes de docentes (${pendientes.length})`}
            acciones={
              <Link href="/secretaria/solicitudes" className="text-sm font-bold text-azul-brillante hover:underline">
                Ver todas
              </Link>
            }
          >
            {pendientes.length === 0 ? (
              <p className="py-3 text-center text-gray-500">No hay solicitudes pendientes.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {pendientes.map((s) => (
                  <li key={s.id} className="py-2.5 text-sm">
                    <p className="font-semibold text-azul-oscuro">{s.docentes?.nombres ?? "Docente"}</p>
                    <p className="line-clamp-2 text-gray-600">{s.descripcion}</p>
                  </li>
                ))}
              </ul>
            )}
          </Seccion>
        </div>
      </div>
    </div>
  );
}
