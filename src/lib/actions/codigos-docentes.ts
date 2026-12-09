"use server";

import { RUTA_ASISTENCIA } from "@/lib/rutas";
import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/server";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { hoyBolivia, horaBolivia } from "@/lib/bolivia";
import { esEditorActivo } from "@/lib/personal-estado";
import { tiempo } from "@/lib/puntualidad";
import { ipDelCliente, minutosBloqueadoAsistencia, registrarFalloAsistencia } from "@/lib/seguridad-login";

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
  puntualidad?: string;
  /** Clase o turno reconocido. */
  clase?: string;
  /** Ya marcó la entrada: hay que preguntarle si quiere marcar la salida. Trae la hora de esa entrada. */
  preguntarSalida?: string;
}

/**
 * Pantalla de la tablet: es PÚBLICA (no necesita sesión). El docente teclea su código y se
 * registra la entrada con la hora exacta (con segundos) de La Paz. La salida solo se registra
 * cuando el docente la confirma, para que no la marque sin querer al teclear dos veces.
 */
export async function registrarConCodigo(codigo: string, confirmarSalida = false): Promise<ResultadoMarcado> {
  if (!/^\d{4}$/.test(codigo)) return { ok: false, mensaje: "El código tiene 4 números." };
  let admin;
  try {
    admin = crearClienteAdmin();
  } catch {
    return { ok: false, mensaje: "La pantalla no está configurada. Avisa a secretaría." };
  }

  // Freno a quien pruebe códigos al azar
  const ip = await ipDelCliente();
  const espera = await minutosBloqueadoAsistencia(admin, ip);
  if (espera > 0) {
    return { ok: false, mensaje: `Demasiados códigos incorrectos. Espera ${espera} minuto${espera === 1 ? "" : "s"}.` };
  }

  const { data: docente } = await admin
    .from("docentes")
    .select("id, nombres, perfil_id")
    .eq("codigo_asistencia", codigo)
    .maybeSingle();

  if (!docente) {
    await registrarFalloAsistencia(admin, ip);
    return { ok: false, mensaje: "Código incorrecto. Inténtalo otra vez." };
  }

  // Un docente suspendido (ya no trabaja en el instituto) no puede marcar
  if (docente.perfil_id) {
    const { data: perfil } = await admin.from("perfiles").select("activo").eq("id", docente.perfil_id).maybeSingle();
    if (perfil && !perfil.activo) return { ok: false, mensaje: "Este código está desactivado. Habla con secretaría." };
  }

  const fecha = hoyBolivia();
  const hora = horaBolivia();

  // Turno que toca ahora (si falta ejecutar aplicar_clases.sql, se sigue marcando una vez por día)
  const [{ data: turnos, error: sinTurnos }, { data: marcasHoy }] = await Promise.all([
    admin.rpc("bloque_docente", { p_docente: docente.id, p_fecha: fecha, p_hora: hora }),
    admin.from("asistencia_docentes").select("*").eq("docente_id", docente.id).eq("fecha", fecha).order("hora_llegada"),
  ]);
  const turno = sinTurnos ? undefined : (turnos?.[0] ?? null);
  const marcas = marcasHoy ?? [];
  const abierta = [...marcas].reverse().find((m) => !m.hora_salida);
  const delTurno = turno === undefined ? marcas[0] : marcas.find((m) => (m.programada_entrada ?? null) === (turno?.inicio ?? null));

  // Con una entrada sin salida, volver a marcar es salida, salvo que ya toque otro turno
  const tocaOtroTurno = !!turno && !!abierta && turno.inicio !== abierta.programada_entrada && minutosDe(hora) >= minutosDe(turno.inicio) - 30;
  if (abierta && !tocaOtroTurno) {
    if (confirmarSalida !== true) {
      return { ok: false, nombre: docente.nombres, preguntarSalida: abierta.hora_llegada.slice(0, 8), mensaje: "Ya marcaste tu entrada." };
    }
    const { error } = await admin.from("asistencia_docentes").update({ hora_salida: hora }).eq("id", abierta.id);
    if (error) return { ok: false, mensaje: "No se pudo registrar la salida." };
    refrescarPaneles();
    return { ok: true, tipo: "salida", nombre: docente.nombres, hora, clase: abierta.clases ?? undefined, mensaje: "Salida registrada" };
  }

  if (delTurno) return { ok: false, nombre: docente.nombres, mensaje: "Ya registraste tu entrada y tu salida de este turno." };

  const { data: marca, error } = await admin
    .from("asistencia_docentes")
    .insert({ docente_id: docente.id, fecha, hora_llegada: hora, origen: "codigo" })
    .select("*")
    .single();
  if (error) return { ok: false, mensaje: "No se pudo registrar. Avisa a secretaría." };
  refrescarPaneles();

  const puntualidad =
    marca?.estado_llegada === "tarde"
      ? `Llegaste ${tiempo(marca.minutos_atraso ?? 0)} tarde`
      : marca?.estado_llegada === "temprano"
        ? "¡Llegaste temprano!"
        : marca?.estado_llegada === "a_tiempo"
          ? "Llegaste a tiempo"
          : undefined;
  const clase = turno?.clases
    ? `Tu clase ${minutosDe(hora) >= minutosDe(turno.inicio) ? "empezó" : "empieza"} a las ${turno.inicio.slice(0, 5)}: ${turno.clases}`
    : turno === null
      ? "Hoy no tienes clases en el horario."
      : undefined;
  return { ok: true, tipo: "entrada", nombre: docente.nombres, hora, puntualidad, clase, mensaje: "¡Bienvenido/a! Entrada registrada" };
}

const minutosDe = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

function refrescarPaneles() {
  revalidatePath("/secretaria", "layout");
  revalidatePath("/admin-contenido", "layout");
}

/**
 * Corrige una marca hecha por error (por ejemplo, un docente tecleó el código de otro).
 * SOLO la secretaría (con contrato vigente), la dirección o el administrador pueden hacerlo.
 */
export async function eliminarMarcaDocente(
  marcaId: string,
  que: "salida" | "todo"
): Promise<{ error?: string }> {
  const usuario = await obtenerUsuarioActual();
  const rol = usuario?.perfil?.rol;
  if (!usuario?.perfil?.activo || !rol || !["secretaria", "admin_contenido", "admin_db"].includes(rol)) {
    return { error: "Solo la secretaría o la dirección pueden corregir marcas." };
  }

  let admin;
  try {
    admin = crearClienteAdmin();
  } catch {
    return { error: "Falta configurar la clave de servicio en el servidor." };
  }

  if (rol === "secretaria") {
    const { data: sec } = await admin.from("secretarias").select("fecha_final").eq("id", usuario.id).maybeSingle();
    if (!sec || !esEditorActivo(sec.fecha_final)) return { error: "Tu contrato venció: no puedes modificar marcas." };
  }

  const { error } =
    que === "salida"
      ? await admin.from("asistencia_docentes").update({ hora_salida: null }).eq("id", marcaId)
      : await admin.from("asistencia_docentes").delete().eq("id", marcaId);
  if (error) return { error: "No se pudo corregir la marca. Intenta de nuevo." };

  revalidatePath(RUTA_ASISTENCIA);
  revalidatePath("/secretaria", "layout");
  revalidatePath("/admin-contenido", "layout");
  return {};
}
