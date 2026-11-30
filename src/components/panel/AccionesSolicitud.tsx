"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { reabrirSolicitud, resolverSolicitud } from "@/lib/actions/secretaria";

export function AccionesSolicitud({ id, estado }: { id: string; estado: "pendiente" | "atendida" | "rechazada" }) {
  const router = useRouter();
  const [nota, setNota] = useState("");
  const [error, setError] = useState("");
  const [enProgreso, iniciar] = useTransition();

  function ejecutar(fn: () => Promise<{ error?: string }>) {
    iniciar(async () => {
      const r = await fn();
      setError(r.error ?? "");
      router.refresh();
    });
  }

  if (estado !== "pendiente") {
    return (
      <button
        disabled={enProgreso}
        onClick={() => ejecutar(() => reabrirSolicitud(id))}
        className="rounded-xl bg-gray-100 px-3 py-1.5 text-xs font-bold text-gray-600 transition-all hover:bg-gray-200 active:scale-95"
      >
        Reabrir
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        value={nota}
        onChange={(e) => setNota(e.target.value)}
        placeholder="Respuesta al docente (opcional)"
        className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30"
      />
      <div className="flex gap-2">
        <button
          disabled={enProgreso}
          onClick={() => ejecutar(() => resolverSolicitud(id, "atendida", nota))}
          className="rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-4 py-2 text-sm font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 active:scale-95 disabled:opacity-50"
        >
          ✔ Entregado
        </button>
        <button
          disabled={enProgreso}
          onClick={() => ejecutar(() => resolverSolicitud(id, "rechazada", nota))}
          className="rounded-xl bg-rose-50 px-4 py-2 text-sm font-bold text-rose-600 transition-all hover:bg-rose-100 active:scale-95 disabled:opacity-50"
        >
          No se puede
        </button>
      </div>
      {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
    </div>
  );
}
