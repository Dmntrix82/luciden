import Link from "next/link";
import { AjusteTolerancia } from "@/components/panel/AjusteTolerancia";
import { toleranciaActual } from "@/lib/tolerancia";
import type { Metadata } from "next";
import { Suspense } from "react";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { hoyBolivia } from "@/lib/bolivia";
import { Logo } from "@/components/ui/Logo";
import { TecladoAsistencia } from "@/components/panel/TecladoAsistencia";
import { PanelMarcasHoy, type MarcaHoy } from "@/components/panel/PanelMarcasHoy";
import { BarraVolverPanel } from "@/components/publico/BarraVolverPanel";

export const metadata: Metadata = {
  title: "Asistencia de docentes — LUCIDEN",
  robots: { index: false, follow: false },
};

// Siempre al día: la lista de marcas cambia con cada docente que marca
export const dynamic = "force-dynamic";

const ROLES_PERSONAL: Record<string, string> = {
  secretaria: "secretaría",
  admin_contenido: "dirección",
  admin_db: "administración",
};

/**
 * Pantalla de la tablet. Es PÚBLICA: no necesita iniciar sesión, para que la tablet esté siempre lista.
 * Solo si quien la abre es secretaría o dirección (con sesión) ve además la lista de marcas de hoy para
 * corregir errores, y la flecha para volver a su panel (que aparece al entrar desde su panel).
 */
export default async function PaginaAsistencia() {
  const usuario = await obtenerUsuarioActual();
  const rol = usuario?.perfil?.rol;
  const esPersonal = !!usuario?.perfil?.activo && !!rol && rol in ROLES_PERSONAL;

  const tolerancia = esPersonal ? await toleranciaActual() : 0;
  let marcas: MarcaHoy[] = [];
  if (esPersonal) {
    const supabase = await crearClienteServidor();
    const { data } = await supabase
      .from("asistencia_docentes")
      .select("id, hora_llegada, hora_salida, origen, docentes(nombres)")
      .eq("fecha", hoyBolivia())
      .order("hora_llegada", { ascending: false });
    marcas = ((data ?? []) as unknown as {
      id: string;
      hora_llegada: string;
      hora_salida: string | null;
      origen: "codigo" | "manual";
      docentes: { nombres: string } | null;
    }[]).map((m) => ({
      id: m.id,
      nombre: m.docentes?.nombres ?? "Docente",
      entrada: m.hora_llegada,
      salida: m.hora_salida,
      origen: m.origen,
    }));
  }

  return (
    <div className={`flex flex-col ${esPersonal ? "min-h-dvh" : "h-dvh overflow-hidden overscroll-none"}`}>
      <Suspense fallback={null}>
        <BarraVolverPanel />
      </Suspense>
      {/* El docente que entra desde su celular puede volver; la tablet sin sesión no muestra nada */}
      {!!usuario?.perfil?.activo && rol === "docente" && (
        <Link href="/docente" className="absolute left-3 top-3 z-30 rounded-xl bg-amber-300 px-3.5 py-2 text-sm font-extrabold text-azul-oscuro shadow-md active:scale-95">
          ← Mis cursos
        </Link>
      )}
      <div className={`hero-fondo relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 ${esPersonal ? "py-10" : "min-h-0 py-[clamp(0.5rem,3dvh,2.5rem)]"}`}>
        <div className="mancha -left-24 -top-24 h-96 w-96 bg-sky-400" />
        <div className="mancha -bottom-24 -right-24 h-96 w-96 bg-amber-300/60 [animation-delay:-6s]" />
        <div className="hero-puntos pointer-events-none absolute inset-0" />
        <div className="relative flex w-full flex-col items-center gap-[clamp(0.5rem,3dvh,2rem)]">
          <div className="[@media(max-height:560px)]:hidden">
            <Logo tamano="md" conSlogan claro />
          </div>
          <TecladoAsistencia />
          {esPersonal && (
            <div className="w-full max-w-md">
              <AjusteTolerancia actual={tolerancia} />
            </div>
          )}
          {esPersonal && <PanelMarcasHoy marcas={marcas} quien={ROLES_PERSONAL[rol!]} />}
        </div>
      </div>
    </div>
  );
}
