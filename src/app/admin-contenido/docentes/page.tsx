import { redirect } from "next/navigation";

/** «Pagos a docentes» ahora es una sola pantalla compartida con la secretaría. */
export default function PaginaDocentesDirectora() {
  redirect("/secretaria/pagos-docentes");
}
