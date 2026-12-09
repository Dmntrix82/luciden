import { RUTA_ASISTENCIA } from "@/lib/rutas";
import { docentesSuspendidos } from "@/lib/docentes-estado";
import { BotonRespaldo } from "@/components/panel/BotonRespaldo";
import type { Metadata } from "next";
import Link from "next/link";
import { crearClienteServidor } from "@/lib/supabase/server";
import { formatearFechaHora } from "@/lib/fecha";
import { fechaLarga, hoyBolivia } from "@/lib/bolivia";
import { obtenerCobranza, nombreCompleto } from "@/lib/panel-datos";
import { obtenerIndicadores } from "@/lib/indicadores";
import { DIAS_AVISO } from "@/lib/mora";
import {
  BotonesWhatsApp,
  InsigniaCobro,
  Seccion,
  TarjetaKpi,
} from "@/components/panel/Piezas";
import {
  IconoAlerta,
  IconoBirrete,
  IconoCalendario,
  IconoDinero,
  IconoFlecha,
  IconoGrafico,
  IconoReloj,
  IconoTeclado,
} from "@/components/ui/IconosEducativos";

export const metadata: Metadata = { title: "Panel — Dirección" };

export default async function PaginaDirectora() {
  const supabase = await crearClienteServidor();
  const [{ filas, resumen, hoy }, ind, { data: cambios }, { data: marcasHoy }, { data: docentes }, { count: pedidos }] = await Promise.all([
    obtenerCobranza(),
    obtenerIndicadores(),
    supabase
      .from("historial_cambios")
      .select("descripcion_legible, fecha_hora")
      .order("fecha_hora", { ascending: false })
      .limit(6),
    supabase.from("asistencia_docentes").select("docente_id, hora_llegada, hora_salida, docentes(nombres)").eq("fecha", hoyBolivia()),
    supabase.from("docentes").select("id, nombres"),
    supabase.from("solicitudes_material").select("id", { count: "exact", head: true }).eq("estado", "pendiente"),
  ]);

  const urgentes = filas.filter((f) => ["vencido", "vence_hoy"].includes(f.cobro.estado)).slice(0, 8);
  const marcadosIds = new Set((marcasHoy ?? []).map((m) => m.docente_id));
  const suspendidos = await docentesSuspendidos();
  const sinMarcar = (docentes ?? []).filter((d) => !marcadosIds.has(d.id) && !suspendidos.has(d.id));

  const bloques = [
    { etiqueta: "Sin acceso (vencidos)", valor: resumen.vencido, detalle: "No deben ingresar hasta pagar", tema: "rojo", icono: <IconoAlerta className="h-6 w-6" />, estado: "vencido" },
    { etiqueta: "Vencen hoy", valor: resumen.vence_hoy, detalle: "Avisar hoy mismo", tema: "naranja", icono: <IconoReloj className="h-6 w-6" />, estado: "vence_hoy" },
    { etiqueta: `Vencen en ${DIAS_AVISO} días o menos`, valor: resumen.por_vencer, detalle: "Enviar recordatorio", tema: "amarillo", icono: <IconoCalendario className="h-6 w-6" />, estado: "por_vencer" },
    { etiqueta: "Al día", valor: resumen.al_dia, detalle: "Pagos en regla", tema: "verde", icono: <IconoBirrete className="h-6 w-6" />, estado: "al_dia" },
  ] as const;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="text-sm font-semibold capitalize text-azul-brillante">{fechaLarga(hoy)}</p>
        <h1 className="text-2xl font-extrabold text-azul-oscuro sm:text-3xl">Centro de control</h1>
        <p className="text-gray-600">Lo más importante primero: quién debe pagar y quién no puede ingresar.</p>
      </div>

      <BotonRespaldo />

      {(pedidos ?? 0) > 0 && (
        <Link href="/secretaria/solicitudes" className="flex items-center justify-between gap-3 rounded-2xl bg-amber-100 px-5 py-4 font-extrabold text-amber-900 ring-2 ring-amber-300 transition-all hover:-translate-y-0.5 active:scale-[0.99]">
          <span>📨 {pedidos} pedido(s) de docentes sin atender</span>
          <span className="rounded-xl bg-white px-3 py-1.5 text-sm text-azul-oscuro">Ver y responder</span>
        </Link>
      )}

      {/* ===== COBRANZA ===== */}
      <section aria-label="Estado de cobranza" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {bloques.map((b, i) => (
          <TarjetaKpi
            key={b.estado}
            indice={i}
            tema={b.tema}
            etiqueta={b.etiqueta}
            valor={b.valor}
            detalle={b.detalle}
            icono={b.icono}
            href={`/admin-contenido/cobranza?estado=${b.estado}`}
          />
        ))}
      </section>

      <Seccion
        titulo="Atender hoy"
        descripcion="Estudiantes vencidos o que vencen hoy. Pulsa el botón verde para abrir WhatsApp con el mensaje ya escrito."
        acciones={
          <Link href="/admin-contenido/cobranza" className="inline-flex items-center gap-1.5 text-sm font-bold text-azul-brillante hover:underline">
            Ver toda la cobranza <IconoFlecha />
          </Link>
        }
      >
        {urgentes.length === 0 ? (
          <p className="rounded-2xl bg-emerald-50 p-5 text-center font-semibold text-emerald-700">
            ¡Todo en orden! No hay pagos vencidos ni que venzan hoy.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-gray-100">
            {urgentes.map((f, i) => (
              <li
                key={f.estudiante.id}
                className="entrada flex flex-wrap items-center justify-between gap-3 py-3"
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <div className="min-w-0">
                  <Link href={`/secretaria/estudiantes/${f.estudiante.id}`} className="font-bold text-azul-oscuro hover:underline">
                    {nombreCompleto(f.estudiante)}
                  </Link>
                  <p className="text-xs text-gray-500">
                    {f.cursos.length ? f.cursos.join(", ") : "Sin curso"} · Debe Bs. {f.cobro.montoAdeudado.toFixed(2)}
                  </p>
                  <div className="mt-1.5">
                    <InsigniaCobro estado={f.cobro.estado} dias={f.cobro.diasParaVencer} />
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
                    className="rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/30 transition-all hover:-translate-y-0.5 active:scale-95"
                  >
                    💵 Cobrar
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Seccion>

      {/* ===== KPIs ===== */}
      <section aria-label="Resumen del negocio" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <TarjetaKpi
          indice={0}
          tema="azul"
          etiqueta="Ingresos este mes"
          valor={`Bs. ${ind.ingresoMes.toFixed(0)}`}
          detalle={
            ind.variacionIngreso === null
              ? "Sin mes anterior para comparar"
              : `${ind.variacionIngreso >= 0 ? "▲" : "▼"} ${Math.abs(ind.variacionIngreso)}% vs. mes anterior`
          }
          icono={<IconoDinero className="h-6 w-6" />}
        />
        <TarjetaKpi
          indice={1}
          tema="violeta"
          etiqueta="Cobrado de lo esperado"
          valor={ind.tasaCobro === null ? "—" : `${ind.tasaCobro}%`}
          detalle={`Esperado: Bs. ${ind.ingresoEsperado.toFixed(0)}`}
          icono={<IconoGrafico className="h-6 w-6" />}
        />
        <TarjetaKpi
          indice={2}
          tema="verde"
          etiqueta="Estudiantes activos"
          valor={ind.activos}
          detalle={`${ind.abandonos} abandono(s)`}
          icono={<IconoBirrete className="h-6 w-6" />}
        />
        <TarjetaKpi
          indice={3}
          tema={ind.margen >= 0 ? "verde" : "rojo"}
          etiqueta="Margen del mes"
          valor={ind.totalSueldos > 0 ? `Bs. ${ind.margen.toFixed(0)}` : "—"}
          detalle={ind.totalSueldos > 0 ? "Ingresos − sueldos" : "Registra sueldos en Docentes"}
          icono={<IconoGrafico className="h-6 w-6" />}
        />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Seccion
          titulo="Docentes hoy"
          acciones={
            <Link href={`${RUTA_ASISTENCIA}?volver=direccion`} className="inline-flex items-center gap-1.5 rounded-xl bg-azul-brillante/10 px-3 py-1.5 text-sm font-bold text-azul-brillante hover:bg-azul-brillante/20">
              <IconoTeclado className="h-4 w-4" /> Pantalla de asistencia
            </Link>
          }
        >
          <ul className="flex flex-col gap-2 text-sm">
            {(marcasHoy ?? []).map((m) => (
              <li key={m.docente_id} className="flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2">
                <span className="font-semibold text-emerald-800">
                  {(m as unknown as { docentes: { nombres: string } | null }).docentes?.nombres}
                </span>
                <span className="text-emerald-700">
                  Entrada {m.hora_llegada.slice(0, 5)}
                  {m.hora_salida ? ` · Salida ${m.hora_salida.slice(0, 5)}` : ""}
                </span>
              </li>
            ))}
            {sinMarcar.map((d) => (
              <li key={d.id} className="flex items-center justify-between rounded-xl bg-gray-50 px-3 py-2 text-gray-500">
                <span>{d.nombres}</span>
                <span className="text-xs">Aún no marcó</span>
              </li>
            ))}
            {(docentes ?? []).length === 0 && <li className="text-gray-500">No hay docentes registrados.</li>}
          </ul>
        </Seccion>

        <Seccion titulo="Actividad reciente">
          {(cambios ?? []).length === 0 ? (
            <p className="text-sm text-gray-500">Todavía no hay actividad.</p>
          ) : (
            <ul className="flex flex-col gap-3 text-sm">
              {(cambios ?? []).map((c, i) => (
                <li key={i} className="border-l-4 border-azul-brillante/40 pl-3">
                  <p className="text-gray-800">{c.descripcion_legible}</p>
                  <p className="text-xs text-gray-400">{formatearFechaHora(c.fecha_hora)}</p>
                </li>
              ))}
            </ul>
          )}
        </Seccion>
      </div>
    </div>
  );
}
