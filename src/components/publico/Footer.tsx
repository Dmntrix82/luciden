import Link from "next/link";
import type { MapaContenido } from "@/lib/contenido";
import { datoVisible } from "@/lib/contenido";
import { Logo } from "@/components/ui/Logo";
import { ENLACES_PUBLICOS } from "@/lib/enlaces-publicos";
import { RedesSociales } from "@/components/publico/RedesSociales";
import { Texto } from "@/components/publico/Texto";

export function Footer({ mapa }: { mapa: MapaContenido }) {
  return (
    <footer className="hero-fondo relative mt-auto overflow-hidden border-t-4 border-amber-400 text-white">
      <div className="hero-puntos pointer-events-none absolute inset-0 opacity-60" />
      <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-3">
        <div>
          <Logo tamano="md" conSlogan claro />
          <Texto mapa={mapa} seccion="footer" clave="descripcion" as="p" className="mt-4 block text-sm leading-relaxed text-white/75" />
        </div>
        <div>
          <h2 className="text-lg font-bold">Explora</h2>
          <ul className="mt-3 space-y-2 text-sm text-white/85">
            {ENLACES_PUBLICOS.map((e) => (
              <li key={e.href}>
                <Link href={e.href} className="transition-colors hover:text-amber-300">
                  {e.etiqueta}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-lg font-bold">Síguenos</h2>
          <div className="mt-3">
            <RedesSociales mapa={mapa} oscuro />
          </div>
          {datoVisible(mapa, "contacto", "horario") && (
            <p className="mt-4 text-sm text-white/75">{datoVisible(mapa, "contacto", "horario")}</p>
          )}
        </div>
      </div>
      <p className="relative border-t border-white/10 py-4 text-center text-xs text-white/60">
        © {new Date().getFullYear()} Instituto LUCIDEN. Todos los derechos reservados.
      </p>
    </footer>
  );
}
