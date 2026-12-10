import type { Metadata } from "next";
import { VistaAuditoria } from "@/components/panel/VistaAuditoria";

export const metadata: Metadata = { title: "Auditoría — Admin DB" };
export const dynamic = "force-dynamic";

export default async function PaginaHistorial({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <VistaAuditoria ruta="/admin-db/historial" searchParams={await searchParams} />;
}
