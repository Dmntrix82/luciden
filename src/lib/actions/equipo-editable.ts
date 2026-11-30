"use server";

import { crearClienteAdmin } from "@/lib/supabase/admin";
import { permisoSitio } from "@/lib/permiso-sitio";
import { refrescarPublico } from "@/lib/refrescar-publico";

type Resultado = { error?: string; campo?: string; id?: string };

const TIPOS_IMAGEN = ["image/png", "image/jpeg", "image/webp"];
const MAXIMO_FOTO = 3 * 1024 * 1024;

const limpiar = (v: FormDataEntryValue | string | null | undefined) =>
  String(v ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .trim();

/** Cambia los datos de una persona del equipo que se muestran en la página «Nosotros». */
export async function guardarMiembroEquipo(
  id: string,
  datos: { nombre: string; cargo: string; especialidad: string; experiencia: string; biografia: string }
): Promise<Resultado> {
  const p = await permisoSitio();
  if (!p.ok) return { error: p.error };

  const nombre = limpiar(datos.nombre).replace(/\s+/g, " ");
  const cargo = limpiar(datos.cargo);
  const especialidad = limpiar(datos.especialidad);
  const biografia = limpiar(datos.biografia);
  const experienciaTxt = limpiar(datos.experiencia);

  if (nombre.length < 2 || nombre.length > 80) return { error: "Escribe el nombre (entre 2 y 80 letras).", campo: "nombre" };
  if (cargo.length > 80) return { error: "El cargo es demasiado largo.", campo: "cargo" };
  if (especialidad.length > 120) return { error: "La especialidad es demasiado larga.", campo: "especialidad" };
  if (biografia.length > 900) return { error: "La descripción es demasiado larga (máximo 900 caracteres).", campo: "biografia" };
  let experiencia: number | null = null;
  if (experienciaTxt !== "") {
    experiencia = Number(experienciaTxt);
    if (!Number.isInteger(experiencia) || experiencia < 0 || experiencia > 70) return { error: "Los años de experiencia deben ser un número entre 0 y 70.", campo: "experiencia" };
  }

  const admin = crearClienteAdmin();
  const { error } = await admin
    .from("equipo_publico")
    .update({ nombre, cargo: cargo || null, especialidad: especialidad || null, experiencia_anios: experiencia, biografia: biografia || null })
    .eq("id", id);
  if (error) return { error: "No se pudo guardar. Intenta de nuevo." };

  refrescarPublico();
  return {};
}

/** Sube la foto de una persona del equipo. */
export async function subirFotoMiembro(id: string, formData: FormData): Promise<Resultado> {
  const p = await permisoSitio();
  if (!p.ok) return { error: p.error };

  const archivo = formData.get("foto") as File | null;
  if (!archivo || archivo.size === 0) return { error: "Elige una foto." };
  if (!TIPOS_IMAGEN.includes(archivo.type)) return { error: "Usa una imagen PNG, JPG o WEBP." };
  if (archivo.size > MAXIMO_FOTO) return { error: "La foto no debe pasar de 3 MB." };

  const admin = crearClienteAdmin();
  const extension = archivo.type === "image/png" ? "png" : archivo.type === "image/webp" ? "webp" : "jpg";
  const ruta = `equipo/${id}.${extension}`;
  const { error: errorSubida } = await admin.storage.from("contenido-publico").upload(ruta, archivo, { upsert: true, contentType: archivo.type });
  if (errorSubida) return { error: "No se pudo subir la foto." };

  const { data: url } = admin.storage.from("contenido-publico").getPublicUrl(ruta);
  const { error } = await admin.from("equipo_publico").update({ foto_url: `${url.publicUrl}?v=${Date.now()}` }).eq("id", id);
  if (error) return { error: "La foto se subió pero no se pudo guardar." };

  refrescarPublico();
  return {};
}

/** Agrega una persona nueva al equipo (docente) para luego completar sus datos con el lápiz. */
export async function crearMiembroEquipo(): Promise<Resultado> {
  const p = await permisoSitio();
  if (!p.ok) return { error: p.error };

  const admin = crearClienteAdmin();
  const { data: ultimo } = await admin.from("equipo_publico").select("orden").eq("tipo", "docente").order("orden", { ascending: false }).limit(1);
  const orden = (ultimo?.[0]?.orden ?? 0) + 1;
  const { data, error } = await admin
    .from("equipo_publico")
    .insert({ tipo: "docente", nombre: "Nuevo docente", cargo: "Docente", orden, visible: true })
    .select("id")
    .single();
  if (error || !data) return { error: "No se pudo agregar. Intenta de nuevo." };

  refrescarPublico();
  return { id: data.id };
}

/** Quita a una persona de la página pública (no borra al docente del sistema). */
export async function quitarMiembroEquipo(id: string): Promise<Resultado> {
  const p = await permisoSitio();
  if (!p.ok) return { error: p.error };

  const admin = crearClienteAdmin();
  const { error } = await admin.from("equipo_publico").delete().eq("id", id);
  if (error) return { error: "No se pudo quitar. Intenta de nuevo." };

  refrescarPublico();
  return {};
}
