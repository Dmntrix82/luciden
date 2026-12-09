"use server";

import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { horaBolivia, hoyBolivia } from "@/lib/bolivia";

const REGEX_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const REGEX_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Registro manual (cuaderno): la secretaría o la dirección anota la fecha y la hora de entrada
 * (y opcionalmente de salida) de un docente. Si ya había un registro ese día, lo actualiza.
 */
export async function registrarAsistenciaManual(datos: {
  docenteId: string;
  fecha: string;
  horaEntrada: string;
  horaSalida?: string | null;
}): Promise<{ error?: string; exito?: string }> {
  const usuario = await obtenerUsuarioActual();
  const rol = usuario?.perfil?.rol;
  if (!usuario?.perfil?.activo || !rol || !["secretaria", "admin_contenido", "admin_db"].includes(rol)) {
    return { error: "No tienes permiso para registrar asistencias." };
  }

  const { docenteId, fecha, horaEntrada } = datos;
  const horaSalida = datos.horaSalida || null;

  if (!REGEX_FECHA.test(fecha)) return { error: "La fecha no es válida." };
  if (!REGEX_HORA.test(horaEntrada)) return { error: "La hora de entrada no es válida." };
  if (horaSalida && !REGEX_HORA.test(horaSalida)) return { error: "La hora de salida no es válida." };

  const hoy = hoyBolivia();
  if (fecha > hoy) return { error: "No se puede registrar una fecha futura." };
  if (fecha === hoy) {
    const ahora = horaBolivia().slice(0, 5);
    if (horaEntrada > ahora || (horaSalida && horaSalida > ahora)) {
      return { error: "Esa hora todavía no llega. Elige una hora anterior a la actual." };
    }
  }
  if (horaSalida && horaSalida <= horaEntrada) {
    return { error: "La salida debe ser posterior a la entrada." };
  }

  const supabase = await crearClienteServidor();
  const [{ data: turnos, error: sinTurnos }, { data: delDia }] = await Promise.all([
    supabase.rpc("bloque_docente", { p_docente: docenteId, p_fecha: fecha, p_hora: `${horaEntrada}:00` }),
    supabase.from("asistencia_docentes").select("*").eq("docente_id", docenteId).eq("fecha", fecha),
  ]);
  const existente = sinTurnos ? delDia?.[0] : delDia?.find((m) => (m.programada_entrada ?? null) === (turnos?.[0]?.inicio ?? null));

  if (existente) {
    const { error } = await supabase
      .from("asistencia_docentes")
      .update({
        hora_llegada: `${horaEntrada}:00`,
        // Si no se indicó salida, se conserva la que ya tenía
        hora_salida: horaSalida ? `${horaSalida}:00` : existente.hora_salida,
        origen: "manual",
        registrado_por: usuario.id,
      })
      .eq("id", existente.id);
    if (error) return { error: "No se pudo actualizar la asistencia." };
  } else {
    const { error } = await supabase.from("asistencia_docentes").insert({
      docente_id: docenteId,
      fecha,
      hora_llegada: `${horaEntrada}:00`,
      hora_salida: horaSalida ? `${horaSalida}:00` : null,
      origen: "manual",
      registrado_por: usuario.id,
    });
    if (error) return { error: "No se pudo registrar la asistencia." };
  }

  revalidatePath("/secretaria", "layout");
  revalidatePath("/admin-contenido", "layout");
  return { exito: existente ? "Asistencia actualizada." : "Asistencia registrada." };
}

export async function corregirLlegadaDocente(
  id: string,
  horaLlegada: string
): Promise<{ error?: string; exito?: string }> {
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("asistencia_docentes").update({ hora_llegada: horaLlegada }).eq("id", id);
  if (error) return { error: "No se pudo corregir la hora." };

  revalidatePath("/admin-db/usuarios");
  return { exito: "Hora corregida." };
}
