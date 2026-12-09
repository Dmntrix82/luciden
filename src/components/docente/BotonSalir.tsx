"use client";

import { useRef, useState } from "react";
import { cerrarSesion } from "@/lib/actions/auth";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";

/** «Salir» pide confirmación: en el celular es fácil tocarlo sin querer y obligaría a escribir la contraseña de nuevo. */
export function BotonSalir() {
  const [abierto, setAbierto] = useState(false);
  const formulario = useRef<HTMLFormElement>(null);
  return (
    <>
      <form ref={formulario} action={cerrarSesion}>
        <button type="button" onClick={() => setAbierto(true)} className="rounded-xl bg-white/15 px-3.5 py-2 text-sm font-extrabold text-white ring-1 ring-white/30 active:scale-95">
          Salir
        </button>
      </form>
      <ModalConfirmacion
        abierto={abierto}
        titulo="¿Cerrar sesión?"
        mensaje="Si sales, la próxima vez tendrás que escribir tu usuario y contraseña. Para volver rápido, mejor solo cierra la aplicación sin tocar «Salir»."
        textoConfirmar="Sí, salir"
        textoCancelar="No, quedarme"
        onConfirmar={() => formulario.current?.requestSubmit()}
        onCancelar={() => setAbierto(false)}
      />
    </>
  );
}
