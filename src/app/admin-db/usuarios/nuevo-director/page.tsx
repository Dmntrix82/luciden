import type { Metadata } from "next";
import Link from "next/link";
import { FormularioDirector } from "@/components/admin/FormularioDirector";
import { TituloPagina } from "@/components/panel/Piezas";

export const metadata: Metadata = { title: "Nuevo director — Administración" };

export default function PaginaNuevoDirector() {
  return (
    <div className="flex flex-col gap-2">
      <Link href="/admin-db/usuarios" className="text-sm font-bold text-azul-brillante hover:underline">
        ← Volver a gestión de usuarios
      </Link>
      <TituloPagina titulo="Crear director o directora" descripcion="Tendrá acceso al panel de dirección: cobranza, indicadores, docentes y sitio web." />
      <div className="rounded-3xl border border-white bg-white/90 p-6 shadow-lg shadow-azul-medio/10">
        <FormularioDirector />
      </div>
    </div>
  );
}
