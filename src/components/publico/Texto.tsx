import type { ElementType, ReactNode } from "react";
import { campoEditable } from "@/lib/contenido-config";
import { textoDe, type MapaContenido } from "@/lib/contenido-helpers";
import { TextoEditable } from "@/components/publico/EdicionSitio";

/**
 * Texto de la página pública que la secretaría o la dirección pueden cambiar con el lápiz.
 * Busca el valor guardado y, si no hay, usa el texto original definido en contenido-config.
 */
export function Texto({
  mapa,
  seccion,
  clave,
  as,
  className,
  children,
}: {
  mapa: MapaContenido;
  seccion: string;
  clave: string;
  as?: ElementType;
  className?: string;
  children?: ReactNode;
}) {
  const campo = campoEditable(seccion, clave);
  const valor = textoDe(mapa, seccion, clave);
  return (
    <TextoEditable
      seccion={seccion}
      clave={clave}
      valor={valor}
      etiqueta={campo?.etiqueta ?? clave}
      original={campo?.porDefecto}
      tipo={campo?.tipo}
      multilinea={campo?.multilinea}
      as={as}
      className={className}
    >
      {children}
    </TextoEditable>
  );
}
