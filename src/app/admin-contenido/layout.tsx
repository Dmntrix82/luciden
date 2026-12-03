import { LayoutDireccion } from "@/components/panel/LayoutDireccion";

export default function LayoutAdminContenido({ children }: { children: React.ReactNode }) {
  return <LayoutDireccion>{children}</LayoutDireccion>;
}
