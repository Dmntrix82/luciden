import type { Metadata } from "next";
import { PaginaHistorialPlanificacion } from "@/components/planificacion/PaginasPlanificacion";

export const metadata: Metadata = { title: "Planificación de horarios — Dirección" };

export default function Pagina() {
  return <PaginaHistorialPlanificacion base="/admin-contenido/planificacion" />;
}
