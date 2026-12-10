import type { Metadata } from "next";
import { ListaCursosDocente } from "@/components/docente/ListaCursosDocente";

export const metadata: Metadata = { title: "Notas — Docente" };

/** Lista de cursos del docente; al tocar uno se abre directamente su pestaña de notas. */
export default function PaginaNotasDocente() {
  return <ListaCursosDocente modo="notas" />;
}
