import type { Metadata } from "next";
import { ListaCursosDocente } from "@/components/docente/ListaCursosDocente";

export const metadata: Metadata = { title: "Mis cursos — Docente" };

export default function PaginaDocente() {
  return <ListaCursosDocente modo="asistencia" />;
}
