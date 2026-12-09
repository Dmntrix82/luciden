"use client";

import { RUTA_ASISTENCIA } from "@/lib/rutas";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { InterruptorEdicion } from "@/components/publico/EdicionSitio";

/**
 * Flecha para que el personal regrese a su panel. Solo aparece si se entró desde un panel
 * con `?volver=secretaria|direccion|admin`; el visitante normal nunca la ve.
 * Se recuerda en esta pestaña para que siga visible al cambiar entre las páginas públicas.
 */
const DESTINOS: Record<string, { href: string; texto: string }> = {
  secretaria: { href: "/secretaria", texto: "Volver a mi panel de secretaría" },
  direccion: { href: "/admin-contenido", texto: "Volver a mi panel de dirección" },
  admin: { href: "/admin-db", texto: "Volver al panel de administración" },
};

const CLAVE = "luciden-volver-panel";
const suscribir = () => () => {};
const leer = () => {
  try {
    return window.sessionStorage.getItem(CLAVE);
  } catch {
    return null;
  }
};

export function BarraVolverPanel() {
  const parametro = useSearchParams().get("volver");
  const ruta = usePathname(); // también vuelve a leer el almacenamiento al cambiar de página
  const guardado = useSyncExternalStore(suscribir, leer, () => null);
  const clave = parametro && DESTINOS[parametro] ? parametro : guardado;

  useEffect(() => {
    if (parametro && DESTINOS[parametro]) {
      try {
        window.sessionStorage.setItem(CLAVE, parametro);
      } catch {
        /* sin almacenamiento: la flecha solo se verá en esta página */
      }
    }
  }, [parametro]);

  const destino = clave ? DESTINOS[clave] : null;
  if (!destino) return null;

  return (
    <div className="relative bg-azul-oscuro text-white shadow-lg">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 text-sm">
        <Link
          href={destino.href}
          onClick={() => {
            try {
              window.sessionStorage.removeItem(CLAVE);
            } catch {}
          }}
          className="inline-flex items-center gap-2 rounded-full bg-amber-300 px-4 py-1.5 font-bold text-azul-oscuro shadow transition-all hover:-translate-y-0.5 active:scale-95"
        >
          <span aria-hidden>←</span> {destino.texto}
        </Link>
        {ruta?.startsWith(RUTA_ASISTENCIA) ? (
          <span className="hidden text-white/70 sm:inline">Así ven la pantalla los docentes</span>
        ) : (
          <span className="flex items-center gap-3">
            <span className="hidden text-white/70 lg:inline">Así ven la página las familias</span>
            <InterruptorEdicion />
          </span>
        )}
      </div>
    </div>
  );
}
