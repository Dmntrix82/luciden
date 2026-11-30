import { PanelEstructura } from "@/components/panel/PanelEstructura";
import {
  IconoCalendario,
  IconoCasa,
  IconoDinero,
  IconoBirrete,
  IconoLibro,
  IconoUsuarios,
  IconoGrafico,
  IconoGlobo,
} from "@/components/ui/IconosEducativos";

const ENLACES = [
  { href: "/admin-contenido", etiqueta: "Panel", exacto: true, icono: <IconoCasa className="h-4 w-4" /> },
  { href: "/admin-contenido/cobranza", etiqueta: "Cobranza", icono: <IconoDinero className="h-4 w-4" /> },
  { href: "/admin-contenido/estudiantes", etiqueta: "Estudiantes", icono: <IconoBirrete className="h-4 w-4" /> },
  { href: "/admin-contenido/docentes", etiqueta: "Docentes", icono: <IconoLibro className="h-4 w-4" /> },
  { href: "/admin-contenido/planificacion", etiqueta: "Planificación de Horarios", icono: <IconoCalendario className="h-4 w-4" /> },
  { href: "/admin-contenido/secretarias", etiqueta: "Secretaría", icono: <IconoUsuarios className="h-4 w-4" /> },
  { href: "/admin-contenido/reportes", etiqueta: "Indicadores", icono: <IconoGrafico className="h-4 w-4" /> },
  {
    href: "/admin-contenido/sitio",
    etiqueta: "Sitio web",
    icono: <IconoGlobo className="h-4 w-4" />,
    tambien: [
      "/admin-contenido/textos",
      "/admin-contenido/imagenes",
      "/admin-contenido/tipografia",
      "/admin-contenido/cursos",
    ],
  },
];

export default function LayoutAdminContenido({ children }: { children: React.ReactNode }) {
  return (
    <PanelEstructura etiqueta="Dirección" logoHref="/admin-contenido" enlaces={ENLACES} verPublico="direccion">
      {children}
    </PanelEstructura>
  );
}
