import type { Metadata } from "next";
import { VistaAuditoria } from "@/components/panel/VistaAuditoria";

export const metadata: Metadata = { title: "Auditoría — Dirección" };
export const dynamic = "force-dynamic";

export default async function PaginaAuditoria({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <VistaAuditoria ruta="/admin-contenido/auditoria" searchParams={await searchParams} />;
}
