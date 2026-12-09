"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { registrarPagos } from "@/lib/actions/secretaria";
import { useFormularioEstable } from "@/components/ui/useFormularioEstable";
import { Ayuda } from "@/components/ui/Ayuda";
import { RetirarCurso } from "@/components/panel/RetirarCurso";
import { fechaCorta, sumarMeses } from "@/lib/bolivia";
import { diaAnterior } from "@/lib/cobro-cursos";
import { calcularCobro, ETIQUETA_COBRO, ESTILO_COBRO } from "@/lib/mora";

const input =
  "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm shadow-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30";

export interface CuentaParaCobrar {
  /** Identificador de la inscripción (o provisional si el estudiante es anterior a las cuentas por curso). */
  id: string;
  curso: string;
  mensualidad: number;
  fecha_inicio: string;
  fecha_final: string | null;
  /** Lo ya pagado a este curso. */
  pagado: number;
  /** false = ya no cursa pero todavía debe. */
  activa: boolean;
}

interface Estado {
  marcado: boolean;
  meses: number;
  monto: string;
}

const datosCobro = (c: CuentaParaCobrar) => ({ fecha_inicio: c.fecha_inicio, fecha_inscripcion: c.fecha_inicio, fecha_final: c.fecha_final, mensualidad: c.mensualidad, estado_pago: "activo", abandono: false });

/**
 * Cobro por curso: cada curso del estudiante es una tarjeta con su propia deuda y su propio pago.
 * Lo que ya pagó de un curso nunca se mezcla con el otro.
 */
