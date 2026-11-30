"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/server";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import type { EstadoFormulario } from "@/lib/actions/auth";

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REGEX_USUARIO = /^[a-zA-Z0-9_]{3,30}$/;

function leerDatosDocente(formData: FormData) {
  return {
    nombres: String(formData.get("nombres") ?? "").trim(),
    direccion: String(formData.get("direccion") ?? "").trim() || null,
    carnet_identidad: String(formData.get("carnet_identidad") ?? "").trim() || null,
    celular: String(formData.get("celular") ?? "").trim() || null,
    fecha_inicio: String(formData.get("fecha_inicio") ?? "") || null,
    fecha_final: String(formData.get("fecha_final") ?? "") || null,
    documento_cv: formData.get("documento_cv") === "on",
    documento_carnet: formData.get("documento_carnet") === "on",
    documento_contrato: formData.get("documento_contrato") === "on",
    observaciones: String(formData.get("observaciones") ?? "").trim() || null,
  };
}

const DESTINOS_DOCENTES: Record<string, string> = {
  "/secretaria/docentes": "/secretaria/docentes",
  "/admin-db/docentes": "/admin-db/docentes",
};

function destinoDocentes(formData: FormData) {
  return DESTINOS_DOCENTES[String(formData.get("volver") ?? "")] ?? "/admin-db/docentes";
}

export async function crearDocente(
  _prevState: EstadoFormulario,
  formData: FormData
): Promise<EstadoFormulario> {
  const datos = leerDatosDocente(formData);
  const email = String(formData.get("email") ?? "").trim();
  const nombreUsuario = String(formData.get("nombre_usuario") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!datos.nombres) return { error: "El nombre del docente es obligatorio." };
  if (!email || !REGEX_EMAIL.test(email)) return { error: "El correo electrónico no es válido." };
  if (!REGEX_USUARIO.test(nombreUsuario)) {
    return { error: "El nombre de usuario debe tener entre 3 y 30 caracteres (letras, números o guion bajo)." };
  }
  if (password.length < 8) return { error: "La contraseña debe tener al menos 8 caracteres." };

  // Solo admin_db y secretaria dan de alta docentes.
  const usuario = await obtenerUsuarioActual();
  if (!usuario?.perfil?.activo || !["admin_db", "admin_contenido", "secretaria"].includes(usuario.perfil.rol)) {
    return { error: "No tienes permiso para registrar docentes." };
  }

  const supabase = await crearClienteServidor();
  const { data: disponible } = await supabase.rpc("nombre_usuario_disponible", { nombre: nombreUsuario });
  if (!disponible) return { error: "Ese nombre de usuario ya está en uso." };

  let admin;
  try {
    admin = crearClienteAdmin();
  } catch {
    return { error: "Falta configurar la Service Role Key en el servidor." };
  }

  const { data: creado, error: errorCreacion } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { nombre_usuario: nombreUsuario, nombre_completo: datos.nombres },
  });

  if (errorCreacion || !creado.user) {
    if (errorCreacion?.message.toLowerCase().includes("already been registered")) {
      return { error: "Ya existe una cuenta registrada con ese correo." };
    }
    return { error: "No se pudo crear la cuenta del docente." };
  }

  const perfilId = creado.user.id;

  const { error: errorRol } = await admin
    .from("perfiles")
    .update({ rol: "docente" })
    .eq("id", perfilId);

  const { error: errorDocente } = await admin
    .from("docentes")
    .insert({ ...datos, perfil_id: perfilId });

  if (errorRol || errorDocente) {
    await admin.auth.admin.deleteUser(perfilId);
    return { error: "No se pudo registrar el docente. Intenta nuevamente." };
  }

  revalidatePath("/admin-db/docentes");
  revalidatePath("/admin-db/usuarios");
  revalidatePath("/secretaria", "layout");
  revalidatePath("/admin-contenido", "layout");
  redirect(destinoDocentes(formData));
}

export async function actualizarDocente(
  id: string,
  _prevState: EstadoFormulario,
  formData: FormData
): Promise<EstadoFormulario> {
  const datos = leerDatosDocente(formData);
  if (!datos.nombres) return { error: "El nombre del docente es obligatorio." };

  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("docentes").update(datos).eq("id", id);
  if (error) return { error: "No se pudo actualizar el docente." };

  revalidatePath("/admin-db/docentes");
  revalidatePath("/secretaria", "layout");
  return { exito: "Docente actualizado correctamente." };
}

export async function eliminarDocente(id: string) {
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("docentes").delete().eq("id", id);
  if (error) return { error: "No se pudo eliminar el docente. Verifica que no tenga cursos asignados." };

  revalidatePath("/admin-db/docentes");
  return { exito: "Docente eliminado." };
}
