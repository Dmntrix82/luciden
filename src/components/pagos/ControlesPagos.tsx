"use client";

import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { corregirRegistroAsistencia, guardarTarifaDocente } from "@/lib/actions/pagos-docentes";

/** Cambia un parámetro de la dirección (mes, docente, búsqueda…) sin perder los demás. */
function useParametros() {
  const router = useRouter();
  const ruta = usePathname();
  const actuales = useSearchParams();
  return (cambios: Record<string, string | null>) => {
    const p = new URLSearchParams(actuales.toString());
    for (const [k, v] of Object.entries(cambios)) {
      if (v === null || v === "") p.delete(k);
      else p.set(k, v);
    }
    router.push(`${ruta}?${p.toString()}`);
  };
}

export function SelectorMes({ mes, opciones }: { mes: string; opciones: { valor: string; texto: string }[] }) {
  const cambiar = useParametros();
  return (
    <label className="flex items-center gap-2 text-sm font-bold text-azul-oscuro">
      Mes
      <select
        value={mes}
        onChange={(e) => cambiar({ mes: e.target.value })}
        className="min-h-11 rounded-xl border border-sky-200 bg-white px-3 text-sm font-semibold text-gray-800 shadow-sm outline-none focus:border-azul-brillante"
      >
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SelectorDocente({ docenteId, docentes }: { docenteId: string; docentes: { id: string; nombre: string }[] }) {
  const cambiar = useParametros();
  return (
    <label className="flex items-center gap-2 text-sm font-bold text-azul-oscuro">
      Docente
      <select
        value={docenteId}
        onChange={(e) => cambiar({ docente: e.target.value })}
        className="min-h-11 max-w-[14rem] rounded-xl border border-sky-200 bg-white px-3 text-sm font-semibold text-gray-800 shadow-sm outline-none focus:border-azul-brillante"
      >
        <option value="">Todos</option>
        {docentes.map((d) => (
          <option key={d.id} value={d.id}>
            {d.nombre}
          </option>
        ))}
      </select>
    </label>
  );
}

export function BuscadorDocente({ valor }: { valor: string }) {
  const cambiar = useParametros();
  const [texto, setTexto] = useState(valor);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        cambiar({ q: texto.trim() });
      }}
      className="flex items-center gap-2"
    >
      <input
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Buscar docente…"
        className="min-h-11 w-44 rounded-xl border border-sky-200 bg-white px-3 text-sm outline-none focus:border-azul-brillante sm:w-56"
      />
      <button type="submit" className="min-h-11 rounded-xl bg-azul-brillante px-4 text-sm font-extrabold text-white shadow active:scale-95">
        Buscar
      </button>
    </form>
  );
}

/** Tarifa por hora de un docente: rige desde el mes que se está viendo. Solo la dirección la cambia. */
export function EditorTarifa({ docenteId, mes, tarifa, puedeEditar }: { docenteId: string; mes: string; tarifa: number | null; puedeEditar: boolean }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState(tarifa === null ? "" : String(tarifa));
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [enProgreso, iniciar] = useTransition();

  const texto = tarifa === null ? "Sin tarifa" : tarifa.toLocaleString("es-BO", { minimumFractionDigits: 2 });
  if (!puedeEditar) return <span className={tarifa === null ? "font-bold text-amber-700" : ""}>{texto}</span>;

  if (!editando) {
    return (
      <button type="button" onClick={() => { setValor(tarifa === null ? "" : String(tarifa)); setMensaje(null); setEditando(true); }} title="Cambiar la tarifa desde este mes" className={`rounded-lg px-2 py-1 font-bold underline decoration-dotted underline-offset-4 hover:bg-sky-50 ${tarifa === null ? "text-amber-700" : "text-azul-oscuro"}`}>
        {texto} ✏️
      </button>
    );
  }
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <span className="inline-flex items-center gap-1">
        <input
          autoFocus
          inputMode="decimal"
          value={valor}
          onChange={(e) => setValor(e.target.value.replace(",", "."))}
          className="w-20 rounded-lg border border-sky-300 px-2 py-1 text-right text-sm font-bold outline-none focus:border-azul-brillante"
          aria-label="Tarifa por hora en bolivianos"
        />
        <button
          type="button"
          disabled={enProgreso}
          onClick={() =>
            iniciar(async () => {
              const r = await guardarTarifaDocente(docenteId, mes, Number(valor));
              if (r.error) setMensaje(r.error);
              else {
                setEditando(false);
                router.refresh();
              }
            })
          }
          className="rounded-lg bg-emerald-500 px-2 py-1 text-xs font-extrabold text-white active:scale-95 disabled:opacity-60"
        >
          {enProgreso ? "…" : "Guardar"}
        </button>
        <button type="button" onClick={() => setEditando(false)} className="rounded-lg bg-gray-100 px-2 py-1 text-xs font-bold text-gray-600">
          ✕
        </button>
      </span>
      <span className="max-w-[15rem] text-right text-[11px] font-semibold leading-tight text-gray-500">Rige desde este mes. Los meses anteriores no cambian.</span>
      {mensaje && <span className="max-w-[15rem] text-right text-[11px] font-bold leading-tight text-rose-600">{mensaje}</span>}
    </span>
  );
}

