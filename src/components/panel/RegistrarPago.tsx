"use client";

import { useState } from "react";
import { registrarPagoSecretaria } from "@/lib/actions/secretaria";
import { useFormularioEstable } from "@/components/ui/useFormularioEstable";
import { fechaCorta, sumarMeses } from "@/lib/bolivia";
import { calcularCobro } from "@/lib/mora";
import { Ayuda } from "@/components/ui/Ayuda";

const input =
  "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm shadow-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const mesAnio = (iso: string) => {
  const [a, m] = iso.split("-").map(Number);
  return `${MESES[m - 1]} ${a}`;
};

export interface DatosCobroEstudiante {
  fecha_inicio: string | null;
  fecha_inscripcion: string;
  fecha_final: string | null;
  mensualidad: number;
  estado_pago: string;
  abandono: boolean;
  ajuste_pagos?: number | null;
  /** Total que ya pagó antes de este pago. */
  totalPagado: number;
}

export function RegistrarPago({
  estudianteId,
  mensualidad,
  sugerido,
  hoy,
  cobro,
}: {
  estudianteId: string;
  mensualidad: number;
  /** Monto sugerido (lo adeudado, o una mensualidad). */
  sugerido: number;
  hoy: string;
  cobro: DatosCobroEstudiante;
}) {
  const { alEnviar, enProgreso, modal } = useFormularioEstable(registrarPagoSecretaria.bind(null, estudianteId));

  // Por defecto: lo que debe, o una mensualidad
  const mesesIniciales = mensualidad > 0 ? Math.max(1, Math.round((sugerido || mensualidad) / mensualidad)) : 1;
  const [meses, setMeses] = useState(mesesIniciales);
  const [monto, setMonto] = useState(String(sugerido || mensualidad || ""));

  const poner = (n: number) => {
    const cantidad = Math.min(Math.max(1, Math.round(n)), 36);
    setMeses(cantidad);
    if (mensualidad > 0) setMonto((mensualidad * cantidad).toFixed(2));
  };

  // Si se escribe un monto a mano, se muestra cuántas mensualidades completas cubre
  const montoNum = Number(monto);
  const valido = Number.isFinite(montoNum) && montoNum > 0;
  const cuotasCubiertas = valido && mensualidad > 0 ? Math.floor((montoNum + 0.005) / mensualidad) : 0;
  const esMultiplo = mensualidad > 0 && valido && Math.abs(montoNum - cuotasCubiertas * mensualidad) < 0.005;

  // Vista previa: cómo quedará el estudiante con este pago
  const antes = calcularCobro(cobro, cobro.totalPagado, hoy);
  const despues = valido ? calcularCobro(cobro, cobro.totalPagado + montoNum, hoy) : null;
  const cuotasNuevas =
    mensualidad > 0
      ? Math.floor((cobro.totalPagado + montoNum + 0.005) / mensualidad) - Math.floor((cobro.totalPagado + 0.005) / mensualidad)
      : 0;

  // Periodo que cubre (se guarda solo, ya no hay que escribirlo)
  let periodo = "";
  if (valido && antes.vencimiento && cuotasNuevas > 0) {
    const primero = antes.vencimiento;
    const ultimo = sumarMeses(primero, cuotasNuevas - 1);
    periodo = cuotasNuevas === 1 ? mesAnio(primero) : `${mesAnio(primero)} a ${mesAnio(ultimo)}`;
  }

  return (
    <form onSubmit={alEnviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="mes_correspondiente" value={periodo} />

      {/* Cuántos meses paga */}
      <div className="rounded-2xl bg-sky-50 p-3.5 ring-1 ring-sky-100">
        <Ayuda
          className="mb-2"
          titulo="Cuántos meses paga"
          texto="Elige por cuántas mensualidades paga: el monto se calcula solo (meses × precio mensual). También puedes escribir el monto a mano abajo."
        >
          <p className="text-sm font-extrabold text-azul-oscuro">¿Cuántos meses paga?</p>
        </Ayuda>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-sky-200">
            <button type="button" onClick={() => poner(meses - 1)} aria-label="Un mes menos" className="grid h-11 w-11 place-items-center text-xl font-extrabold text-azul-brillante transition-all hover:bg-sky-100 active:scale-90">
              −
            </button>
            <input
              type="number"
              min={1}
              max={36}
              inputMode="numeric"
              value={esMultiplo ? cuotasCubiertas : ""}
              placeholder="—"
              aria-label="Cantidad de meses"
              onChange={(e) => poner(Number(e.target.value) || 1)}
              className="h-11 w-14 border-x border-sky-100 bg-white text-center text-lg font-extrabold text-azul-oscuro focus:outline-none"
            />
            <button type="button" onClick={() => poner(meses + 1)} aria-label="Un mes más" className="grid h-11 w-11 place-items-center text-xl font-extrabold text-azul-brillante transition-all hover:bg-sky-100 active:scale-90">
              +
            </button>
          </div>
          {[1, 2, 3, 6, 12].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => poner(n)}
              className={`rounded-full px-3.5 py-2 text-sm font-extrabold transition-all active:scale-95 ${
                esMultiplo && cuotasCubiertas === n ? "bg-azul-brillante text-white shadow-md shadow-azul-brillante/30" : "bg-white text-azul-brillante ring-1 ring-sky-200 hover:bg-sky-100"
              }`}
            >
              {n} {n === 1 ? "mes" : "meses"}
            </button>
          ))}
        </div>
        {mensualidad > 0 && (
          <p className="mt-2 text-xs font-semibold text-gray-500">
            {esMultiplo
              ? `${cuotasCubiertas} × Bs. ${mensualidad.toFixed(2)} = Bs. ${montoNum.toFixed(2)}`
              : "Monto personalizado: no es un número exacto de mensualidades."}
            {sugerido > 0 && sugerido !== mensualidad && (
              <button
                type="button"
                onClick={() => {
                  setMonto(sugerido.toFixed(2));
                  setMeses(Math.max(1, Math.round(sugerido / mensualidad)));
                }}
                className="ml-2 rounded-full bg-rose-100 px-2.5 py-1 text-rose-700"
              >
                Poner lo que debe · Bs. {sugerido.toFixed(0)}
              </button>
            )}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-bold text-gray-700">
          Monto cobrado (Bs.)
          <input
            name="monto"
            type="number"
            min="0.01"
            step="0.01"
            required
            value={monto}
            onChange={(e) => {
              setMonto(e.target.value);
              const n = Number(e.target.value);
              if (mensualidad > 0 && n > 0) setMeses(Math.max(1, Math.floor((n + 0.005) / mensualidad)));
            }}
            className={`${input} !text-lg !font-extrabold`}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold text-gray-700">
          Fecha en que pagó
          <input name="fecha_pago" type="date" defaultValue={hoy} max={hoy} required className={input} />
        </label>
      </div>

      {/* Hasta cuándo queda pagado */}
      {despues && (
        <div
          className={`entrada rounded-2xl px-4 py-3 text-sm font-semibold ring-1 ${
            despues.estado === "vencido" ? "bg-rose-50 text-rose-800 ring-rose-200" : "bg-emerald-50 text-emerald-800 ring-emerald-200"
          }`}
          aria-live="polite"
        >
          {despues.estado === "vencido" ? (
            <>
              ⚠ Con este pago <b>seguiría debiendo Bs. {despues.montoAdeudado.toFixed(2)}</b> y continuaría <b>sin acceso</b> (desde el {despues.vencimiento ? fechaCorta(despues.vencimiento) : "—"}).
            </>
          ) : despues.vencimiento ? (
            <>
              ✅ Cubre <b>{cuotasNuevas > 0 ? periodo : "este monto"}</b>
              {cuotasNuevas > 0 && ` (${cuotasNuevas} ${cuotasNuevas === 1 ? "mensualidad" : "mensualidades"})`}. Queda <b>al día hasta el {fechaCorta(despues.vencimiento)}</b>, que es cuando vence su próxima mensualidad. Su asistencia se desbloquea en las listas.
            </>
          ) : (
            <>✅ Con este pago completa todo el curso. Queda al día.</>
          )}
        </div>
      )}

      <input name="observaciones" placeholder="Nota (opcional): efectivo, QR, transferencia…" className={input} />
      <button
        disabled={enProgreso}
        className="w-full rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-6 py-3.5 text-base font-extrabold text-white shadow-lg shadow-emerald-500/30 transition-all hover:-translate-y-0.5 active:scale-[0.98] disabled:bg-none disabled:bg-gray-300 disabled:shadow-none"
      >
        {enProgreso ? "Guardando…" : `💵 Registrar pago${valido ? ` · Bs. ${montoNum.toFixed(2)}` : ""}`}
      </button>
      {modal}
    </form>
  );
}
