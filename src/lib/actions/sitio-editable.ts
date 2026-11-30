"use server";

import { crearClienteAdmin } from "@/lib/supabase/admin";
import { permisoSitio } from "@/lib/permiso-sitio";
import { refrescarPublico } from "@/lib/refrescar-publico";
import { CLAVES_CON_INTERRUPTOR, campoEditable, type TipoCampo } from "@/lib/contenido-config";

type Resultado = { error?: string; campo?: string };

const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Limpia y valida un valor según el tipo de campo. Devuelve el valor limpio o un mensaje de error. */
function validar(tipo: TipoCampo | undefined, bruto: string, multilinea: boolean): { valor: string } | { error: string } {
  // Se quitan caracteres de control; los saltos de línea solo se permiten en textos largos
  let valor = bruto.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim();
  if (!multilinea) valor = valor.replace(/\s*[\r\n]+\s*/g, " ");
  if (valor === "") return { valor: "" }; // vacío = volver al texto original (o dejar sin dato)

  switch (tipo) {
    case "numero":
      if (!/^\d{1,7}$/.test(valor.replace(/[.\s]/g, ""))) return { error: "Escribe solo un número (por ejemplo 1500)." };
      return { valor: valor.replace(/[.\s]/g, "") };
    case "enlace": {
      if (valor.length > 500) return { error: "El enlace es demasiado largo." };
      let url: URL;
      try {
        url = new URL(valor);
      } catch {
        return { error: "Escribe el enlace completo, empezando con https://" };
      }
      if (!["http:", "https:"].includes(url.protocol)) return { error: "El enlace debe empezar con https://" };
      return { valor: url.toString() };
    }
    case "telefono":
      if (!/^[0-9 +()\-]{5,20}$/.test(valor)) return { error: "Escribe solo números (por ejemplo 78716424)." };
      return { valor };
    case "correo":
      if (valor.length > 254 || !REGEX_CORREO.test(valor)) return { error: "El correo no parece válido." };
      return { valor };
    case "ubicacion":
      if (valor.length > 120) return { error: "Es demasiado largo." };
      return { valor };
    default:
      if (valor.length > (multilinea ? 1500 : 300)) return { error: `Es demasiado largo (máximo ${multilinea ? 1500 : 300} caracteres).` };
      return { valor };
  }
}

/**
 * Guarda uno o varios textos del sitio público. Solo se aceptan campos de la lista oficial
 * (no se puede escribir en claves inventadas) y se validan según su tipo.
 */
export async function guardarCamposSitio(seccion: string, cambios: { clave: string; valor: string }[]): Promise<Resultado> {
  const p = await permisoSitio();
  if (!p.ok) return { error: p.error };
  if (!Array.isArray(cambios) || cambios.length === 0 || cambios.length > 20) return { error: "Nada que guardar." };

  const filas: { seccion: string; clave: string; tipo: "texto"; valor: string }[] = [];
  for (const c of cambios) {
    const campo = campoEditable(seccion, c.clave);
    if (!campo) return { error: "Ese dato no se puede editar." };
    const r = validar(campo.tipo, String(c.valor ?? ""), !!campo.multilinea);
    if ("error" in r) return { error: r.error, campo: c.clave };
    filas.push({ seccion, clave: c.clave, tipo: "texto", valor: r.valor });
  }

  const admin = crearClienteAdmin();
  const { error } = await admin.from("contenido_pagina").upsert(filas, { onConflict: "seccion,clave" });
  if (error) return { error: "No se pudo guardar. Intenta de nuevo." };

  refrescarPublico();
  return {};
}

/** Muestra u oculta un dato de contacto en la página pública (por ejemplo, ocultar Instagram). */
export async function cambiarVisibilidadSitio(seccion: string, clave: string, visible: boolean): Promise<Resultado> {
  const p = await permisoSitio();
  if (!p.ok) return { error: p.error };
  if (!CLAVES_CON_INTERRUPTOR[seccion]?.includes(clave)) return { error: "Ese dato no se puede ocultar." };

  const admin = crearClienteAdmin();
  const { error } = await admin
    .from("contenido_pagina")
    .upsert(
      { seccion, clave: `${clave}_activo`, tipo: "texto", valor: visible ? "1" : "0" },
      { onConflict: "seccion,clave" }
    );
  if (error) return { error: "No se pudo cambiar. Intenta de nuevo." };

  refrescarPublico();
  return {};
}
