import type { Metadata } from "next";
import Link from "next/link";
import { crearClienteServidor } from "@/lib/supabase/server";
import { hoyBolivia } from "@/lib/bolivia";
import { inscribirEstudiante } from "@/lib/actions/secretaria";
import { FormularioInscripcion } from "@/components/panel/FormularioInscripcion";
import { TituloPagina } from "@/components/panel/Piezas";

export const metadata: Metadata = { title: "Nuevo estudiante — Administración" };

export default async function PaginaNuevoEstudiante() {
  const supabase = await crearClienteServidor();
  const { data: cursos } = await supabase
    .from("cursos")
    .select("id, nombre, precio_mensual")
    .eq("activo", true)
    .order("nombre");

  return (
    <div className="flex flex-col gap-2">
      <Link href="/admin-db/usuarios" className="text-sm font-bold text-azul-brillante hover:underline">
        ← Volver a gestión de usuarios
      </Link>
      <TituloPagina titulo="Registrar estudiante" descripcion="Es una ficha de matrícula: los estudiantes no tienen cuenta de acceso." />
      <FormularioInscripcion
        accion={inscribirEstudiante}
        cursos={cursos ?? []}
        hoy={hoyBolivia()}
        textoBoton="✔ Registrar estudiante"
        volver="/admin-db/usuarios"
      />
    </div>
  );
}
