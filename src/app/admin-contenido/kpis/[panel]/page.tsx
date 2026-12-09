import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { calcularKpis } from "@/lib/kpis";
import { PANELES, PanelKpi, type NombrePanel } from "@/components/kpis/PanelesKpi";
import { TituloPagina } from "@/components/panel/Piezas";

export const metadata: Metadata = { title: "Indicadores — Dirección" };

export default async function PaginaKpiPanel({ params, searchParams }: { params: Promise<{ panel: string }>; searchParams: Promise<{ mes?: string }> }) {
  const { panel } = await params;
  if (!Object.hasOwn(PANELES, panel) || panel === "resumen") notFound();
  const nombre = panel as NombrePanel;
  const k = await calcularKpis((await searchParams).mes);
  return (
    <>
      <TituloPagina titulo={`Indicadores: ${PANELES[nombre].titulo}`} descripcion="🟢 va bien · 🟡 cuidado · 🔴 va mal. Toca una barra para ver el detalle." />
      <PanelKpi panel={nombre} k={k} />
    </>
  );
}
