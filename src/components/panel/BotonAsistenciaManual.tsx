"use client";

import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { registrarAsistenciaManual } from "@/lib/actions/asistencias";
import { CalendarioFecha } from "@/components/panel/CalendarioFecha";
import { RelojDigital } from "@/components/panel/RelojDigital";
import { ModalResultado } from "@/components/ui/ModalResultado";

const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

function fechaLegible(iso: string) {
  const [a, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("es-BO", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(
    new Date(Date.UTC(a, m - 1, d))
  );
}

/**
 * Botón + ventana para anotar la asistencia de un docente "del cuaderno": se elige la fecha
 * en un calendario y la hora de entrada (y salida) en un reloj digital.
 */
export function BotonAsistenciaManual({
  docenteId,
  nombre,
  hoy,
  minutosAhora,
  yaMarcado,
}: {
  docenteId: string;
  nombre: string;
  /** Fecha de hoy en La Paz (YYYY-MM-DD). */
  hoy: string;
  /** Minutos transcurridos hoy en La Paz (para sugerir la hora actual). */
  minutosAhora: number;
  yaMarcado?: boolean;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [fecha, setFecha] = useState(hoy);
  const [entrada, setEntrada] = useState(minutosAhora);
  const [conSalida, setConSalida] = useState(false);
  const [salida, setSalida] = useState(Math.min(minutosAhora + 60, 1439));
  const [enProgreso, iniciar] = useTransition();
  const [resultado, setResultado] = useState<{ error?: string; exito?: string } | null>(null);

  function abrir() {
    setFecha(hoy);
    setEntrada(minutosAhora);
    setSalida(Math.min(minutosAhora + 60, 1439));
    setConSalida(false);
    setAbierto(true);
  }

  function guardar() {
    iniciar(async () => {
      const r = await registrarAsistenciaManual({
        docenteId,
        fecha,
        horaEntrada: hhmm(entrada),
        horaSalida: conSalida ? hhmm(salida) : null,
      });
      setResultado(r);
      if (r.exito) setAbierto(false);
    });
  }

  const cerrarResultado = () => {
    const fueExito = !!resultado?.exito;
    setResultado(null);
    if (fueExito) router.refresh();
  };

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all hover:-translate-y-0.5 active:scale-95 ${
          yaMarcado
            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
            : "border-2 border-azul-medio bg-white text-azul-medio hover:bg-azul-medio/10"
        }`}
        title="Anotar la hora que figura en el cuaderno"
      >
        {yaMarcado ? "✓ Marcado · editar" : "📒 Anotar asistencia"}
      </button>

      {abierto &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-azul-oscuro/60 p-3 backdrop-blur-sm sm:items-center">
            <div role="dialog" aria-modal="true" aria-label={`Asistencia de ${nombre}`} className="popup-entrar my-auto w-full max-w-3xl overflow-hidden rounded-[1.75rem] bg-white shadow-2xl">
              <div className="hero-fondo relative px-6 py-5 text-white">
                <div className="hero-puntos pointer-events-none absolute inset-0 opacity-60" />
                <p className="relative text-xs font-bold uppercase tracking-widest text-white/70">Registro del cuaderno</p>
                <h2 className="relative text-xl font-extrabold sm:text-2xl">{nombre}</h2>
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                  aria-label="Cerrar"
                  className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-xl bg-white/15 text-lg font-bold transition-all hover:bg-white/25 active:scale-90"
                >
                  ✕
                </button>
              </div>

              <div className="grid gap-6 p-5 sm:grid-cols-[19rem_1fr] sm:p-6">
                <div>
                  <p className="mb-2 text-sm font-extrabold text-azul-oscuro">1. ¿Qué día fue?</p>
                  <CalendarioFecha valor={fecha} hoy={hoy} onCambio={setFecha} />
                </div>

                <div className="flex flex-col gap-4">
                  <div>
                    <p className="mb-3 text-sm font-extrabold text-azul-oscuro">2. Hora de entrada</p>
                    <RelojDigital minutos={entrada} onCambio={setEntrada} fecha={fecha} etiqueta="Hora de entrada" />
                  </div>

                  <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-sky-50 px-4 py-3 text-sm font-bold text-azul-oscuro">
                    <input type="checkbox" checked={conSalida} onChange={(e) => setConSalida(e.target.checked)} className="h-5 w-5 accent-azul-brillante" />
                    También anotar la hora de salida
                  </label>

                  {conSalida && (
                    <div className="entrada">
                      <p className="mb-3 text-sm font-extrabold text-azul-oscuro">Hora de salida</p>
                      <RelojDigital minutos={salida} onCambio={setSalida} fecha={fecha} etiqueta="Hora de salida" />
                    </div>
                  )}
                </div>
              </div>

              <div className="border-t border-gray-100 bg-gray-50 px-5 py-4 sm:px-6">
                <p className="mb-3 text-center text-sm text-gray-600">
                  Se anotará: <b className="capitalize text-azul-oscuro">{fechaLegible(fecha)}</b>, entrada <b className="text-azul-oscuro">{hhmm(entrada)}</b>
                  {conSalida && (
                    <>
                      , salida <b className="text-azul-oscuro">{hhmm(salida)}</b>
                    </>
                  )}
                  . Si ya había un registro ese día, se actualiza.
                </p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setAbierto(false)}
                    className="rounded-xl px-5 py-3 text-sm font-bold text-gray-500 transition-all hover:bg-gray-200 active:scale-95"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={guardar}
                    disabled={enProgreso}
                    className="flex-1 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 py-3 text-base font-extrabold text-white shadow-lg shadow-emerald-500/30 transition-all hover:-translate-y-0.5 active:scale-[0.98] disabled:bg-none disabled:bg-gray-300 disabled:shadow-none"
                  >
                    {enProgreso ? "Guardando…" : "✔ Guardar asistencia"}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      <ModalResultado
        abierto={!!resultado}
        tipo={resultado?.error ? "error" : "exito"}
        titulo={resultado?.error ? "No se pudo guardar" : undefined}
        mensaje={resultado?.error ?? resultado?.exito ?? ""}
        onCerrar={cerrarResultado}
      />
    </>
  );
}
