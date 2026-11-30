import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { NavbarEnlaces } from "@/components/publico/NavbarEnlaces";

/** Menú del sitio público (estático). Cada pestaña es una página distinta. */
export function Navbar() {
  return (
    <header className="sticky top-0 z-20 border-b border-azul-medio/10 bg-white/85 shadow-[0_4px_24px_-12px_rgba(4,27,115,0.25)] backdrop-blur-md">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/publico" className="transition-transform duration-200 hover:scale-[1.02]">
          <Logo tamano="sm" conSlogan />
        </Link>
        <NavbarEnlaces />
      </nav>
    </header>
  );
}
