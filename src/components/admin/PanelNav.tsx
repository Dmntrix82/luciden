"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export interface EnlacePanel {
  href: string;
  etiqueta: string;
  exacto?: boolean;
  icono?: ReactNode;
  /** Otros prefijos de ruta que también dejan esta pestaña activa. */
  tambien?: string[];
  /** Número destacado junto a la etiqueta (p. ej. pendientes). */
  insignia?: number;
}

export function PanelNav({ enlaces }: { enlaces: EnlacePanel[] }) {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 overflow-x-auto pb-3 [scrollbar-width:none]">
      {enlaces.map((enlace) => {
        const prefijos = [enlace.href, ...(enlace.tambien ?? [])];
        const activo = enlace.exacto
          ? pathname === enlace.href
          : prefijos.some((p) => pathname === p || pathname?.startsWith(`${p}/`));
        return (
          <Link
            key={enlace.href}
            href={enlace.href}
            aria-current={activo ? "page" : undefined}
            className={`group relative flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-all duration-200 active:scale-95 ${
              activo
                ? "bg-white text-azul-oscuro shadow-lg shadow-black/10"
                : "text-white/80 hover:bg-white/15 hover:text-white"
            }`}
          >
            {enlace.icono && (
              <span
                className={`transition-transform duration-200 group-hover:-translate-y-0.5 ${activo ? "text-azul-brillante" : ""}`}
              >
                {enlace.icono}
              </span>
            )}
            {enlace.etiqueta}
            {!!enlace.insignia && (
              <span className="grid min-w-5 place-items-center rounded-full bg-rose-500 px-1.5 text-xs font-extrabold text-white shadow">
                {enlace.insignia}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
