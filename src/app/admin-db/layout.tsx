import { PanelEstructura } from "@/components/panel/PanelEstructura";
import {
  IconoCasa,
  IconoBirrete,
  IconoUsuarios,
  IconoCalendario,
  IconoLapiz,
} from "@/components/ui/IconosEducativos";

const ENLACES = [
  { href: "/admin-db", etiqueta: "Panel", exacto: true, icono: <IconoCasa className="h-4 w-4" /> },
  {
    href: "/admin-db/usuarios",
    etiqueta: "Gestión de usuarios",
    icono: <IconoUsuarios className="h-4 w-4" />,
    tambien: ["/admin-db/docentes", "/admin-db/secretarias"],
  },
  { href: "/admin-db/cursos", etiqueta: "Cursos", icono: <IconoCalendario className="h-4 w-4" /> },
  { href: "/admin-db/estudiantes", etiqueta: "Estudiantes", icono: <IconoBirrete className="h-4 w-4" />, tambien: ["/admin-db/nuevo-estudiante"] },
  { href: "/admin-db/historial", etiqueta: "Auditoría", icono: <IconoLapiz className="h-4 w-4" /> },
];

export default function LayoutAdminDB({ children }: { children: React.ReactNode }) {
  return (
    <PanelEstructura etiqueta="Base de datos" logoHref="/admin-db" enlaces={ENLACES} verPublico="admin">
      {children}
    </PanelEstructura>
  );
}
