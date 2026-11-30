"use client";

import { useCallback, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { EstadoFormulario } from "@/lib/actions/auth";
import { ModalResultado } from "@/components/ui/ModalResultado";

type Accion = (prev: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;

function quitarMarca(el: Element) {
  el.removeAttribute("aria-invalid");
}

function marcarCampo(form: HTMLFormElement, nombre: string) {
  const el = form.elements.namedItem(nombre);
  const campo = el instanceof RadioNodeList ? (el[0] as HTMLElement | undefined) : (el as HTMLElement | null);
  if (!campo) return;
  campo.setAttribute("aria-invalid", "true");
  campo.scrollIntoView({ block: "center", behavior: "smooth" });
  // El foco va después de que se cierre la ventana; aquí solo se prepara la limpieza
  const limpiar = () => quitarMarca(campo);
  campo.addEventListener("input", limpiar, { once: true });
  campo.addEventListener("change", limpiar, { once: true });
}

/**
 * Envía el formulario SIN vaciarlo cuando hay un error (a diferencia de `action={…}`, que
 * reinicia los campos). El resultado se muestra en una ventana emergente y el campo
 * con problema se ilumina.
 */
export function useFormularioEstable(accion: Accion) {
  const router = useRouter();
  const [estado, setEstado] = useState<EstadoFormulario>({});
  const [abierto, setAbierto] = useState(false);
  const [enProgreso, iniciar] = useTransition();
  const [formulario, setFormulario] = useState<HTMLFormElement | null>(null);

  const alEnviar = useCallback(
    (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = e.currentTarget;
      setFormulario(form);
      form.querySelectorAll("[aria-invalid]").forEach(quitarMarca);
      const datos = new FormData(form);
      iniciar(async () => {
        const r = await accion({}, datos);
        setEstado(r);
        if (r.error || r.exito) setAbierto(true);
        if (r.error && r.campo) marcarCampo(form, r.campo);
      });
    },
    [accion]
  );

  const cerrar = useCallback(() => {
    setAbierto(false);
    if (estado.exito) {
      if (estado.destino) router.push(estado.destino);
      else router.refresh();
    } else if (estado.campo && formulario) {
      const el = formulario.elements.namedItem(estado.campo);
      if (el instanceof HTMLElement) el.focus({ preventScroll: true });
    }
  }, [estado, formulario, router]);

  const modal = (
    <ModalResultado
      abierto={abierto}
      tipo={estado.error ? "error" : "exito"}
      titulo={estado.error ? (estado.campo ? "Revisa este dato" : "Ups, algo salió mal") : undefined}
      mensaje={estado.error ?? estado.exito ?? ""}
      credenciales={estado.credenciales}
      onCerrar={cerrar}
    />
  );

  return { alEnviar, enProgreso, modal, estado };
}
