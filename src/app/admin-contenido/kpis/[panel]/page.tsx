import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { calcularKpis } from "@/lib/kpis";
import { PANELES, PanelKpi, type NombrePanel } from "@/components/kpis/PanelesKpi";
import { cargarPanoramaNotas } from "@/lib/notas-global";
import { RendimientoAcademico } from "@/components/kpis/RendimientoAcademico";
import { TituloPagina } from "@/components/panel/Piezas";

export const metadata: Metadata = { title: "Indicadores — Dirección" };

export default async function PaginaKpiPanel({ params, searchParams }: { params: Promise<{ panel: string }>; searchParams: Promise<{ mes?: string }> }) {
  const { panel } = await params;
  if (!Object.hasOwn(PANELES, panel) || panel === "resumen") notFound();
  const nombre = panel as NombrePanel;
  const k = await calcularKpis((await searchParams).mes);
  const panorama = nombre === "docentes" || nombre === "cursos" || nombre === "estudiantes" ? await cargarPanoramaNotas() : null;
  return (
    <>
      <TituloPagina titulo={`Indicadores: ${PANELES[nombre].titulo}`} descripcion="🟢 va bien · 🟡 cuidado · 🔴 va mal. Toca una barra para ver el detalle." />
      <PanelKpi panel={nombre} k={k} />
      {panorama && (
        <div className="mt-6">
          <h2 className="mb-3 text-lg font-extrabold text-azul-oscuro">📊 Calificaciones</h2>
          <RendimientoAcademico panorama={panorama} enfoque={nombre === "docentes" ? "docentes" : nombre === "cursos" ? "cursos" : "todo"} />
        </div>
      )}
    </>
  );
}
