import { PanelEstructura } from "@/components/panel/PanelEstructura";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { LayoutDireccion } from "@/components/panel/LayoutDireccion";
import {
  IconoBirrete,
  IconoBolsa,
  IconoCalendario,
  IconoCasa,
  IconoLibro,
} from "@/components/ui/IconosEducativos";

export default async function LayoutSecretaria({ children }: { children: React.ReactNode }) {
  // La dirección ve estas pantallas con su propio menú
  const usuario = await obtenerUsuarioActual();
  if (usuario?.perfil?.rol === "admin_contenido") return <LayoutDireccion>{children}</LayoutDireccion>;

  const supabase = await crearClienteServidor();
  const { count } = await supabase
    .from("solicitudes_material")
    .select("id", { count: "exact", head: true })
    .eq("estado", "pendiente");

  const enlaces = [
    { href: "/secretaria", etiqueta: "Inicio", ayuda: "Lo más importante de hoy.", exacto: true, icono: <IconoCasa className="h-4 w-4" /> },
    { href: "/secretaria/estudiantes", etiqueta: "Estudiantes", ayuda: "Inscribir, buscar y cobrar a los estudiantes.", icono: <IconoBirrete className="h-4 w-4" /> },
    { href: "/secretaria/cursos", etiqueta: "Cursos", ayuda: "Los cursos y sus listas de asistencia.", icono: <IconoCalendario className="h-4 w-4" /> },
    { href: "/secretaria/docentes", etiqueta: "Docentes", ayuda: "Datos de los docentes, su código y su asistencia.", icono: <IconoLibro className="h-4 w-4" /> },
    { href: "/secretaria/pagos-docentes", etiqueta: "Pagos a docentes", ayuda: "Horas trabajadas, tarifa y total a pagar a cada docente cada mes.", icono: <IconoLibro className="h-4 w-4" /> },
    { href: "/secretaria/planificacion", etiqueta: "Planificación de Horarios", ayuda: "Armar horarios acomodando fichas, como un rompecabezas.", icono: <IconoCalendario className="h-4 w-4" /> },
    {
      href: "/secretaria/solicitudes",
      etiqueta: "Solicitudes", ayuda: "Lo que piden los docentes. El número rojo son los pendientes.",
      icono: <IconoBolsa className="h-4 w-4" />,
      insignia: count ?? 0,
    },
  ];

  return (
    <PanelEstructura etiqueta="Secretaría" logoHref="/secretaria" enlaces={enlaces} verPublico="secretaria">
      {children}
    </PanelEstructura>
  );
}
