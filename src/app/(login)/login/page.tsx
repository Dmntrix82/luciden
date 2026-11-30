import type { Metadata } from "next";
import { FormularioLogin } from "@/components/auth/FormularioLogin";

export const metadata: Metadata = { title: "Iniciar sesión — Instituto LUCIDEN" };

export default function PaginaLogin() {
  return <FormularioLogin />;
}
