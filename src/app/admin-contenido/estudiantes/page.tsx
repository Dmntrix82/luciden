import { redirect } from "next/navigation";

/** La dirección usa la misma pantalla de estudiantes que la secretaría (se conserva la dirección antigua). */
export default function PaginaEstudiantesDireccion() {
  redirect("/secretaria/estudiantes");
}