/** Ventana para corregir ingreso/salida de un registro. Pide el motivo y queda anotado en la auditoría. */
export function CorregirRegistro({ id, docente, fecha, ingreso, salida }: { id: string; docente: string; fecha: string; ingreso: string; salida: string | null }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [i, setI] = useState(ingreso.slice(0, 5));
  const [s, setS] = useState(salida ? salida.slice(0, 5) : "");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enProgreso, iniciar] = useTransition();

  function guardar() {
    iniciar(async () => {
      const r = await corregirRegistroAsistencia({ id, ingreso: i, salida: s, motivo });
      if (r.error) setError(r.error);
      else {
        setAbierto(false);
        router.refresh();
      }
    });
  }

  return (
    <>
      <button type="button" onClick={() => { setError(null); setMotivo(""); setI(ingreso.slice(0, 5)); setS(salida ? salida.slice(0, 5) : ""); setAbierto(true); }} className="rounded-lg bg-sky-100 px-2.5 py-1.5 text-xs font-extrabold text-azul-oscuro hover:bg-sky-200 active:scale-95">
        ✏️ Corregir
      </button>
      {abierto &&
        createPortal(
          <div className="fixed inset-0 z-[100] grid place-items-center bg-azul-oscuro/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" onClick={() => setAbierto(false)}>
            <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-lg font-extrabold text-azul-oscuro">Corregir registro</h3>
              <p className="text-sm text-gray-600">
                {docente} · {fecha.split("-").reverse().join("/")}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <label className="text-sm font-bold text-gray-700">
                  Ingreso
                  <input type="time" value={i} onChange={(e) => setI(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-sky-200 px-3 text-base outline-none focus:border-azul-brillante" />
                </label>
                <label className="text-sm font-bold text-gray-700">
                  Salida
                  <input type="time" value={s} onChange={(e) => setS(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-sky-200 px-3 text-base outline-none focus:border-azul-brillante" />
                </label>
              </div>
              <label className="mt-3 block text-sm font-bold text-gray-700">
                ¿Por qué se corrige? (obligatorio)
                <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} placeholder="Ej.: olvidó marcar la salida, la tablet estaba apagada…" className="mt-1 w-full rounded-xl border border-sky-200 px-3 py-2 text-sm outline-none focus:border-azul-brillante" />
              </label>
              <p className="mt-2 text-xs text-gray-500">Se guarda quién hizo el cambio, cuándo y qué horas había antes.</p>
              {error && <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">{error}</p>}
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" onClick={() => setAbierto(false)} className="min-h-11 rounded-xl bg-gray-100 px-4 text-sm font-bold text-gray-700">
                  Cancelar
                </button>
                <button type="button" disabled={enProgreso} onClick={guardar} className="min-h-11 rounded-xl bg-azul-brillante px-5 text-sm font-extrabold text-white shadow active:scale-95 disabled:opacity-60">
                  {enProgreso ? "Guardando…" : "Guardar corrección"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
