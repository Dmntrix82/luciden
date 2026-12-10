"use server";

import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/server";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { registrarActividad } from "@/lib/auditoria";
import { crearCuentaPersonal, generarContrasena, NOMBRE_ROL, PUEDE_CREAR } from "@/lib/usuarios-personal";
import type { CredencialesNuevas, EstadoFormulario } from "@/lib/actions/auth";
import type { Rol } from "@/types/database";

const texto = (v: FormDataEntryValue | null) => String(v ?? "").trim();

/** Solo el administrador de base de datos crea directores/as. */
export async function crearDirector(_prev: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const cuenta = await crearCuentaPersonal({
    rol: "admin_contenido",
    nombres: texto(formData.get("nombres")),
    apellidos: texto(formData.get("apellidos")),
    email: texto(formData.get("email")),
    passwordOpcional: texto(formData.get("password")),
  });
  if (!cuenta.ok) return cuenta.error;

  revalidatePath("/admin-db", "layout");
  return {
    exito: `Director/a registrado: ${cuenta.nombreCompleto}.`,
    credenciales: cuenta.credenciales,
    destino: "/admin-db/usuarios",
  };
}

/** Genera una contraseña nueva para una cuenta y la devuelve UNA vez para copiarla. */
export async function restablecerContrasena(
  perfilId: string
): Promise<{ error?: string; credenciales?: CredencialesNuevas }> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario?.perfil?.activo || !["admin_db", "admin_contenido", "secretaria"].includes(usuario.perfil.rol)) {
    return { error: "No tienes permiso para restablecer contraseñas." };
  }

  let admin;
  try {
    admin = crearClienteAdmin();
  } catch {
    return { error: "Falta configurar la clave de servicio en el servidor." };
  }

  const { data: perfil } = await admin
    .from("perfiles")
    .select("nombre_completo, nombre_usuario, rol")
    .eq("id", perfilId)
    .single();
  if (!perfil) return { error: "No se encontró la cuenta." };

  // El administrador restablece a cualquiera; la directora a secretarias y docentes; la secretaria a docentes
  const rolActor = usuario.perfil.rol;
  const permitido = rolActor === "admin_db" || (PUEDE_CREAR[rolActor] as string[]).includes(perfil.rol);
  if (!permitido || perfilId === usuario.id) return { error: "No tienes permiso para cambiar la contraseña de esta cuenta. Si es la tuya, hazlo desde «Mi perfil»." };

  const { data: autenticacion } = await admin.auth.admin.getUserById(perfilId);
  const correo = autenticacion?.user?.email ?? "";

  const password = generarContrasena();
  const { error } = await admin.auth.admin.updateUserById(perfilId, { password });
  if (error) return { error: "No se pudo restablecer la contraseña. Intenta nuevamente." };

  await registrarActividad({
    accion: "restableció contraseña",
    categoria: "Cuentas y contraseñas",
    tabla: "perfiles",
    registroId: perfilId,
    descripcion: `${usuario.perfil.nombre_completo ?? usuario.perfil.nombre_usuario ?? "Alguien"} (${NOMBRE_ROL[rolActor]}) generó una contraseña nueva para ${perfil.nombre_completo ?? perfil.nombre_usuario} (${NOMBRE_ROL[perfil.rol] ?? perfil.rol}).`,
  });

  return {
    credenciales: {
      nombre: perfil.nombre_completo ?? "(sin nombre)",
      rol: NOMBRE_ROL[perfil.rol] ?? perfil.rol,
      usuario: perfil.nombre_usuario ?? correo,
      correo,
      password,
    },
  };
}

export async function cambiarRolUsuario(
  perfilId: string,
  nuevoRol: Rol
): Promise<{ error?: string; exito?: string }> {
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("perfiles").update({ rol: nuevoRol }).eq("id", perfilId);
  if (error) return { error: "No se pudo cambiar el rol." };

  revalidatePath("/admin-db/usuarios");
  return { exito: "Rol actualizado." };
}

export async function desactivarPersonal(perfilId: string) {
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("perfiles").update({ activo: false }).eq("id", perfilId);
  if (error) return { error: "No se pudo desactivar la cuenta." };

  revalidatePath("/admin-db/usuarios");
  return { exito: "Cuenta desactivada." };
}

export async function reactivarPersonal(
  _prevState: EstadoFormulario,
  formData: FormData
): Promise<EstadoFormulario> {
  const perfilId = String(formData.get("perfil_id") ?? "");
  const tipo = String(formData.get("tipo") ?? "");
  const fechaInicio = String(formData.get("fecha_inicio") ?? "");
  const fechaFinal = String(formData.get("fecha_final") ?? "") || null;

  if (!perfilId || !fechaInicio) {
    return { error: "Indica al menos la fecha de inicio del nuevo periodo." };
  }

  const supabase = await crearClienteServidor();

  const tabla = tipo === "secretaria" ? "secretarias" : "docentes";
  const filtro = tipo === "secretaria" ? { id: perfilId } : { perfil_id: perfilId };

  const { error: errorPersonal } = await supabase
    .from(tabla)
    .update({ fecha_inicio: fechaInicio, fecha_final: fechaFinal })
    .match(filtro);

  const { error: errorPerfil } = await supabase
    .from("perfiles")
    .update({ activo: true })
    .eq("id", perfilId);

  if (errorPersonal || errorPerfil) {
    return { error: "No se pudo reactivar la cuenta." };
  }

  revalidatePath("/admin-db/usuarios");
  return { exito: "Cuenta reactivada con el nuevo periodo." };
}

export async function completarDatosDocente(
  perfilId: string,
  _prevState: EstadoFormulario,
  formData: FormData
): Promise<EstadoFormulario> {
  const supabase = await crearClienteServidor();
  const { data: perfil } = await supabase
    .from("perfiles")
    .select("nombre_completo")
    .eq("id", perfilId)
    .single();

  const datos = {
    nombres: perfil?.nombre_completo ?? "",
    perfil_id: perfilId,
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

  const { error } = await supabase.from("docentes").insert(datos);
  if (error) return { error: "No se pudieron guardar los datos del docente." };

  revalidatePath("/admin-db/usuarios");
  revalidatePath("/admin-db/docentes");
  return { exito: "Datos completados. Ya tiene acceso como docente." };
}

export async function completarDatosSecretaria(
  perfilId: string,
  _prevState: EstadoFormulario,
  formData: FormData
): Promise<EstadoFormulario> {
  const supabase = await crearClienteServidor();

  const datos = {
    id: perfilId,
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

  const { error } = await supabase.from("secretarias").insert(datos);
  if (error) return { error: "No se pudieron guardar los datos de la secretaria." };

  revalidatePath("/admin-db/usuarios");
  return { exito: "Datos completados. Ya tiene acceso como secretaria." };
}
