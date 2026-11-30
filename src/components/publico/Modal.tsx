"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { IconoCerrar } from "@/components/ui/IconosEducativos";

/** Ventana emergente accesible (usa <dialog>): ESC o clic afuera la cierra. */
export function Modal({
  abierto,
  alCerrar,
  children,
  etiqueta,
}: {
  abierto: boolean;
  alCerrar: () => void;
  children: ReactNode;
  etiqueta: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
    document.body.style.overflow = abierto ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      aria-label={etiqueta}
      onClose={alCerrar}
      onClick={(e) => {
        if (e.target === ref.current) alCerrar();
      }}
      className="modal m-auto w-[min(56rem,94vw)] max-h-[92dvh] overflow-hidden rounded-3xl bg-white p-0 shadow-2xl backdrop:bg-azul-oscuro/60 backdrop:backdrop-blur-sm"
    >
      {abierto && (
        <div className="relative max-h-[92dvh] overflow-y-auto overscroll-contain">
          <button
            type="button"
            onClick={alCerrar}
            aria-label="Cerrar"
            className="absolute right-3 top-3 z-10 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-azul-oscuro shadow-lg transition-all hover:scale-110 hover:bg-white active:scale-95"
          >
            <IconoCerrar />
          </button>
          {children}
        </div>
      )}
    </dialog>
  );
}
