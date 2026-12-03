import Link from "next/link";
import { cerrarSesion } from "@/lib/actions/auth";
import { Logo } from "@/components/ui/Logo";
import { NavDocente } from "@/components/docente/NavDocente";

export default function LayoutDocente({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-gradient-to-b from-sky-50 via-slate-50 to-slate-100">
      <header className="hero-fondo relative overflow-hidden shadow-lg shadow-azul-oscuro/20">
        <div className="hero-puntos pointer-events-none absolute inset-0 opacity-70" />
        <div className="relative mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/docente">
            <Logo tamano="sm" claro />
          </Link>
          <form action={cerrarSesion}>
            <button type="submit" className="rounded-xl bg-white/15 px-3.5 py-2 text-sm font-extrabold text-white ring-1 ring-white/30 active:scale-95">
              Salir
            </button>
          </form>
        </div>
      </header>
      <NavDocente />
      <main className="mx-auto w-full max-w-3xl flex-1 px-3 pb-28 pt-4 sm:px-4 md:pb-10">{children}</main>
    </div>
  );
}
