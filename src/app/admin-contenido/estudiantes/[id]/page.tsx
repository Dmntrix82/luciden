import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerCobranza, nombreCompleto } from "@/lib/panel-datos";
import { fechaCorta } from "@/lib/bolivia";
import { mensajeCobro } from "@/lib/whatsapp";
import { BotonesWhatsApp, InsigniaCobro, Seccion, TarjetaKpi } from "@/components/panel/Piezas";
import { IconoDinero, IconoCalendario, IconoAlerta } from "@/components/ui/IconosEducativos";

export const metadata: Metadata = { title: "Estudiante — Dirección" };

export default async function PaginaDetalleEstudiante({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const [{ filas }, { data: pagos }] = await Promise.all([
    obtenerCobranza(),
    supabase.from("pagos").select("*").eq("estudiante_id", id).order("fecha_pago", { ascending: false }),
  ]);

  const fila = filas.find((f) => f.estudiante.id === id);
  if (!fila) notFound();
  const { estudiante: e, cobro } = fila;
  const nombre = nombreCompleto(e);

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin-contenido/estudiantes" className="text-sm font-semibold text-azul-brillante hover:underline">
        ← Volver a estudiantes
      </Link>

      <div className="hero-fondo relative overflow-hidden rounded-3xl p-6 text-white shadow-xl shadow-azul-medio/25">
        <div className="hero-puntos pointer-events-none absolute inset-0" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold sm:text-3xl">{nombre}</h1>
            <p className="mt-1 text-white/80">
              {fila.cursoNombre ?? "Sin curso"} · Código {e.codigo_estudiante} · CI {e.cedula_identidad}
            </p>
          </div>
          <InsigniaCobro estado={cobro.estado} dias={cobro.diasParaVencer} />
        </div>
      </div>

      {cobro.accesoBloqueado && (
        <div className="flex items-center gap-3 rounded-2xl border-2 border-red-200 bg-red-50 p-4 text-red-800">
          <IconoAlerta className="h-7 w-7 shrink-0" />
          <p className="font-semibold">
            Este estudiante tiene la mensualidad vencida: <span className="underline">no debe ingresar</span> hasta que
            regularice su pago.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <TarjetaKpi indice={0} tema="azul" etiqueta="Mensualidad" valor={`Bs. ${Number(e.mensualidad).toFixed(2)}`} icono={<IconoDinero className="h-6 w-6" />} />
        <TarjetaKpi
          indice={1}
          tema={cobro.estado === "vencido" ? "rojo" : "violeta"}
          etiqueta="Próximo vencimiento"
          valor={cobro.vencimiento ? fechaCorta(cobro.vencimiento) : "—"}
          icono={<IconoCalendario className="h-6 w-6" />}
        />
        <TarjetaKpi
          indice={2}
          tema={cobro.montoAdeudado > 0 ? "rojo" : "verde"}
          etiqueta="Deuda actual"
          valor={`Bs. ${cobro.montoAdeudado.toFixed(2)}`}
          detalle={`${cobro.cuotasPendientes} mensualidad(es) vencida(s)`}
          icono={<IconoAlerta className="h-6 w-6" />}
        />
      </div>

      <Seccion
        titulo="Contactos y WhatsApp"
        descripcion="Elige a quién escribir: se abre WhatsApp con el mensaje listo para enviar."
      >
        <BotonesWhatsApp
          grande
          contactos={fila.contactos}
          estudiante={e.nombres}
          curso={fila.cursoNombre}
          mensualidad={Number(e.mensualidad)}
          cobro={cobro}
        />
        <div className="mt-4 rounded-2xl bg-emerald-50 p-4">
          <p className="mb-1 text-xs font-bold uppercase tracking-wide text-emerald-700">Mensaje que se enviará</p>
          <p className="whitespace-pre-line text-sm text-gray-700">
            {mensajeCobro({ estudiante: e.nombres, curso: fila.cursoNombre, mensualidad: Number(e.mensualidad), cobro }).replace(/\*/g, "")}
          </p>
        </div>
      </Seccion>

      <Seccion titulo="Pagos registrados" descripcion={`Total pagado: Bs. ${fila.totalPagado.toFixed(2)}`}>
        {(pagos ?? []).length === 0 ? (
          <p className="text-sm text-gray-500">Todavía no hay pagos registrados.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-gray-100 text-sm">
            {(pagos ?? []).map((p) => (
              <li key={p.id} className="flex justify-between py-2">
                <span className="text-gray-600">
                  {fechaCorta(p.fecha_pago)} {p.mes_correspondiente ? `· ${p.mes_correspondiente}` : ""}
                </span>
                <span className="font-bold text-emerald-600">Bs. {Number(p.monto).toFixed(2)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-gray-400">Los pagos los registra la secretaría o el administrador de base de datos.</p>
      </Seccion>
    </div>
  );
}
