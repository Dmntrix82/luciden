"use server";

import { RUTA_ASISTENCIA } from "@/lib/rutas";
import { revalidatePath } from "next/cache";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { INDICADORES, type Umbral } from "@/lib/semaforo";

const FALTA_SQL = "No se pudo guardar. Falta ejecutar supabase/aplicar_puntualidad.sql en Supabase.";

async function rolActivo(permitidos: string[]) {
  const u = await obtenerUsuarioActual();
  return !!u?.perfil?.activo && permitidos.includes(u.perfil.rol);
}

/** Minutos de tolerancia al entrar: los fijan la secretaría o la dirección. */
export async function guardarTolerancia(minutos: number): Promise<{ error?: string }> {
  if (!(await rolActivo(["secretaria", "admin_contenido", "admin_db"]))) return { error: "No tienes permiso." };
  if (!Number.isInteger(minutos) || minutos < 0 || minutos > 120) return { error: "Escribe un número entre 0 y 120." };
  const { error } = await crearClienteAdmin()
    .from("config_sistema")
    .upsert({ clave: "tolerancia_asistencia", valor: { minutos }, updated_at: new Date().toISOString() });
  if (error) return { error: FALTA_SQL };
  revalidatePath(RUTA_ASISTENCIA);
  revalidatePath("/secretaria", "layout");
  revalidatePath("/admin-contenido", "layout");
  return {};
}

/** Límites del semáforo (verde / amarillo / rojo) de cada indicador: solo dirección. */
export async function guardarUmbrales(umbrales: Record<string, Umbral>): Promise<{ error?: string }> {
  if (!(await rolActivo(["admin_contenido", "admin_db"]))) return { error: "Solo la dirección puede cambiar los límites." };
  const limpio: Record<string, Umbral> = {};
  for (const [clave, def] of Object.entries(INDICADORES)) {
    const u = umbrales[clave];
    if (!u) continue;
    const verde = Number(u.verde);
    const amarillo = Number(u.amarillo);
    if (!Number.isFinite(verde) || !Number.isFinite(amarillo)) return { error: `Revisa los números de «${def.nombre}».` };
    if (def.mejor === "mayor" ? amarillo > verde : amarillo < verde) {
      return { error: `En «${def.nombre}» el límite amarillo debe quedar ${def.mejor === "mayor" ? "por debajo" : "por encima"} del verde.` };
    }
    limpio[clave] = { verde, amarillo };
  }
  const { error } = await crearClienteAdmin()
    .from("config_sistema")
    .upsert({ clave: "umbrales_kpi", valor: limpio, updated_at: new Date().toISOString() });
  if (error) return { error: FALTA_SQL };
  revalidatePath("/admin-contenido/kpis", "layout");
  return {};
}
