import { unstable_cache } from "next/cache";
import { crearClientePublico } from "@/lib/supabase/publico";
import type { MapaContenido } from "@/lib/contenido-helpers";

/** Textos, colores e imágenes del sitio. En caché (1 min) y se refresca al guardar cambios. */
export const obtenerMapaContenido = unstable_cache(
  async (): Promise<MapaContenido> => {
    const supabase = crearClientePublico();
    const { data } = await supabase.from("contenido_pagina").select("seccion, clave, valor");

    const mapa: MapaContenido = {};
    for (const fila of data ?? []) {
      if (!mapa[fila.seccion]) mapa[fila.seccion] = {};
      mapa[fila.seccion][fila.clave] = fila.valor ?? "";
    }
    return mapa;
  },
  ["mapa-contenido"],
  { tags: ["contenido"], revalidate: 60 }
);

export type { MapaContenido } from "@/lib/contenido-helpers";
export { textoDe, colorDe, imagenDe, visibleDe, datoVisible } from "@/lib/contenido-helpers";
