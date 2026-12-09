import type { Metadata } from "next";
import { calcularKpis } from "@/lib/kpis";
import { PanelKpi } from "@/components/kpis/PanelesKpi";
import { TituloPagina } from "@/components/panel/Piezas";

export const metadata: Metadata = { title: "Indicadores — Dirección" };

export default async function PaginaKpis({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const k = await calcularKpis((await searchParams).mes);
  return (
    <>
      <TituloPagina titulo="Indicadores (KPIs)" descripcion="🟢 va bien · 🟡 cuidado · 🔴 va mal. Toca un indicador o un nombre para ver el detalle." />
      <PanelKpi panel="resumen" k={k} />
    </>
  );
}
