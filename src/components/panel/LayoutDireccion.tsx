import { PanelEstructura } from "@/components/panel/PanelEstructura";
import type { EnlacePanel } from "@/components/admin/PanelNav";
import { crearClienteServidor } from "@/lib/supabase/server";
import { IconoBolsa, IconoCalendario, IconoCasa, IconoDinero, IconoGrafico, IconoSello, IconoUsuarios } from "@/components/ui/IconosEducativos";

/**
 * Menú de la dirección, agrupado en pocos botones con nombres sencillos. Incluye las mismas pantallas
 * de la secretaria (bajo /secretaria), así no cambia de menú al moverse entre ellas.
 */
export async function LayoutDireccion({ children }: { children: React.ReactNode }) {
  const supabase = await crearClienteServidor();
  const { count } = await supabase.from("solicitudes_material").select("id", { count: "exact", head: true }).eq("estado", "pendiente");

  const enlaces: EnlacePanel[] = [
    { href: "/admin-contenido", etiqueta: "Inicio", ayuda: "Lo más importante de hoy: quién debe pagar y quién marcó asistencia.", exacto: true, icono: <IconoCasa className="h-5 w-5" /> },
    {
      href: "#personas",
      etiqueta: "Personas",
      icono: <IconoUsuarios className="h-5 w-5" />,
      opciones: [
        { href: "/secretaria/estudiantes", etiqueta: "Estudiantes", detalle: "Inscribir, buscar y ver sus datos", icono: "🎓" },
        { href: "/secretaria/docentes", etiqueta: "Docentes", detalle: "Sus datos, códigos y asistencia", icono: "👩‍🏫" },
        { href: "/admin-contenido/secretarias", etiqueta: "Secretarias", detalle: "Crear cuentas y ver documentos", icono: "🗂️" },
      ],
    },
    {
      href: "#cursos",
      etiqueta: "Cursos y horarios",
      icono: <IconoCalendario className="h-5 w-5" />,
      opciones: [
        { href: "/secretaria/cursos", etiqueta: "Cursos actuales", detalle: "Ver cursos y listas de asistencia", icono: "📚" },
        { href: "/admin-contenido/planificacion", etiqueta: "Armar horarios", detalle: "Planificador tipo rompecabezas", icono: "🧩", tambien: ["/secretaria/planificacion"] },
      ],
    },
    { href: "/secretaria/solicitudes", etiqueta: "Pedidos", ayuda: "Lo que piden los docentes (marcadores, hojas…). El número rojo son los que faltan atender.", icono: <IconoBolsa className="h-5 w-5" />, insignia: count ?? 0 },
    {
      href: "#dinero",
      etiqueta: "Dinero",
      icono: <IconoDinero className="h-5 w-5" />,
      opciones: [
        { href: "/admin-contenido/cobranza", etiqueta: "Cobros a estudiantes", detalle: "Quién pagó y quién debe", icono: "💵" },
        { href: "/secretaria/pagos-docentes", etiqueta: "Pagos a docentes", detalle: "Horas, tarifas y total a pagar", icono: "🧾" },
      ],
    },
    {
      href: "#kpis",
      etiqueta: "KPIs (indicadores)",
      icono: <IconoGrafico className="h-5 w-5" />,
      opciones: [
        { href: "/admin-contenido/kpis", exacto: true, etiqueta: "Resumen y decisiones", detalle: "Lo más importante de un vistazo", icono: "⭐" },
        { href: "/admin-contenido/kpis/estudiantes", etiqueta: "De estudiantes", detalle: "Notas, faltas y abandono", icono: "🎓" },
        { href: "/admin-contenido/kpis/docentes", etiqueta: "De docentes", detalle: "Puntualidad y tiempo extra", icono: "⏰", tambien: ["/admin-contenido/kpis/docente"] },
        { href: "/admin-contenido/kpis/cursos", etiqueta: "De cursos", detalle: "Cuál rinde y cuál ingresa más", icono: "📚" },
        { href: "/admin-contenido/kpis/notas", etiqueta: "De notas", detalle: "Aprobados, reprobados y abandono", icono: "📊" },
        { href: "/admin-contenido/kpis/finanzas", etiqueta: "De dinero", detalle: "¿Nos fue bien o mal?", icono: "💰" },
      ],
    },
    { href: "/admin-contenido/auditoria", etiqueta: "Auditoría", ayuda: "Registro de todo lo que se hace en el sistema: quién, qué y cuándo (ingresos, cambios, contraseñas…).", icono: <IconoSello className="h-5 w-5" /> },
  ];

  return (
    <PanelEstructura etiqueta="Dirección" logoHref="/admin-contenido" enlaces={enlaces} verPublico="direccion">
      {children}
    </PanelEstructura>
  );
}
