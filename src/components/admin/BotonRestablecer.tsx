"use client";

import { useState, useTransition } from "react";
import { restablecerContrasena } from "@/lib/actions/usuarios";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import { ModalResultado } from "@/components/ui/ModalResultado";
import type { CredencialesNuevas } from "@/lib/actions/auth";

/** Genera una contraseña nueva y la muestra una sola vez para copiarla. */
export function BotonRestablecer({ perfilId, nombre }: { perfilId: string; nombre: string }) {
  const [confirmando, setConfirmando] = useState(false);
  const [enProgreso, iniciar] = useTransition();
  const [resultado, setResultado] = useState<{ error?: string; credenciales?: CredencialesNuevas } | null>(null);

  function confirmar() {
    iniciar(async () => {
      const r = await restablecerContrasena(perfilId);
      setConfirmando(false);
      setResultado(r);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirmando(true)}
        className="rounded-xl bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800 transition-all hover:bg-amber-200 active:scale-95"
      >
        🔑 Restablecer contraseña
      </button>
      <ModalConfirmacion
        abierto={confirmando}
        titulo="Restablecer contraseña"
        mensaje={`Se creará una contraseña nueva para ${nombre}. La anterior dejará de funcionar. ¿Continuar?`}
        textoConfirmar="Sí, crear nueva"
        enProgreso={enProgreso}
        onConfirmar={confirmar}
        onCancelar={() => setConfirmando(false)}
      />
      <ModalResultado
        abierto={!!resultado}
        tipo={resultado?.error ? "error" : "exito"}
        mensaje={resultado?.error ?? "Contraseña restablecida. Entrégasela a la persona."}
        credenciales={resultado?.credenciales}
        onCerrar={() => setResultado(null)}
      />
    </>
  );
}
