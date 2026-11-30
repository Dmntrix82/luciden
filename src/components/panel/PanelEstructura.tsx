import Link from "next/link";
import { cerrarSesion } from "@/lib/actions/auth";
import { Boton } from "@/components/ui/Boton";
import { Logo } from "@/components/ui/Logo";
import { IconoGlobo } from "@/components/ui/IconosEducativos";
import { PanelNav, type EnlacePanel } from "@/components/admin/PanelNav";

/** Marco común de los paneles: cabecera con degradado, navegación en píldoras y contenido animado. */
export function PanelEstructura({
  etiqueta,
  logoHref = "/",
  enlaces,
  verPublico,
  children,
}: {
  etiqueta: string;
  logoHref?: string;
  enlaces: EnlacePanel[];
  /** Si se indica, muestra el botón "Ver página pública" con flecha de regreso a este panel. */
  verPublico?: "secretaria" | "direccion" | "admin";
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-sky-50 via-slate-50 to-slate-100">
      <header className="hero-fondo relative overflow-hidden shadow-xl shadow-azul-oscuro/20">
        <div className="hero-puntos pointer-events-none absolute inset-0 opacity-70" />
        <div className="mancha -right-10 -top-24 h-56 w-56 bg-sky-400" />
        <div className="relative mx-auto max-w-6xl px-4 pt-4">
          <div className="flex items-center justify-between pb-3">
            <Link href={logoHref} className="flex items-center gap-3 transition-transform hover:scale-[1.02]">
              <Logo tamano="sm" claro />
              <span className="hidden rounded-full bg-amber-300 px-2.5 py-0.5 text-xs font-bold text-azul-oscuro sm:inline">
                {etiqueta}
              </span>
            </Link>
            <div className="flex items-center gap-1">
              {verPublico && (
                <Link
                  href={`/publico?volver=${verPublico}`}
                  className="mr-1 inline-flex items-center gap-1.5 rounded-xl bg-amber-300 px-3 py-2 text-sm font-bold text-azul-oscuro shadow-md transition-all hover:-translate-y-0.5 active:scale-95"
                >
                  <IconoGlobo className="h-4 w-4" />
                  <span className="hidden sm:inline">Ver página pública</span>
                  <span className="sm:hidden">Pública</span>
                </Link>
              )}
              <Link href="/mi-perfil">
                <Boton variante="fantasma" className="!text-white hover:!bg-white/15">
                  Mi perfil
                </Boton>
              </Link>
              <form action={cerrarSesion}>
                <Boton type="submit" variante="fantasma" className="!text-white hover:!bg-white/15">
                  Cerrar sesión
                </Boton>
              </form>
            </div>
          </div>
          <PanelNav enlaces={enlaces} />
        </div>
      </header>
      <main className="entrada mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
