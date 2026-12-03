import type { Metadata } from "next";
import Link from "next/link";
import { FormularioSecretaria } from "@/components/admin/FormularioSecretaria";
import { TituloPagina } from "@/components/panel/Piezas";
import { crearSecretaria } from "@/lib/actions/secretarias";

export const metadata: Metadata = { title: "Nueva secretaria — Dirección" };

export default function PaginaNuevaSecretaria() {
  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin-contenido/secretarias" className="text-sm font-bold text-azul-brillante hover:underline">
        ← Volver a secretarias
      </Link>
      <TituloPagina titulo="Nueva cuenta de secretaria" descripcion="El usuario y la contraseña se crean solos; al guardar podrás copiarlos." />
      <div className="rounded-3xl bg-white p-6 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100">
        <FormularioSecretaria accion={crearSecretaria} textoBoton="Crear cuenta de secretaria" />
      </div>
    </div>
  );
}
