import "server-only";
import { crearClienteAdminLibre } from "@/lib/supabase/admin-libre";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { hoyBolivia, sumarMeses } from "@/lib/bolivia";
import { todasLasFilas } from "@/lib/paginar";
import {
  calcularRegistros,
  resumirDocente,
  tarifaDelMes,
  totalesGenerales,
  type MarcaCruda,
  type RegistroCalculado,
  type ResumenDocenteMes,
} from "@/lib/pagos-calculo";

export type RolPagos = "secretaria" | "admin_contenido" | "admin_db";

export interface QuienPaga {
  id: string;
  rol: RolPagos;
  nombre: string;
  /** Solo la dirección cambia tarifas. */
  puedeEditarTarifa: boolean;
}

/** Directora y secretaria (cuenta activa) pueden consultar y corregir; solo la dirección cambia tarifas. */
export async function quienPaga(): Promise<QuienPaga | null> {
  const u = await obtenerUsuarioActual();
  const rol = u?.perfil?.rol;
  if (!u?.perfil?.activo || (rol !== "secretaria" && rol !== "admin_contenido" && rol !== "admin_db")) return null;
  return { id: u.id, rol, nombre: u.perfil.nombre_completo ?? "", puedeEditarTarifa: rol !== "secretaria" };
}

export interface CorreccionAuditada {
  asistenciaId: string;
  por: string;
  cuando: string;
  motivo: string;
  accion: string;
}

export interface RegistroConDocente extends RegistroCalculado {
  docente: string;
  curso: string;
  ultimaCorreccion: CorreccionAuditada | null;
}

export interface Liquidacion {
  mes: string; // YYYY-MM
  desde: string;
  hasta: string;
  etiqueta: string;
  docentes: ResumenDocenteMes[];
  registros: RegistroConDocente[];
  totales: ReturnType<typeof totalesGenerales>;
  /** Falta ejecutar aplicar_pagos_notas.sql */
  faltaSql: boolean;
}

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
export const nombreMes = (mes: string) => {
  const [a, m] = mes.split("-").map(Number);
  return `${MESES[m - 1]} ${a}`;
};

export function mesValido(mes: string | undefined): string {
  const hoy = hoyBolivia().slice(0, 7);
  return mes && /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) ? mes : hoy;
}

/** Los últimos 24 meses (el actual primero) para el selector. */
export function mesesDisponibles(): { valor: string; texto: string }[] {
  const base = `${hoyBolivia().slice(0, 7)}-01`;
  return Array.from({ length: 24 }, (_, i) => {
    const v = sumarMeses(base, -i).slice(0, 7);
    return { valor: v, texto: nombreMes(v) };
  });
}

function limitesMes(mes: string) {
  const [a, m] = mes.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return { desde: `${mes}-01`, hasta: `${mes}-${String(ultimo).padStart(2, "0")}` };
}

/** Lee la asistencia real del mes y calcula la liquidación de todos los docentes. */
export async function cargarLiquidacion(mes: string): Promise<Liquidacion> {
  const admin = crearClienteAdminLibre();
  const { desde, hasta } = limitesMes(mes);

  const [docentesR, cursosR, tarifasR, marcasR] = await Promise.all([
    admin.from("docentes").select("id, nombres").order("nombres"),
    admin.from("cursos").select("nombre, docente_id, activo").not("docente_id", "is", null).order("nombre"),
    admin.from("docente_tarifas").select("docente_id, periodo, tarifa_hora"),
    todasLasFilas<Record<string, unknown>>((a, b) =>
      admin
        .from("asistencia_docentes")
        .select("id, docente_id, fecha, hora_llegada, hora_salida, minutos_atraso, minutos_antes, origen")
        .gte("fecha", desde)
        .lte("fecha", hasta)
        .order("fecha")
        .order("hora_llegada")
        .range(a, b)
    ),
  ]);
  const faltaSql = !!tarifasR.error;

  const tarifasPor = new Map<string, { periodo: string; tarifa_hora: number | string }[]>();
  for (const t of tarifasR.data ?? []) tarifasPor.set(t.docente_id, [...(tarifasPor.get(t.docente_id) ?? []), t]);

  const cursosPor = new Map<string, string[]>();
  for (const c of cursosR.data ?? []) {
    if (!c.activo) continue;
    cursosPor.set(c.docente_id, [...(cursosPor.get(c.docente_id) ?? []), c.nombre]);
  }

  const marcas: MarcaCruda[] = marcasR.data.map((m) => ({
    id: String(m.id),
    docenteId: String(m.docente_id),
    fecha: String(m.fecha),
    ingreso: String(m.hora_llegada),
    salida: m.hora_salida ? String(m.hora_salida) : null,
    tardanza: Number(m.minutos_atraso ?? 0),
    anticipacion: Number(m.minutos_antes ?? 0),
    origen: (m.origen as string | null) ?? null,
  }));
  const calculados = calcularRegistros(marcas);

  const docentes = (docentesR.data ?? []).map((d) =>
    resumirDocente(
      { id: d.id, nombre: d.nombres, cursos: (cursosPor.get(d.id) ?? []).join(", ") || "—", tarifa: tarifaDelMes(tarifasPor.get(d.id) ?? [], mes) },
      calculados
    )
  );
  const nombrePor = new Map(docentes.map((d) => [d.id, d.nombre]));
  const cursoPor = new Map(docentes.map((d) => [d.id, d.cursos]));

  // Última corrección de cada registro (quién, cuándo y por qué)
  const correcciones = new Map<string, CorreccionAuditada>();
  const ids = calculados.map((r) => r.id);
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await admin
      .from("asistencia_docentes_auditoria")
      .select("asistencia_id, accion, motivo, hecho_por_nombre, created_at")
      .in("asistencia_id", ids.slice(i, i + 200))
      .order("created_at");
    for (const a of data ?? []) correcciones.set(a.asistencia_id, { asistenciaId: a.asistencia_id, por: a.hecho_por_nombre ?? "—", cuando: a.created_at, motivo: a.motivo, accion: a.accion });
  }

  const registros: RegistroConDocente[] = calculados
    .map((r) => ({ ...r, docente: nombrePor.get(r.docenteId) ?? "—", curso: cursoPor.get(r.docenteId) ?? "—", ultimaCorreccion: correcciones.get(r.id) ?? null }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.ingreso.localeCompare(b.ingreso) || a.docente.localeCompare(b.docente, "es"));

  return { mes, desde, hasta, etiqueta: nombreMes(mes), docentes, registros, totales: totalesGenerales(docentes), faltaSql };
}
