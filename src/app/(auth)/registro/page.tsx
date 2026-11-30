import { redirect } from "next/navigation";

/** Ya no hay registro público: las cuentas las crean la secretaría o la dirección. */
export default function PaginaRegistro() {
  redirect("/login");
}
