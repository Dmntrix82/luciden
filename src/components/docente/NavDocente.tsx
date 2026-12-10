"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/docente", icono: "📋", texto: "Asistencia", activo: (p: string) => p === "/docente" || (p.startsWith("/docente/cursos") && !p.endsWith("/notas")) },
  { href: "/docente/notas", icono: "📊", texto: "Notas", activo: (p: string) => p.startsWith("/docente/notas") || p.endsWith("/notas") },
  { href: "/docente/solicitudes", icono: "📨", texto: "Pedir", activo: (p: string) => p.startsWith("/docente/solicitudes") },
  { href: "/mi-perfil", icono: "👤", texto: "Mi perfil", activo: (p: string) => p.startsWith("/mi-perfil") },
];

/** En el celular: barra fija abajo, al alcance del pulgar. En PC: pestañas arriba. */
export function NavDocente() {
  const ruta = usePathname();
  return (
    <nav aria-label="Menú del docente" className="fixed inset-x-0 bottom-0 z-40 border-t border-sky-100 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_20px_rgba(4,27,115,0.12)] backdrop-blur md:static md:mx-auto md:mt-4 md:w-full md:max-w-xl md:rounded-2xl md:border md:pb-0 md:shadow-lg">
      <ul className="grid grid-cols-4 gap-1 p-1.5">
        {ITEMS.map((i) => {
          const si = i.activo(ruta);
          return (
            <li key={i.href}>
              <Link href={i.href} aria-current={si ? "page" : undefined} className={`flex min-h-14 flex-col items-center justify-center rounded-2xl text-xs font-extrabold transition-all active:scale-95 md:min-h-11 md:flex-row md:gap-2 md:text-sm ${si ? "bg-azul-brillante text-white shadow-md" : "text-gray-600"}`}>
                <span className="text-xl leading-none md:text-base" aria-hidden>
                  {i.icono}
                </span>
                {i.texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
