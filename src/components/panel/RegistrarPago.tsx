"use client";

import { useActionState } from "react";
import { registrarPagoSecretaria } from "@/lib/actions/secretaria";
import { Mensaje } from "@/components/ui/Mensaje";
import type { EstadoFormulario } from "@/lib/actions/auth";

const inicial: EstadoFormulario = {};
const input =
  "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm shadow-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30";

export function RegistrarPago({
  estudianteId,
  mensualidad,
  sugerido,
  hoy,
}: {
  estudianteId: string;
  mensualidad: number;
  /** Monto sugerido (lo adeudado, o una mensualidad). */
  sugerido: number;
  hoy: string;
}) {
  const [estado, accion, enProgreso] = useActionState(registrarPagoSecretaria.bind(null, estudianteId), inicial);

  return (
    <form action={accion} className="flex flex-col gap-3">
      {estado.error && <Mensaje tipo="error" texto={estado.error} />}
      {estado.exito && <Mensaje tipo="exito" texto={estado.exito} />}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm font-bold text-gray-700">
          Monto cobrado (Bs.)
          <input key={sugerido} name="monto" type="number" min="0.01" step="0.01" required defaultValue={sugerido || mensualidad || ""} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold text-gray-700">
          Fecha del pago
          <input name="fecha_pago" type="date" defaultValue={hoy} required className={input} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold text-gray-700">
          Mes que cubre <span className="text-[10px] font-bold uppercase text-gray-400">opcional</span>
          <input name="mes_correspondiente" placeholder="Ej. Octubre 2026" className={input} />
        </label>
      </div>
      <input name="observaciones" placeholder="Nota (opcional): efectivo, QR, transferencia…" className={input} />
      <div className="flex flex-wrap items-center gap-3">
        <button
          disabled={enProgreso}
          className="rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-6 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/30 transition-all hover:-translate-y-0.5 active:scale-95 disabled:bg-none disabled:bg-gray-300 disabled:shadow-none"
        >
          {enProgreso ? "Guardando…" : "💵 Registrar pago"}
        </button>
        <span className="text-xs text-gray-500">Cada pago cubre cuotas completas de Bs. {mensualidad.toFixed(2)}, empezando por la más antigua.</span>
      </div>
    </form>
  );
}
