import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { Logo } from "@/components/ui/Logo";
import { TecladoAsistencia } from "@/components/panel/TecladoAsistencia";

export const metadata: Metadata = { title: "Asistencia de docentes — LUCIDEN" };

const PANEL: Record<string, string> = {
  secretaria: "/secretaria",
  admin_contenido: "/admin-contenido",
  admin_db: "/admin-db",
};

export default async function PaginaAsistencia() {
  const usuario = await obtenerUsuarioActual();
  const rol = usuario?.perfil?.rol;
  if (!usuario) redirect("/login");
  if (!rol || !PANEL[rol]) redirect("/");

  return (
    <div className="hero-fondo relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-10">
      <div className="mancha -left-24 -top-24 h-96 w-96 bg-sky-400" />
      <div className="mancha -bottom-24 -right-24 h-96 w-96 bg-amber-300/60 [animation-delay:-6s]" />
      <div className="hero-puntos pointer-events-none absolute inset-0" />
      <div className="relative flex w-full flex-col items-center gap-8">
        <Logo tamano="md" conSlogan claro />
        <TecladoAsistencia />
        <Link href={PANEL[rol]} className="text-xs text-white/50 hover:text-white/80">
          Salir de la pantalla de asistencia
        </Link>
      </div>
    </div>
  );
}
