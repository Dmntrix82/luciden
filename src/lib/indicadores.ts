import { cargarLiquidacion } from "@/lib/pagos-docentes";
import { crearClienteServidor } from "@/lib/supabase/server";
import { claveMes, etiquetaMes, hoyBolivia, ultimosMeses } from "@/lib/bolivia";
import { obtenerCobranza } from "@/lib/panel-datos";

export interface IndicadorDocente {
  id: string;
  nombre: string;
  cursos: number;
  estudiantes: number;
  asistenciaPct: number | null;
  aprobacionPct: number | null;
  retencionPct: number | null;
  alDiaPct: number | null;
  diasAsistidos30: number;
  sueldo: number;
  /** 0–100, promedio ponderado de lo que haya datos. */
  puntaje: number | null;
}

export interface IndicadorCurso {
  id: string;
  nombre: string;
  docente: string | null;
  inscritos: number;
  ingresoEsperado: number;
  abandonoPct: number | null;
  mensualidadPromedio: number;
}

export interface Sugerencia {
  tono: "alerta" | "oportunidad" | "info";
  titulo: string;
  detalle: string;
}

const pct = (parte: number, total: number) => (total > 0 ? Math.round((parte / total) * 100) : null);

export async function obtenerIndicadores() {
  const supabase = await crearClienteServidor();
  const hoy = hoyBolivia();
  const meses = ultimosMeses(hoy, 6);
  const mesActual = meses[meses.length - 1];
  const mesAnterior = meses[meses.length - 2];
  const hace30 = new Date(Date.parse(hoy + "T00:00:00Z") - 30 * 86_400_000).toISOString().slice(0, 10);

  const [{ filas, resumen }, { data: pagos }, { data: cursos }, { data: docentes }, { data: sueldos }, { data: asist }, { data: notas }, { data: marcas }] =
    await Promise.all([
      obtenerCobranza(),
      supabase.from("pagos").select("monto, fecha_pago").limit(20000),
      supabase.from("cursos").select("id, nombre, docente_id, docentes(nombres)"),
      supabase.from("docentes").select("id, nombres"),
      supabase.from("docente_sueldos").select("docente_id, monto_mensual"),
      supabase.from("asistencias").select("curso_id, estado").limit(50000),
      supabase.from("calificaciones").select("curso_id, estado").limit(20000),
      supabase.from("asistencia_docentes").select("docente_id").gte("fecha", hace30),
    ]);

  // ---- Ingresos y altas por mes
  const ingresoPorMes = new Map<string, number>(meses.map((m) => [m, 0]));
  for (const p of pagos ?? []) {
    const m = claveMes(p.fecha_pago);
    if (ingresoPorMes.has(m)) ingresoPorMes.set(m, (ingresoPorMes.get(m) ?? 0) + Number(p.monto));
  }
  const altasPorMes = new Map<string, number>(meses.map((m) => [m, 0]));
  for (const f of filas) {
    const m = claveMes(f.estudiante.fecha_inscripcion);
    if (altasPorMes.has(m)) altasPorMes.set(m, (altasPorMes.get(m) ?? 0) + 1);
  }
  const serieIngresos = meses.map((m) => ({ etiqueta: etiquetaMes(m), valor: ingresoPorMes.get(m) ?? 0 }));
  const serieAltas = meses.map((m) => ({ etiqueta: etiquetaMes(m), valor: altasPorMes.get(m) ?? 0 }));

  const ingresoMes = ingresoPorMes.get(mesActual) ?? 0;
  const ingresoMesAnterior = ingresoPorMes.get(mesAnterior) ?? 0;
  const variacionIngreso =
    ingresoMesAnterior > 0 ? Math.round(((ingresoMes - ingresoMesAnterior) / ingresoMesAnterior) * 100) : null;

  // ---- Estudiantes y esperado
  const vigentes = filas.filter((f) => f.cobro.estado !== "inactivo");
  const ingresoEsperado = vigentes.reduce((s, f) => s + Number(f.estudiante.mensualidad), 0);
  const tasaCobro = ingresoEsperado > 0 ? Math.min(100, Math.round((ingresoMes / ingresoEsperado) * 100)) : null;
  const morososPct = pct(resumen.vencido, vigentes.length);
  const abandonos = filas.filter((f) => f.estudiante.abandono).length;

  // ---- Sueldos y margen
  const sueldoPorDocente = new Map((sueldos ?? []).map((s) => [s.docente_id, Number(s.monto_mensual)]));
  const liquidacion = await cargarLiquidacion(mesActual).catch(() => null);
  const sueldoFijo = Array.from(sueldoPorDocente.values()).reduce((a, b) => a + b, 0);
  const totalSueldos = liquidacion && liquidacion.totales.total > 0 ? liquidacion.totales.total : sueldoFijo;
  const margen = ingresoMes - totalSueldos;

  // ---- Por curso
  const asistPorCurso = new Map<string, { ok: number; total: number }>();
  for (const a of asist ?? []) {
    const x = asistPorCurso.get(a.curso_id) ?? { ok: 0, total: 0 };
    x.total++;
    if (a.estado !== "falta") x.ok++;
    asistPorCurso.set(a.curso_id, x);
  }
  const notasPorCurso = new Map<string, { apro: number; repro: number }>();
  for (const n of notas ?? []) {
    const x = notasPorCurso.get(n.curso_id) ?? { apro: 0, repro: 0 };
    if (n.estado === "aprobado") x.apro++;
    if (n.estado === "reprobado") x.repro++;
    notasPorCurso.set(n.curso_id, x);
  }

  const porCurso: IndicadorCurso[] = (cursos ?? []).map((c) => {
    const del = filas.filter((f) => f.estudiante.curso_id === c.id);
    const activos = del.filter((f) => f.cobro.estado !== "inactivo");
    const esperado = activos.reduce((s, f) => s + Number(f.estudiante.mensualidad), 0);
    return {
      id: c.id,
      nombre: c.nombre,
      docente: (c as unknown as { docentes: { nombres: string } | null }).docentes?.nombres ?? null,
      inscritos: activos.length,
      ingresoEsperado: esperado,
      abandonoPct: pct(del.filter((f) => f.estudiante.abandono).length, del.length),
      mensualidadPromedio: activos.length > 0 ? esperado / activos.length : 0,
    };
  });

  // ---- Por docente
  const marcasPorDocente = new Map<string, number>();
  for (const m of marcas ?? []) marcasPorDocente.set(m.docente_id, (marcasPorDocente.get(m.docente_id) ?? 0) + 1);

  const porDocente: IndicadorDocente[] = (docentes ?? []).map((d) => {
    const susCursos = (cursos ?? []).filter((c) => c.docente_id === d.id);
    const ids = new Set(susCursos.map((c) => c.id));
    const susEstudiantes = filas.filter((f) => f.estudiante.curso_id && ids.has(f.estudiante.curso_id));

    let ok = 0, total = 0, apro = 0, repro = 0;
    for (const id of ids) {
      const a = asistPorCurso.get(id);
      if (a) { ok += a.ok; total += a.total; }
      const n = notasPorCurso.get(id);
      if (n) { apro += n.apro; repro += n.repro; }
    }
    const asistenciaPct = pct(ok, total);
    const aprobacionPct = pct(apro, apro + repro);
    const retencionPct = susEstudiantes.length > 0
      ? 100 - (pct(susEstudiantes.filter((f) => f.estudiante.abandono).length, susEstudiantes.length) ?? 0)
      : null;
    const vig = susEstudiantes.filter((f) => f.cobro.estado !== "inactivo");
    const alDiaPct = vig.length > 0 ? 100 - (pct(vig.filter((f) => f.cobro.estado === "vencido").length, vig.length) ?? 0) : null;

    const partes: [number | null, number][] = [
      [asistenciaPct, 30], [aprobacionPct, 30], [retencionPct, 20], [alDiaPct, 20],
    ];
    const usadas = partes.filter(([v]) => v !== null) as [number, number][];
    const peso = usadas.reduce((s, [, w]) => s + w, 0);
    const puntaje = peso > 0 && susEstudiantes.length > 0
      ? Math.round(usadas.reduce((s, [v, w]) => s + v * w, 0) / peso)
      : null;

    return {
      id: d.id,
      nombre: d.nombres,
      cursos: susCursos.length,
      estudiantes: vig.length,
      asistenciaPct,
      aprobacionPct,
      retencionPct,
      alDiaPct,
      diasAsistidos30: marcasPorDocente.get(d.id) ?? 0,
      sueldo: sueldoPorDocente.get(d.id) ?? 0,
      puntaje,
    };
  });

  // ---- Sugerencias orientativas (reglas simples, no decisiones)
  const sugerencias: Sugerencia[] = [];
  if (tasaCobro !== null && tasaCobro < 70) {
    sugerencias.push({
      tono: "alerta",
      titulo: `Solo se cobró el ${tasaCobro}% de lo esperado este mes`,
      detalle: "Prioriza la cobranza: usa el panel de pagos y envía los avisos por WhatsApp a los vencidos.",
    });
  }
  if (totalSueldos > 0 && margen < 0) {
    sugerencias.push({
      tono: "alerta",
      titulo: "Este mes los ingresos no cubren los sueldos",
      detalle: `Faltan Bs. ${Math.abs(margen).toFixed(2)}. Revisa cobranza pendiente, inscripciones nuevas o el precio de los cursos.`,
    });
  }
  const conInscritos = porCurso.filter((c) => c.inscritos > 0);
  const promedio = conInscritos.length > 0 ? conInscritos.reduce((s, c) => s + c.inscritos, 0) / conInscritos.length : 0;
  for (const c of porCurso) {
    if (promedio > 0 && c.inscritos >= promedio * 1.3 && c.inscritos >= 5 && (c.abandonoPct ?? 0) <= 10) {
      sugerencias.push({
        tono: "oportunidad",
        titulo: `«${c.nombre}» tiene mucha demanda`,
        detalle: `${c.inscritos} inscritos y poco abandono: podrías evaluar subir su mensualidad o abrir otro grupo.`,
      });
    }
    if (promedio > 0 && c.inscritos <= promedio * 0.5 && porCurso.length > 1) {
      sugerencias.push({
        tono: "info",
        titulo: `«${c.nombre}» tiene pocos inscritos`,
        detalle: `${c.inscritos} frente a un promedio de ${promedio.toFixed(1)}: considera promocionarlo más o revisar su horario/precio.`,
      });
    }
  }
  for (const d of porDocente) {
    if (d.puntaje !== null && d.puntaje < 50 && d.estudiantes >= 5) {
      sugerencias.push({
        tono: "alerta",
        titulo: `Revisar el desempeño en los cursos de ${d.nombre}`,
        detalle: `Puntaje ${d.puntaje}/100. Conversa con el docente y revisa asistencia, notas y abandonos de sus cursos.`,
      });
    }
    if (d.estudiantes >= 25) {
      sugerencias.push({
        tono: "info",
        titulo: `${d.nombre} atiende a ${d.estudiantes} estudiantes`,
        detalle: "Carga alta: valora un docente de apoyo o dividir el grupo.",
      });
    }
  }
  if (sugerencias.length === 0) {
    sugerencias.push({
      tono: "info",
      titulo: "Sin alertas por ahora",
      detalle: "Cuando haya más pagos, asistencias y notas registradas, aquí aparecerán recomendaciones.",
    });
  }

  return {
    resumen,
    serieIngresos,
    serieAltas,
    ingresoMes,
    ingresoMesAnterior,
    variacionIngreso,
    ingresoEsperado,
    tasaCobro,
    morososPct,
    activos: vigentes.length,
    abandonos,
    totalSueldos,
    margen,
    porCurso,
    porDocente,
    sugerencias,
  };
}
