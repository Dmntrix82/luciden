import { revalidatePath, updateTag } from "next/cache";

/** Invalida la caché de la web pública (textos, cursos y cupos). Solo desde Server Actions. */
export function refrescarPublico() {
  updateTag("contenido");
  updateTag("cursos");
  updateTag("equipo");
  revalidatePath("/publico", "layout");
}
