"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cambiarEstadoDocente } from "@/lib/actions/docentes";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import { ModalResultado } from "@/components/ui/ModalResultado";

/** Suspender la cuenta de un docente que ya no trabaja aquí, o reactivarla. */
export function SuspenderDocente({ docenteId, nombre, suspendido, cursos }: { docenteId: string; nombre: string; suspendido: boolean; cursos: number }) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);
  const [resultado, setResultado] = useState<{ error?: string; exito?: string } | null>(null);
  const [trabajando, iniciar] = useTransition();

  function ejecutar() {
    setConfirmando(false);
    iniciar(async () => {
      try {
        setResultado(await cambiarEstadoDocente(docenteId, !suspendido));
      } catch {
        setResultado({ error: "No se pudo. Revisa tu internet e inténtalo otra vez." });
      }
    });
  }

  return (
    <>
      <button
        type="button"
        disabled={trabajando}
        onClick={() => setConfirmando(true)}
        className={`rounded-xl px-3 py-2 text-xs font-extrabold shadow-sm transition-all active:scale-95 ${suspendido ? "bg-emerald-600 text-white" : "bg-white text-rose-600 ring-1 ring-rose-300 hover:bg-rose-50"}`}
      >
        {suspendido ? "✅ Reactivar" : "🚫 Suspender"}
      </button>
      <ModalConfirmacion
        abierto={confirmando}
        titulo={suspendido ? `¿Reactivar a ${nombre}?` : `¿Suspender a ${nombre}?`}
        mensaje={
          suspendido
            ? "Podrá volver a entrar al sistema y su código volverá a marcar asistencia."
            : `Ya no podrá entrar al sistema ni marcar asistencia con su código, y dejará de contarse en los indicadores. Su historial se conserva.${cursos > 0 ? ` Tiene ${cursos} curso(s) a su cargo: asígnalos a otro docente.` : ""}`
        }
        textoConfirmar={suspendido ? "Sí, reactivar" : "Sí, suspender"}
        textoCancelar="Cancelar"
        onConfirmar={ejecutar}
        onCancelar={() => setConfirmando(false)}
      />
      <ModalResultado
        abierto={!!resultado}
        tipo={resultado?.error ? "error" : "exito"}
        mensaje={resultado?.error ?? resultado?.exito ?? ""}
        onCerrar={() => {
          setResultado(null);
          router.refresh();
        }}
      />
    </>
  );
}
