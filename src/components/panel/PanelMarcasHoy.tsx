"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { eliminarMarcaDocente } from "@/lib/actions/codigos-docentes";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import { Ayuda } from "@/components/ui/Ayuda";
import { horaMarca } from "@/lib/bolivia";

export interface MarcaHoy {
  id: string;
  nombre: string;
  entrada: string;
  salida: string | null;
  origen: "codigo" | "manual";
}

type Pendiente = { id: string; nombre: string; que: "salida" | "todo" };

/**
 * Lista de las marcas de hoy, solo para secretaría y dirección.
 * Permite deshacer una marca hecha por error (por ejemplo, un docente que tecleó el código de otro).
 */
export function PanelMarcasHoy({ marcas, quien }: { marcas: MarcaHoy[]; quien: string }) {
  const router = useRouter();
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enProgreso, iniciar] = useTransition();

  // La lista se mantiene al día sola mientras la pantalla está abierta
  useEffect(() => {
    const id = setInterval(() => router.refresh(), 20000);
    return () => clearInterval(id);
  }, [router]);

  function confirmar() {
    if (!pendiente) return;
    const { id, que } = pendiente;
    iniciar(async () => {
      const r = await eliminarMarcaDocente(id, que);
      setError(r.error ?? null);
      setPendiente(null);
      router.refresh();
    });
  }

  return (
    <section className="w-full max-w-xl rounded-3xl bg-white/95 p-5 shadow-2xl shadow-black/30">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold text-azul-oscuro">Marcas de hoy</h2>
        <Ayuda titulo="Solo para ti" texto={`Esta lista solo la ves tú (${quien}). Los docentes que usan la tablet sin iniciar sesión no la ven. Si alguien marcó mal o tecleó el código de otro docente, quita la marca aquí.`}>
          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold uppercase text-amber-800">Solo {quien}</span>
        </Ayuda>
      </div>
      <p className="mb-3 text-sm text-gray-500">¿Alguien marcó mal? Quita la marca y el docente puede volver a marcar.</p>

      {error && <p className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{error}</p>}

      {marcas.length === 0 ? (
        <p className="rounded-2xl bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">Hoy todavía no marcó ningún docente.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {marcas.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0 flex-1 basis-44">
                <p className="truncate font-bold text-azul-oscuro">{m.nombre}</p>
                <p className="text-xs font-semibold text-gray-500">
                  Entrada <span className="font-mono text-emerald-700">{horaMarca(m.entrada, m.origen)}</span>
                  {m.salida && (
                    <>
                      {" · "}Salida <span className="font-mono text-sky-700">{horaMarca(m.salida, m.origen)}</span>
                    </>
                  )}
                  {m.origen === "manual" && <span className="ml-1 rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-gray-500">cuaderno</span>}
                </p>
              </div>
              <div className="flex gap-1.5">
                {m.salida && (
                  <button
                    type="button"
                    onClick={() => setPendiente({ id: m.id, nombre: m.nombre, que: "salida" })}
                    className="rounded-xl bg-sky-50 px-3 py-1.5 text-xs font-bold text-azul-brillante transition-all hover:bg-sky-100 active:scale-95"
                  >
                    Quitar salida
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPendiente({ id: m.id, nombre: m.nombre, que: "todo" })}
                  className="rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-600 transition-all hover:bg-rose-100 active:scale-95"
                >
                  Eliminar marca
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ModalConfirmacion
        abierto={!!pendiente}
        titulo={pendiente?.que === "salida" ? "Quitar la salida" : "Eliminar la marca de hoy"}
        mensaje={
          pendiente?.que === "salida"
            ? `Se quitará la hora de salida de ${pendiente.nombre}. Podrá volver a marcar su salida con su código.`
            : `Se eliminará la entrada y la salida de hoy de ${pendiente?.nombre}. Podrá volver a marcar con su código.`
        }
        textoConfirmar="Sí, quitar"
        enProgreso={enProgreso}
        onConfirmar={confirmar}
        onCancelar={() => setPendiente(null)}
      />
    </section>
  );
}
