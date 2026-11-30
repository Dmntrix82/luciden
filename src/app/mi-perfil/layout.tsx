import Link from "next/link";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { cerrarSesion } from "@/lib/actions/auth";
import { Boton } from "@/components/ui/Boton";
import { Logo } from "@/components/ui/Logo";
import type { Rol } from "@/types/database";

function panelDeInicio(rol: Rol | undefined) {
  if (rol === "admin_db") return "/admin-db";
  if (rol === "admin_contenido") return "/admin-contenido";
  if (rol === "docente") return "/docente";
  if (rol === "secretaria") return "/secretaria";
  return "/cliente";
}

export default async function LayoutMiPerfil({ children }: { children: React.ReactNode }) {
  const usuario = await obtenerUsuarioActual();
  const volverA = panelDeInicio(usuario?.perfil?.rol);

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-sky-50 via-slate-50 to-slate-100">
      <header className="hero-fondo relative overflow-hidden shadow-xl shadow-azul-oscuro/20">
        <div className="hero-puntos pointer-events-none absolute inset-0 opacity-70" />
        <div className="mancha -right-10 -top-24 h-56 w-56 bg-sky-400" />
        <div className="relative mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4">
          <Link href={volverA} className="transition-transform hover:scale-[1.02]">
            <Logo tamano="sm" claro />
          </Link>
          <div className="flex items-center gap-1">
            <Link
              href={volverA}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-300 px-3.5 py-2 text-sm font-extrabold text-azul-oscuro shadow-md transition-all hover:-translate-y-0.5 active:scale-95"
            >
              <span aria-hidden>←</span> Volver a mi panel
            </Link>
            <form action={cerrarSesion}>
              <Boton type="submit" variante="fantasma" className="!text-white hover:!bg-white/15">
                Cerrar sesión
              </Boton>
            </form>
          </div>
        </div>
      </header>
      <main className="entrada mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
