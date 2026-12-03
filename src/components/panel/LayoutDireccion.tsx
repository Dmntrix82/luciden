import { PanelEstructura } from "@/components/panel/PanelEstructura";
import { crearClienteServidor } from "@/lib/supabase/server";
import {
  IconoBirrete,
  IconoBolsa,
  IconoCalendario,
  IconoCasa,
  IconoDinero,
  IconoGlobo,
  IconoGrafico,
  IconoLibro,
  IconoUsuarios,
} from "@/components/ui/IconosEducativos";

/**
 * Menú de la dirección. Incluye las mismas pantallas de la secretaria (bajo /secretaria)
 * más lo propio de dirección, así no cambia de menú al moverse entre ellas.
 */
export async function LayoutDireccion({ children }: { children: React.ReactNode }) {
  const supabase = await crearClienteServidor();
  const { count } = await supabase.from("solicitudes_material").select("id", { count: "exact", head: true }).eq("estado", "pendiente");

  const enlaces = [
    { href: "/admin-contenido", etiqueta: "Panel", exacto: true, icono: <IconoCasa className="h-4 w-4" /> },
    { href: "/secretaria/estudiantes", etiqueta: "Estudiantes", icono: <IconoBirrete className="h-4 w-4" />, tambien: ["/admin-contenido/estudiantes"] },
    { href: "/secretaria/cursos", etiqueta: "Cursos", icono: <IconoCalendario className="h-4 w-4" /> },
    { href: "/secretaria/docentes", etiqueta: "Docentes", icono: <IconoLibro className="h-4 w-4" /> },
    { href: "/admin-contenido/planificacion", etiqueta: "Planificación de Horarios", icono: <IconoCalendario className="h-4 w-4" />, tambien: ["/secretaria/planificacion"] },
    { href: "/secretaria/solicitudes", etiqueta: "Solicitudes", icono: <IconoBolsa className="h-4 w-4" />, insignia: count ?? 0 },
    { href: "/admin-contenido/secretarias", etiqueta: "Secretarias", icono: <IconoUsuarios className="h-4 w-4" /> },
    { href: "/admin-contenido/cobranza", etiqueta: "Cobranza", icono: <IconoDinero className="h-4 w-4" /> },
    { href: "/admin-contenido/docentes", etiqueta: "Sueldos y desempeño", icono: <IconoDinero className="h-4 w-4" /> },
    { href: "/admin-contenido/reportes", etiqueta: "Indicadores", icono: <IconoGrafico className="h-4 w-4" /> },
    {
      href: "/admin-contenido/sitio",
      etiqueta: "Sitio web",
      icono: <IconoGlobo className="h-4 w-4" />,
      tambien: ["/admin-contenido/textos", "/admin-contenido/imagenes", "/admin-contenido/tipografia", "/admin-contenido/cursos"],
    },
  ];

  return (
    <PanelEstructura etiqueta="Dirección" logoHref="/admin-contenido" enlaces={enlaces} verPublico="direccion">
      {children}
    </PanelEstructura>
  );
}
