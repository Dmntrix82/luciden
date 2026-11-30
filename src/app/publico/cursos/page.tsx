import type { Metadata } from "next";
import { CabeceraPagina } from "@/components/publico/CabeceraPagina";
import { ListaCursos } from "@/components/publico/ListaCursos";
import { IconoLibro } from "@/components/ui/IconosEducativos";
import { obtenerMapaContenido, textoDe } from "@/lib/contenido";
import { obtenerCursosPublicos } from "@/lib/cursos-publico";

export const metadata: Metadata = { title: "Cursos — Instituto LUCIDEN" };

export default async function PaginaCursos() {
  const [mapa, cursos] = await Promise.all([obtenerMapaContenido(), obtenerCursosPublicos()]);

  return (
    <>
      <CabeceraPagina
        etiqueta="Nuestra oferta"
        titulo="Cursos"
        descripcion="Toca cualquier curso para ver su detalle completo: edades, horarios, cupos, requisitos y docente."
        icono={<IconoLibro className="h-8 w-8" />}
      />
      <section className="mx-auto max-w-6xl px-4 pb-20 pt-6">
        <ListaCursos cursos={cursos} whatsapp={textoDe(mapa, "contacto", "whatsapp")} />
      </section>
    </>
  );
}
