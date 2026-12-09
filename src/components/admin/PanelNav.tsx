"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Ayuda } from "@/components/ui/Ayuda";

export interface EnlacePanel {
  href: string;
  etiqueta: string;
  exacto?: boolean;
  icono?: ReactNode;
  /** Otros prefijos de ruta que también dejan esta pestaña activa. */
  tambien?: string[];
  /** Número destacado junto a la etiqueta (p. ej. pendientes). */
  insignia?: number;
  /** Explicación corta (se ve dentro de las listas desplegables). */
  detalle?: string;
  /** Qué se hace ahí; aparece al dejar el cursor quieto sobre el botón. */
  ayuda?: string;
  /** Si tiene opciones, el botón abre una lista en vez de ir directo. */
  opciones?: EnlacePanel[];
}

function estaActivo(pathname: string, e: EnlacePanel): boolean {
  if (e.opciones) return e.opciones.some((o) => estaActivo(pathname, o));
  if (e.exacto) return pathname === e.href;
  return [e.href, ...(e.tambien ?? [])].some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

const boton = "group relative flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-all duration-200 active:scale-95";
const apariencia = (activo: boolean) => (activo ? "bg-white text-azul-oscuro shadow-lg shadow-black/10" : "text-white/85 hover:bg-white/15 hover:text-white");

function Insignia({ n }: { n?: number }) {
  return n ? <span className="grid min-w-5 place-items-center rounded-full bg-rose-500 px-1.5 text-xs font-extrabold text-white shadow">{n}</span> : null;
}

export function PanelNav({ enlaces }: { enlaces: EnlacePanel[] }) {
  const pathname = usePathname() ?? "";
  const [abierto, setAbierto] = useState<string | null>(null);
  const nav = useRef<HTMLElement>(null);

  // La lista se cierra al tocar fuera o con Escape
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => !nav.current?.contains(e.target as Node) && setAbierto(null);
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(null);
    window.addEventListener("pointerdown", fuera);
    window.addEventListener("keydown", tecla);
    return () => {
      window.removeEventListener("pointerdown", fuera);
      window.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  return (
    <nav ref={nav} className="flex flex-wrap gap-1 pb-3">
      {enlaces.map((enlace) => {
        const activo = estaActivo(pathname, enlace);
        const icono = enlace.icono && <span className={activo ? "text-azul-brillante" : ""}>{enlace.icono}</span>;

        if (!enlace.opciones) {
          return (
            <Ayuda key={enlace.etiqueta} className="!cursor-pointer" titulo={enlace.etiqueta} texto={enlace.ayuda ?? enlace.etiqueta}>
              <Link href={enlace.href} aria-current={activo ? "page" : undefined} className={`${boton} ${apariencia(activo)}`}>
                {icono}
                {enlace.etiqueta}
                <Insignia n={enlace.insignia} />
              </Link>
            </Ayuda>
          );
        }

        const desplegado = abierto === enlace.etiqueta;
        return (
          <div key={enlace.etiqueta} className="relative">
            <button type="button" aria-expanded={desplegado} aria-haspopup="true" onClick={() => setAbierto(desplegado ? null : enlace.etiqueta)} className={`${boton} ${apariencia(activo || desplegado)}`}>
              {icono}
              {enlace.etiqueta}
              <span aria-hidden className={`text-xs transition-transform ${desplegado ? "rotate-180" : ""}`}>
                ▼
              </span>
            </button>
            {desplegado && (
              // En el celular sale como hoja desde abajo; en la PC, debajo del botón
              <ul className="popup-entrar fixed inset-x-3 bottom-3 z-50 flex max-h-[75dvh] flex-col gap-1 overflow-y-auto rounded-3xl bg-white p-2 shadow-2xl ring-1 ring-sky-200 sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-full sm:mt-1.5 sm:w-72 sm:rounded-2xl">
                {enlace.opciones.map((o) => {
                  const aqui = estaActivo(pathname, o);
                  return (
                    <li key={o.href}>
                      <Link href={o.href} onClick={() => setAbierto(null)} aria-current={aqui ? "page" : undefined} className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors ${aqui ? "bg-sky-100" : "hover:bg-sky-50"}`}>
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-50 text-2xl ring-1 ring-sky-100" aria-hidden>
                          {o.icono}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[15px] font-extrabold text-azul-oscuro">{o.etiqueta}</span>
                          {o.detalle && <span className="block text-xs font-semibold text-gray-500">{o.detalle}</span>}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}
