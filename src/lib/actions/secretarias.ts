"use server";

import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/server";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { crearCuentaPersonal, deshacerCuenta } from "@/lib/usuarios-personal";
import type { EstadoFormulario } from "@/lib/actions/auth";

const texto = (v: FormDataEntryValue | null) => String(v ?? "").trim();

function leerDatosSecretaria(formData: FormData) {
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

function refrescar() {
  revalidatePath("/admin-db", "layout");
  revalidatePath("/admin-contenido", "layout");
}

export async function crearSecretaria(_prev: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const datos = leerDatosSecretaria(formData);
  if (datos.fecha_inicio && datos.fecha_final && datos.fecha_final < datos.fecha_inicio) {
    return { error: "La fecha final no puede ser anterior a la fecha de inicio.", campo: "fecha_final" };
  }

  // Usuario ("nombre.secretaria") y contraseña automáticos; solo admin_db o dirección pueden crearla.
  const cuenta = await crearCuentaPersonal({
    rol: "secretaria",
    nombres: texto(formData.get("nombres")),
    apellidos: texto(formData.get("apellidos")),
    email: texto(formData.get("email")),
    passwordOpcional: texto(formData.get("password")),
  });
  if (!cuenta.ok) return cuenta.error;

  const admin = crearClienteAdmin();
  const { error } = await admin.from("secretarias").insert({ id: cuenta.id, ...datos });
  if (error) {
    await deshacerCuenta(cuenta.id);
    return { error: "No se pudo registrar a la secretaria. Intenta nuevamente." };
  }

  refrescar();
  const quien = await obtenerUsuarioActual();
  return {
    exito: `Secretaria registrada: ${cuenta.nombreCompleto}.`,
    credenciales: cuenta.credenciales,
    destino: quien?.perfil?.rol === "admin_contenido" ? "/admin-contenido/secretarias" : "/admin-db/usuarios",
  };
}

export async function actualizarSecretaria(
  id: string,
  _prev: EstadoFormulario,
  formData: FormData
): Promise<EstadoFormulario> {
  const datos = leerDatosSecretaria(formData);
  if (datos.fecha_inicio && datos.fecha_final && datos.fecha_final < datos.fecha_inicio) {
    return { error: "La fecha final no puede ser anterior a la fecha de inicio.", campo: "fecha_final" };
  }

  const quien = await obtenerUsuarioActual();
  if (!quien?.perfil?.activo || !["admin_db", "admin_contenido"].includes(quien.perfil.rol)) {
    return { error: "Solo la dirección puede editar a las secretarias." };
  }
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("secretarias").update(datos).eq("id", id).select("id");
  if (!error && !data?.length) return { error: "No se guardó: ejecuta supabase/aplicar_directora.sql en Supabase." };
  if (error) return { error: "No se pudo actualizar a la secretaria." };

  refrescar();
  return { exito: "Datos actualizados correctamente." };
}
