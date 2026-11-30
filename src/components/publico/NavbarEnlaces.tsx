"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ENLACES_PUBLICOS } from "@/lib/enlaces-publicos";


export function NavbarEnlaces() {
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  const activo = (href: string, exacto?: boolean) => (exacto ? pathname === href : pathname?.startsWith(href));

  return (
    <>
      <div className="hidden items-center gap-1 md:flex">
        {ENLACES_PUBLICOS.map((e) => (
          <Link
            key={e.href}
            href={e.href}
            aria-current={activo(e.href, e.exacto) ? "page" : undefined}
            className={`rounded-xl px-4 py-2 text-sm font-bold transition-all active:scale-95 ${
              activo(e.href, e.exacto)
                ? "bg-azul-brillante text-white shadow-md shadow-azul-brillante/30"
                : "text-gray-700 hover:-translate-y-0.5 hover:bg-sky-50 hover:text-azul-brillante"
            }`}
          >
            {e.etiqueta}
          </Link>
        ))}
      </div>

      <div className="relative md:hidden">
        <button
          type="button"
          onClick={() => setAbierto((v) => !v)}
          aria-expanded={abierto}
          aria-label="Abrir menú"
          className="grid h-11 w-11 place-items-center rounded-xl bg-azul-medio/10 text-azul-medio active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            {abierto ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
        {abierto && (
          <div className="entrada absolute right-0 top-14 w-60 rounded-2xl border border-azul-medio/10 bg-white p-2 shadow-2xl">
            {ENLACES_PUBLICOS.map((e) => (
              <Link
                key={e.href}
                href={e.href}
                onClick={() => setAbierto(false)}
                className={`block rounded-xl px-4 py-3 text-sm font-bold ${
                  activo(e.href, e.exacto) ? "bg-azul-brillante text-white" : "text-gray-700 hover:bg-sky-50"
                }`}
              >
                {e.etiqueta}
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
