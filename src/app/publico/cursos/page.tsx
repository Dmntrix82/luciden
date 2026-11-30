import type { Metadata } from "next";
import { CabeceraPagina } from "@/components/publico/CabeceraPagina";
import { ListaCursos } from "@/components/publico/ListaCursos";
import { CarruselCursos } from "@/components/publico/CarruselCursos";
import { Texto } from "@/components/publico/Texto";
import { IconoLibro } from "@/components/ui/IconosEducativos";
import { obtenerMapaContenido, datoVisible } from "@/lib/contenido";
import { obtenerCursosPublicos } from "@/lib/cursos-publico";

export const metadata: Metadata = { title: "Cursos — Instituto LUCIDEN" };

export default async function PaginaCursos() {
  const [mapa, cursos] = await Promise.all([obtenerMapaContenido(), obtenerCursosPublicos()]);

  return (
    <>
      <CabeceraPagina
        etiqueta="Nuestra oferta"
        titulo="Cursos"
        descripcion={<Texto mapa={mapa} seccion="cursos_pagina" clave="descripcion" />}
        icono={<IconoLibro className="h-8 w-8" />}
      />
      <section className="pb-6 pt-2">
        <CarruselCursos cursos={cursos} whatsapp={datoVisible(mapa, "contacto", "whatsapp")} />
      </section>
      <section className="mx-auto max-w-6xl px-4 pb-20 pt-6">
        <h2 className="mb-5 text-2xl font-extrabold text-azul-oscuro sm:text-3xl">Busca el curso ideal</h2>
        <ListaCursos cursos={cursos} whatsapp={datoVisible(mapa, "contacto", "whatsapp")} />
      </section>
    </>
  );
}
