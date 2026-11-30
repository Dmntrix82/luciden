import { PanelEstructura } from "@/components/panel/PanelEstructura";
import {
  IconoCasa,
  IconoBirrete,
  IconoLibro,
  IconoUsuarios,
  IconoCalendario,
  IconoLapiz,
  IconoEstrella,
} from "@/components/ui/IconosEducativos";

const ENLACES = [
  { href: "/admin-db", etiqueta: "Panel", exacto: true, icono: <IconoCasa className="h-4 w-4" /> },
  { href: "/admin-db/docentes", etiqueta: "Docentes", icono: <IconoLibro className="h-4 w-4" /> },
  { href: "/admin-db/cursos", etiqueta: "Cursos", icono: <IconoCalendario className="h-4 w-4" /> },
  { href: "/admin-db/estudiantes", etiqueta: "Estudiantes", icono: <IconoBirrete className="h-4 w-4" /> },
  { href: "/admin-db/secretarias", etiqueta: "Secretaría", icono: <IconoUsuarios className="h-4 w-4" /> },
  { href: "/admin-db/usuarios", etiqueta: "Roles", icono: <IconoEstrella className="h-4 w-4" /> },
  { href: "/admin-db/historial", etiqueta: "Historial", icono: <IconoLapiz className="h-4 w-4" /> },
];

export default function LayoutAdminDB({ children }: { children: React.ReactNode }) {
  return (
    <PanelEstructura etiqueta="Base de datos" logoHref="/admin-db" enlaces={ENLACES} verPublico="admin">
      {children}
    </PanelEstructura>
  );
}
