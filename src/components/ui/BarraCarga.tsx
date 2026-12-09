"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Respuesta inmediata al tocar un enlace: aparece una barra y un aviso «Abriendo…» hasta que la
 * página cambia. Así nadie cree que el botón no funcionó y lo presiona varias veces.
 */
export function BarraCarga() {
  const ruta = `${usePathname()}?${useSearchParams()}`;
  const [desde, setDesde] = useState<string | null>(null); // página en la que se hizo clic

  const cargando = desde === ruta;

  useEffect(() => {
    const alHacerClic = (e: MouseEvent) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const destino = new URL(a.href, window.location.href);
      if (destino.origin !== window.location.origin) return;
      // Mismo sitio (o solo bajar a un apartado): no hay nada que cargar
      if (destino.pathname === window.location.pathname && destino.search === window.location.search) return;
      // Al editar un texto de la página, el clic sobre un enlace no navega
      if ((e.target as Element).closest("[title^='Toca para escribir'], textarea")) return;
      setDesde(ruta);
    };
    window.addEventListener("click", alHacerClic);
    return () => window.removeEventListener("click", alHacerClic);
  }, [ruta]);

  // Si algo falla, el aviso no se queda para siempre
  useEffect(() => {
    if (!cargando) return;
    const id = setTimeout(() => setDesde(null), 15000);
    return () => clearTimeout(id);
  }, [cargando]);

  if (!cargando) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[500]" role="status">
      <div className="barra-carga h-1.5 bg-amber-400" />
      <p className="mx-auto mt-2 flex w-fit items-center gap-2 rounded-full bg-azul-oscuro px-4 py-2 text-sm font-extrabold text-white shadow-2xl">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
        Abriendo…
      </p>
    </div>
  );
}
