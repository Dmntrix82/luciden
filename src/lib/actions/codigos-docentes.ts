"use server";

import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/server";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { hoyBolivia, horaBolivia } from "@/lib/bolivia";

export interface EstadoCodigo {
  error?: string;
  exito?: string;
}

export async function guardarCodigoDocente(
  docenteId: string,
  _prev: EstadoCodigo,
  formData: FormData
): Promise<EstadoCodigo> {
  const codigo = String(formData.get("codigo") ?? "").trim();
  if (!/^\d{4}$/.test(codigo)) return { error: "El código debe tener exactamente 4 números." };

  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("actualizar_codigo_docente", { p_docente: docenteId, p_codigo: codigo });

  if (error) {
    if (error.code === "23505") return { error: "Ese código ya lo usa otro docente. Elige uno distinto." };
    if (error.code === "42501") return { error: "No tienes permiso para cambiar códigos." };
    return { error: "No se pudo guardar el código." };
  }

  revalidatePath("/admin-contenido/docentes");
  revalidatePath("/secretaria/docentes");
  return { exito: "Código guardado." };
}

export async function guardarSueldoDocente(
  docenteId: string,
  _prev: EstadoCodigo,
  formData: FormData
): Promise<EstadoCodigo> {
  const monto = Number(formData.get("sueldo"));
  if (!Number.isFinite(monto) || monto < 0) return { error: "Ingresa un monto válido." };

  const supabase = await crearClienteServidor();
  const { error } = await supabase
    .from("docente_sueldos")
    .upsert({ docente_id: docenteId, monto_mensual: monto, updated_at: new Date().toISOString() });
  if (error) return { error: "No se pudo guardar el sueldo." };

  revalidatePath("/admin-contenido/docentes");
  revalidatePath("/admin-contenido/reportes");
  return { exito: "Sueldo guardado." };
}

export interface ResultadoMarcado {
  ok: boolean;
  mensaje: string;
  nombre?: string;
  tipo?: "entrada" | "salida";
  hora?: string;
}

const ROLES_PANTALLA = ["secretaria", "admin_contenido", "admin_db"];

/** Pantalla de la tablet: el docente teclea su código y se registra entrada o salida. */
export async function registrarConCodigo(codigo: string): Promise<ResultadoMarcado> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario?.perfil || !ROLES_PANTALLA.includes(usuario.perfil.rol)) {
    return { ok: false, mensaje: "Esta pantalla debe estar iniciada con la cuenta de secretaría o dirección." };
  }
  if (!/^\d{4}$/.test(codigo)) return { ok: false, mensaje: "El código tiene 4 números." };

  const admin = crearClienteAdmin();
  const { data: docente } = await admin
    .from("docentes")
    .select("id, nombres")
    .eq("codigo_asistencia", codigo)
    .maybeSingle();

  if (!docente) return { ok: false, mensaje: "Código incorrecto. Inténtalo otra vez." };

  const fecha = hoyBolivia();
  const hora = horaBolivia();

  const { data: existente } = await admin
    .from("asistencia_docentes")
    .select("id, hora_llegada, hora_salida")
    .eq("docente_id", docente.id)
    .eq("fecha", fecha)
    .maybeSingle();

  if (!existente) {
    const { error } = await admin
      .from("asistencia_docentes")
      .insert({ docente_id: docente.id, fecha, hora_llegada: hora, registrado_por: usuario.id });
    if (error) return { ok: false, mensaje: "No se pudo registrar. Avisa a secretaría." };
    revalidatePath("/admin-contenido");
    revalidatePath("/admin-contenido/docentes");
    return { ok: true, tipo: "entrada", nombre: docente.nombres, hora, mensaje: "Entrada registrada" };
  }

  if (!existente.hora_salida) {
    const [h, m] = existente.hora_llegada.split(":").map(Number);
    const [h2, m2] = hora.split(":").map(Number);
    if (h2 * 60 + m2 - (h * 60 + m) < 2) {
      return { ok: false, nombre: docente.nombres, mensaje: "Tu entrada ya fue registrada hace un momento." };
    }
    const { error } = await admin.from("asistencia_docentes").update({ hora_salida: hora }).eq("id", existente.id);
    if (error) return { ok: false, mensaje: "No se pudo registrar la salida." };
    revalidatePath("/admin-contenido");
    revalidatePath("/admin-contenido/docentes");
    return { ok: true, tipo: "salida", nombre: docente.nombres, hora, mensaje: "Salida registrada" };
  }

  return { ok: false, nombre: docente.nombres, mensaje: "Hoy ya registraste tu entrada y tu salida." };
}
