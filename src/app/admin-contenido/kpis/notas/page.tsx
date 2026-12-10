import type { Metadata } from "next";
import { cargarPanoramaNotas } from "@/lib/notas-global";
import { RendimientoAcademico } from "@/components/kpis/RendimientoAcademico";
import { TituloPagina } from "@/components/panel/Piezas";

export const metadata: Metadata = { title: "Rendimiento académico — Dirección" };
export const dynamic = "force-dynamic";

export default async function PaginaKpiNotas() {
  const panorama = await cargarPanoramaNotas();
  return (
    <>
      <TituloPagina titulo="Indicadores: Notas y rendimiento" descripcion="Qué docentes y cursos van mejor, y dónde hay más reprobados o abandono, según las notas que ponen los docentes." />
      {panorama ? <RendimientoAcademico panorama={panorama} /> : <p className="text-gray-500">No tienes permiso para ver las calificaciones.</p>}
    </>
  );
}
