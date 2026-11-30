import { redirect } from "next/navigation";

// La pantalla principal del sistema es el inicio de sesión. El sitio público vive en /publico.
// Quien ya inició sesión es enviado a su panel por el proxy.
export default function Raiz() {
  redirect("/login");
}