export function RegistrarPago({ estudianteId, hoy, cuentas }: { estudianteId: string; hoy: string; cuentas: CuentaParaCobrar[] }) {
  const { alEnviar, enProgreso, modal } = useFormularioEstable(registrarPagos.bind(null, estudianteId));

  const inicial = (c: CuentaParaCobrar): Estado => {
    const cobro = calcularCobro(datosCobro(c), c.pagado, hoy);
    const urgente = ["vencido", "vence_hoy"].includes(cobro.estado);
    const meses = urgente ? Math.max(1, cobro.cuotasPendientes + (cobro.estado === "vence_hoy" ? 1 : 0)) : 1;
    return { marcado: urgente, meses, monto: (meses * c.mensualidad).toFixed(2) };
  };
  const [estado, setEstado] = useState<Record<string, Estado>>(() => Object.fromEntries(cuentas.map((c) => [c.id, inicial(c)])));
  const poner = (id: string, cambios: Partial<Estado>) => setEstado((e) => ({ ...e, [id]: { ...e[id], ...cambios } }));

  const tarjetas = cuentas.map((c) => {
    const e = estado[c.id];
    const cobro = calcularCobro(datosCobro(c), c.pagado, hoy);
    const monto = Number(e.monto);
    const valido = e.marcado && Number.isFinite(monto) && monto > 0;
    const despues = valido ? calcularCobro(datosCobro(c), c.pagado + monto, hoy) : null;
    const cuotasNuevas = valido && c.mensualidad > 0 ? Math.floor((c.pagado + monto + 0.005) / c.mensualidad) - Math.floor((c.pagado + 0.005) / c.mensualidad) : 0;
    // Periodo que cubre, con fechas exactas: desde el día en que vencía hasta el día antes del siguiente vencimiento
    let periodo = "";
    if (valido && cobro.vencimiento && cuotasNuevas > 0) {
      periodo = `${fechaCorta(cobro.vencimiento)} al ${fechaCorta(diaAnterior(sumarMeses(cobro.vencimiento, cuotasNuevas)))}`;
    }
    return { c, e, cobro, valido, despues, cuotasNuevas, periodo, monto };
  });
  const pagos = tarjetas.filter((t) => t.valido).map((t) => ({ id: t.c.id, monto: t.monto, periodo: t.periodo ? `${t.c.curso}: ${t.periodo}` : "" }));
  const total = pagos.reduce((s, p) => s + p.monto, 0);

  // Los botones de «Ya no viene» abren su propia ventana: su envío no debe cobrar
  const enviar = (ev: FormEvent<HTMLFormElement>) => {
    if (ev.target !== ev.currentTarget) return;
    alEnviar(ev);
  };

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="pagos" value={JSON.stringify(pagos)} />

      {cuentas.length === 0 && (
        <div className="rounded-2xl bg-sky-50 p-5 text-center ring-1 ring-sky-100">
          <p className="font-extrabold text-azul-oscuro">Todavía no está inscrito en ningún curso, así que no hay nada que cobrar.</p>
        </div>
      )}

      {tarjetas.map(({ c, e, cobro, valido, despues, cuotasNuevas, periodo }) => (
        <section key={c.id} className={`rounded-2xl p-4 ring-2 transition-colors ${e.marcado ? "bg-white ring-azul-brillante" : "bg-slate-50 ring-slate-200"}`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" checked={e.marcado} onChange={(ev) => poner(c.id, { marcado: ev.target.checked })} className="mt-1 h-6 w-6 accent-azul-brillante" aria-label={`Cobrar ${c.curso}`} />
              <span>
                <span className="block text-base font-extrabold leading-tight text-azul-oscuro">📚 {c.curso}</span>
                <span className="block text-xs font-semibold text-gray-500">
                  Bs. {c.mensualidad.toFixed(2)} al mes · desde el {fechaCorta(c.fecha_inicio)}
                  {!c.activa && " · ya no viene"}
                </span>
              </span>
            </label>
            <span className={`rounded-full px-3 py-1 text-xs font-extrabold ring-1 ring-inset ${ESTILO_COBRO[cobro.estado]}`}>
              {cobro.montoAdeudado > 0 ? `Debe Bs. ${cobro.montoAdeudado.toFixed(0)}` : cobro.vencimiento ? `${ETIQUETA_COBRO[cobro.estado]} · vence ${fechaCorta(cobro.vencimiento)}` : ETIQUETA_COBRO[cobro.estado]}
            </span>
          </div>

          {e.marcado && (
            <div className="entrada mt-3 flex flex-col gap-3 rounded-xl bg-sky-50 p-3 ring-1 ring-sky-100">
              <div className="flex flex-wrap items-center gap-2">
                <Ayuda titulo="Cuántos meses paga" texto="Elige por cuántas mensualidades de este curso paga. El monto se calcula solo; también puedes escribirlo a mano.">
                  <span className="text-sm font-extrabold text-azul-oscuro">Meses:</span>
                </Ayuda>
                <div className="inline-flex items-center overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-sky-200">
                  <button type="button" aria-label="Un mes menos" onClick={() => { const m = Math.max(1, e.meses - 1); poner(c.id, { meses: m, monto: (m * c.mensualidad).toFixed(2) }); }} className="grid h-10 w-10 place-items-center text-xl font-extrabold text-azul-brillante hover:bg-sky-100 active:scale-90">
                    −
                  </button>
                  <span className="w-10 text-center text-lg font-extrabold text-azul-oscuro">{e.meses}</span>
                  <button type="button" aria-label="Un mes más" onClick={() => { const m = Math.min(36, e.meses + 1); poner(c.id, { meses: m, monto: (m * c.mensualidad).toFixed(2) }); }} className="grid h-10 w-10 place-items-center text-xl font-extrabold text-azul-brillante hover:bg-sky-100 active:scale-90">
                    +
                  </button>
                </div>
                <label className="ml-auto flex items-center gap-2 text-sm font-bold text-gray-700">
                  Bs.
                  <input type="number" min="0.01" step="0.01" value={e.monto} onChange={(ev) => poner(c.id, { monto: ev.target.value })} aria-label={`Monto de ${c.curso}`} className={`${input} !w-32 !text-lg !font-extrabold`} />
                </label>
              </div>
              {despues && (
                <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${despues.estado === "vencido" ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-800"}`} aria-live="polite">
                  {despues.estado === "vencido"
                    ? `⚠ Con este monto seguiría debiendo Bs. ${despues.montoAdeudado.toFixed(2)} de este curso.`
                    : despues.vencimiento
                      ? `✅ ${cuotasNuevas > 0 ? `Cubre del ${periodo}. ` : ""}Su próximo pago será el ${fechaCorta(despues.vencimiento)}.`
                      : "✅ Con esto completa todo el curso."}
                </p>
              )}
            </div>
          )}
          {!valido && e.marcado && <p className="mt-2 text-xs font-bold text-rose-600">Escribe un monto mayor a 0.</p>}

          {c.activa && (
            <div className="mt-3 flex justify-end">
              <RetirarCurso inscripcionId={c.id} cursoNombre={c.curso} deuda={cobro.montoAdeudado} />
            </div>
          )}
        </section>
      ))}

      {cuentas.length > 0 && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-bold text-gray-700">
              Fecha en que pagó
              <input name="fecha_pago" type="date" defaultValue={hoy} max={hoy} required className={input} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-bold text-gray-700">
              Nota (opcional)
              <input name="observaciones" placeholder="Efectivo, QR, transferencia…" className={input} />
            </label>
          </div>
          <button disabled={enProgreso || pagos.length === 0} className="w-full rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-6 py-3.5 text-base font-extrabold text-white shadow-lg shadow-emerald-500/30 transition-all hover:-translate-y-0.5 active:scale-[0.98] disabled:bg-none disabled:bg-gray-300 disabled:shadow-none">
            {enProgreso ? "Guardando…" : pagos.length === 0 ? "Marca el curso que va a pagar" : `💵 Registrar pago · Bs. ${total.toFixed(2)}`}
          </button>
        </>
      )}

      <p className="text-center text-xs text-gray-500">
        ¿Quiere tomar otro curso?{" "}
        <Link href={`/secretaria/estudiantes/${estudianteId}/inscribir`} className="font-extrabold text-azul-brillante hover:underline">
          Inscribirlo en otro curso →
        </Link>
      </p>
      {modal}
    </form>
  );
}
