"use server";

import { registrarActividad } from "@/lib/auditoria";
import { revalidatePath } from "next/cache";
import { crearClienteAdminLibre } from "@/lib/supabase/admin-libre";
import { quienPaga } from "@/lib/pagos-docentes";
import { minutosEntre } from "@/lib/pagos-calculo";

export interface ResultadoPagos {
  error?: string;
  exito?: string;
}

function refrescar() {
  revalidatePath("/secretaria/pagos-docentes");
}

/** La tarifa rige desde el mes indicado en adelante; los meses anteriores conservan la suya. Solo la dirección. */
export async function guardarTarifaDocente(docenteId: string, mes: string, tarifa: number): Promise<ResultadoPagos> {
  const quien = await quienPaga();
  if (!quien) return { error: "No tienes permiso." };
  if (!quien.puedeEditarTarifa) return { error: "Solo la dirección puede cambiar las tarifas." };
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return { error: "Mes no válido." };
  if (!Number.isFinite(tarifa) || tarifa < 0 || tarifa > 100000) return { error: "Escribe una tarifa válida (en bolivianos por hora)." };

  const { error } = await crearClienteAdminLibre()
    .from("docente_tarifas")
    .upsert({ docente_id: docenteId, periodo: `${mes}-01`, tarifa_hora: Math.round(tarifa * 100) / 100, registrado_por: quien.id }, { onConflict: "docente_id,periodo" });
  if (error) return { error: "No se pudo guardar la tarifa. ¿Ya ejecutaste el archivo aplicar_pagos_notas.sql en Supabase?" };
  const { data: d } = await crearClienteAdminLibre().from("docentes").select("nombres").eq("id", docenteId).maybeSingle();
  await registrarActividad({ accion: "modificó", categoria: "Pagos a docentes", tabla: "docente_tarifas", registroId: docenteId, descripcion: `${quien.nombre || "Dirección"} fijó la tarifa de ${d?.nombres ?? "un docente"} en Bs ${tarifa.toFixed(2)} por hora desde ${mes}.` });
  refrescar();
  return { exito: "Tarifa guardada desde este mes." };
}

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Corrige la hora de ingreso/salida de un registro. Exige el motivo y deja rastro de quién, cuándo y qué había antes. */
export async function corregirRegistroAsistencia(input: { id: string; ingreso: string; salida: string; motivo: string }): Promise<ResultadoPagos> {
  const quien = await quienPaga();
  if (!quien) return { error: "No tienes permiso." };
  const motivo = input.motivo.trim();
  if (motivo.length < 5) return { error: "Escribe el motivo de la corrección (mínimo 5 letras)." };
  if (!HORA.test(input.ingreso)) return { error: "La hora de ingreso no es válida." };
  if (input.salida && !HORA.test(input.salida)) return { error: "La hora de salida no es válida." };
  if (input.salida && minutosEntre(`${input.ingreso}:00`, `${input.salida}:00`) <= 0) return { error: "La salida debe ser después del ingreso." };

  const admin = crearClienteAdminLibre();
  const { data: antes } = await admin.from("asistencia_docentes").select("id, docente_id, fecha, hora_llegada, hora_salida, origen").eq("id", input.id).maybeSingle();
  if (!antes) return { error: "Ese registro ya no existe." };

  const despues = { hora_llegada: `${input.ingreso}:00`, hora_salida: input.salida ? `${input.salida}:00` : null };
  if (antes.hora_llegada === despues.hora_llegada && (antes.hora_salida ?? null) === despues.hora_salida) return { error: "No cambiaste ninguna hora." };

  const { error } = await admin.from("asistencia_docentes").update({ ...despues, origen: "manual", registrado_por: quien.id }).eq("id", input.id);
  if (error) return { error: "No se pudo corregir el registro." };

  const { error: errorAuditoria } = await admin.from("asistencia_docentes_auditoria").insert({
    asistencia_id: input.id,
    docente_id: antes.docente_id,
    accion: "corrigió",
    antes: { hora_llegada: antes.hora_llegada, hora_salida: antes.hora_salida, origen: antes.origen },
    despues,
    motivo,
    hecho_por: quien.id,
    hecho_por_nombre: quien.nombre || (quien.rol === "secretaria" ? "Secretaría" : "Dirección"),
  });
  if (errorAuditoria) {
    // Sin rastro no se deja pasar el cambio: se devuelve lo que había
    await admin.from("asistencia_docentes").update({ hora_llegada: antes.hora_llegada, hora_salida: antes.hora_salida, origen: antes.origen }).eq("id", input.id);
    return { error: "No se pudo guardar el registro de auditoría, así que no se hizo el cambio. ¿Ejecutaste aplicar_pagos_notas.sql?" };
  }
  refrescar();
  return { exito: "Registro corregido y anotado en la auditoría." };
}
