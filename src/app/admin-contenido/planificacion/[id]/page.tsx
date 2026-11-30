import type { Metadata } from "next";
import { PaginaEditorPlanificacion } from "@/components/planificacion/PaginasPlanificacion";

export const metadata: Metadata = { title: "Editor de horarios — Dirección" };

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PaginaEditorPlanificacion id={id} base="/admin-contenido/planificacion" />;
}
