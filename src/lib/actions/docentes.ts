"use server";

import { registrarActividad } from "@/lib/auditoria";
import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/server";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { crearCuentaPersonal, deshacerCuenta } from "@/lib/usuarios-personal";
import type { EstadoFormulario } from "@/lib/actions/auth";

const texto = (v: FormDataEntryValue | null) => String(v ?? "").trim();

function leerDatosDocente(formData: FormData) {
  return {
    direccion: texto(formData.get("direccion")) || null,
    carnet_identidad: texto(formData.get("carnet_identidad")) || null,
    celular: texto(formData.get("celular")) || null,
    fecha_inicio: texto(formData.get("fecha_inicio")) || null,
    fecha_final: texto(formData.get("fecha_final")) || null,
    documento_cv: formData.get("documento_cv") === "on",
    documento_carnet: formData.get("documento_carnet") === "on",
    documento_contrato: formData.get("documento_contrato") === "on",
    observaciones: texto(formData.get("observaciones")) || null,
  };
}

const DESTINOS_DOCENTES: Record<string, string> = {
  "/secretaria/docentes": "/secretaria/docentes",
  "/admin-db/docentes": "/admin-db/usuarios",
  "/admin-db/usuarios": "/admin-db/usuarios",
};

function refrescar() {
  revalidatePath("/admin-db", "layout");
  revalidatePath("/secretaria", "layout");
  revalidatePath("/admin-contenido", "layout");
}

export async function crearDocente(_prev: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const datos = leerDatosDocente(formData);
  const nombres = texto(formData.get("nombres"));
  const apellidos = texto(formData.get("apellidos"));

  if (datos.fecha_inicio && datos.fecha_final && datos.fecha_final < datos.fecha_inicio) {
    return { error: "La fecha final no puede ser anterior a la fecha de inicio.", campo: "fecha_final" };
  }

  // El usuario ("nombre.docente") y la contraseña se generan solos; el rol lo asigna el servidor.
  const cuenta = await crearCuentaPersonal({
    rol: "docente",
    nombres,
    apellidos,
    email: texto(formData.get("email")),
    passwordOpcional: texto(formData.get("password")),
  });
  if (!cuenta.ok) return cuenta.error;

  const admin = crearClienteAdmin();
  const { error } = await admin
    .from("docentes")
    .insert({ ...datos, nombres: cuenta.nombreCompleto, perfil_id: cuenta.id });
  if (error) {
    await deshacerCuenta(cuenta.id);
    return { error: "No se pudo registrar al docente. Intenta nuevamente." };
  }

  refrescar();
  return {
    exito: `Docente registrado: ${cuenta.nombreCompleto}.`,
    credenciales: cuenta.credenciales,
    destino: DESTINOS_DOCENTES[texto(formData.get("volver"))] ?? "/admin-db/usuarios",
  };
}

export async function actualizarDocente(
  id: string,
  _prev: EstadoFormulario,
  formData: FormData
): Promise<EstadoFormulario> {
  const datos = leerDatosDocente(formData);
  const nombres = texto(formData.get("nombres"));
  if (!nombres) return { error: "El nombre del docente es obligatorio.", campo: "nombres" };
  if (datos.fecha_inicio && datos.fecha_final && datos.fecha_final < datos.fecha_inicio) {
    return { error: "La fecha final no puede ser anterior a la fecha de inicio.", campo: "fecha_final" };
  }

  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("docentes").update({ ...datos, nombres }).eq("id", id);
  if (error) return { error: "No se pudo actualizar el docente." };

  refrescar();
  return { exito: "Docente actualizado correctamente." };
}

export async function eliminarDocente(id: string) {
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("docentes").delete().eq("id", id);
  if (error) return { error: "No se pudo eliminar el docente. Verifica que no tenga cursos asignados." };

  refrescar();
  return { exito: "Docente eliminado." };
}

/**
 * Suspende (o reactiva) la cuenta de un docente que ya no trabaja en el instituto.
 * Suspendido: no puede iniciar sesión, su código ya no marca asistencia y deja de contarse en los indicadores.
 * Su historial (asistencias, cursos dictados) se conserva.
 */
export async function cambiarEstadoDocente(docenteId: string, suspender: boolean): Promise<{ error?: string; exito?: string }> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario?.perfil?.activo || !["secretaria", "admin_contenido", "admin_db"].includes(usuario.perfil.rol)) {
    return { error: "No tienes permiso para suspender docentes." };
  }
  const admin = crearClienteAdmin();
  const { data: docente } = await admin.from("docentes").select("nombres, perfil_id").eq("id", docenteId).single();
  if (!docente) return { error: "No se encontró al docente." };
  if (!docente.perfil_id) return { error: "Este docente no tiene cuenta de acceso: no hay nada que suspender." };

  const { error } = await admin.from("perfiles").update({ activo: !suspender }).eq("id", docente.perfil_id);
  if (error) return { error: "No se pudo cambiar el estado. Inténtalo otra vez." };
  // Además se bloquea la cuenta de acceso para que no pueda renovar su sesión
  const { error: errorAuth } = await admin.auth.admin.updateUserById(docente.perfil_id, { ban_duration: suspender ? "876000h" : "none" });
  if (errorAuth) console.error("[docentes] bloqueo de acceso:", errorAuth.message);

  await registrarActividad({ accion: suspender ? "suspendió" : "reactivó", categoria: "Docentes", tabla: "docentes", registroId: docenteId, descripcion: `${usuario.perfil.nombre_completo ?? usuario.perfil.nombre_usuario ?? "Alguien"} ${suspender ? "suspendió" : "reactivó"} la cuenta del docente ${docente.nombres}.` });
  revalidatePath("/secretaria", "layout");
  revalidatePath("/admin-contenido", "layout");
  return { exito: suspender ? `${docente.nombres} quedó suspendido/a.` : `${docente.nombres} fue reactivado/a.` };
}
