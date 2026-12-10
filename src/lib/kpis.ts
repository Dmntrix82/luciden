import { cargarLiquidacion } from "@/lib/pagos-docentes";
import "server-only";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { docentesSuspendidos } from "@/lib/docentes-estado";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { obtenerCobranza, apellidosNombres } from "@/lib/panel-datos";
import { etiquetaMes, hoyBolivia, ultimosMeses } from "@/lib/bolivia";
import type { Umbral } from "@/lib/semaforo";

/** Supabase entrega máximo 1000 filas por consulta: se pide por tandas. */
async function todas<T>(pedir: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null }>) {
  const filas: T[] = [];
  for (let i = 0; ; i += 1000) {
    const { data } = await pedir(i, i + 999);
    filas.push(...(data ?? []));
    if (!data || data.length < 1000) return filas;
  }
}

const pct = (parte: number, total: number) => (total > 0 ? Math.round((parte / total) * 100) : null);

/** Todos los indicadores de la dirección. «mes» es AAAA-MM para la parte de docentes y finanzas. */
export async function calcularKpis(mesPedido?: string) {
  const usuario = await obtenerUsuarioActual();
  if (!usuario?.perfil?.activo || !["admin_contenido", "admin_db"].includes(usuario.perfil.rol)) {
    throw new Error("Sin permiso");
  }
  const admin = crearClienteAdmin();
  const hoy = hoyBolivia();
  const meses = ultimosMeses(hoy, 6);
  const mes = mesPedido && meses.includes(mesPedido) ? mesPedido : meses[meses.length - 1];
  const anterior = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)) - 2, 1)).toISOString().slice(0, 7);
  const finDeMes = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0)).toISOString().slice(0, 10);
  const primerDia = `${mes}-01`;

  const [{ filas, resumen }, cursos, docentes, horarios, sueldos, pagos, cuentasCurso, asistencias, notas, marcas, extras, config] = await Promise.all([
    obtenerCobranza(),
    todas((i, f) => admin.from("cursos").select("id, nombre, docente_id, activo, cupo_total").order("id").range(i, f)),
    todas((i, f) => admin.from("docentes").select("id, nombres").order("id").range(i, f)),
    todas((i, f) => admin.from("curso_horarios").select("curso_id, dia_semana").order("id").range(i, f)),
    admin.from("docente_sueldos").select("docente_id, monto_mensual"),
    todas((i, f) => admin.from("pagos").select("estudiante_id, inscripcion_id, monto, fecha_pago").order("id").range(i, f)),
    todas((i, f) => admin.from("inscripciones").select("*").order("id").range(i, f)),
    todas((i, f) => admin.from("asistencias").select("curso_id, estudiante_id, estado, fecha").order("id").range(i, f)),
    todas((i, f) => admin.from("calificaciones").select("curso_id, estado, nota_final").order("id").range(i, f)),
    todas((i, f) => admin.from("asistencia_docentes").select("*").gte("fecha", `${meses[0]}-01`).order("id").range(i, f)),
    todas((i, f) => admin.from("estudiante_cursos").select("estudiante_id, curso_id").order("estudiante_id").range(i, f)),
    admin.from("config_sistema").select("clave, valor"),
  ]);

  const marcasMes = marcas.filter((x) => x.fecha >= primerDia && x.fecha <= finDeMes);
  const ajustes = new Map((config.data ?? []).map((c) => [c.clave, c.valor]));
  const umbrales = (ajustes.get("umbrales_kpi") ?? {}) as Record<string, Umbral>;
  /** false si todavía no se ejecutó el SQL de puntualidad. */
  const conPuntualidad = !config.error;
  const nombreCurso = new Map(cursos.map((c) => [c.id, c.nombre]));

  /* ---------- Estudiantes ---------- */
  const abandonaron = filas.filter((f) => f.estudiante.abandono);
  const activos = filas.filter((f) => !f.estudiante.abandono);
  const aprobados = notas.filter((n) => n.estado === "aprobado").length;
  const reprobados = notas.filter((n) => n.estado === "reprobado").length;
  const porEstudiante = new Map<string, { total: number; faltas: number }>();
  const porCursoAsist = new Map<string, { total: number; presentes: number }>();
  for (const a of asistencias) {
    const e = porEstudiante.get(a.estudiante_id) ?? { total: 0, faltas: 0 };
    e.total++;
    if (a.estado === "falta") e.faltas++;
    porEstudiante.set(a.estudiante_id, e);
    const c = porCursoAsist.get(a.curso_id) ?? { total: 0, presentes: 0 };
    c.total++;
    if (a.estado === "presente" || a.estado === "atrasado") c.presentes++;
    porCursoAsist.set(a.curso_id, c);
  }
  const enRiesgo = activos
    .map((f) => ({ f, a: porEstudiante.get(f.estudiante.id) }))
    .filter((x) => x.a && x.a.total >= 4 && x.a.faltas / x.a.total >= 0.3)
    .map((x) => ({ id: x.f.estudiante.id, nombre: apellidosNombres(x.f.estudiante), curso: x.f.cursoNombre ?? "—", faltas: x.a!.faltas, clases: x.a!.total }))
    .sort((a, b) => b.faltas / b.clases - a.faltas / a.clases);
  const presentesTotal = [...porCursoAsist.values()].reduce((s, c) => s + c.presentes, 0);
  const inscripciones = filas.filter((f) => f.estudiante.fecha_inscripcion?.startsWith(mes)).length;

  /* ---------- Cursos ---------- */
  const cursosDe = new Map<string, Set<string>>();
  for (const f of filas) if (f.estudiante.curso_id) cursosDe.set(f.estudiante.id, new Set([f.estudiante.curso_id]));
  for (const x of extras) cursosDe.set(x.estudiante_id, (cursosDe.get(x.estudiante_id) ?? new Set()).add(x.curso_id));
  const estudiantePorId = new Map(filas.map((f) => [f.estudiante.id, f.estudiante]));
  // Lo cobrado a cada curso sale de sus propias cuentas (los pagos antiguos sin curso se reparten entre los cursos del estudiante)
  const cursoDeInscripcion = new Map(cuentasCurso.map((i) => [i.id, i.curso_id]));
  const ingresoCurso = new Map<string, number>();
  for (const p of pagos) {
    const directo = p.inscripcion_id ? cursoDeInscripcion.get(p.inscripcion_id) : undefined;
    if (directo) {
      ingresoCurso.set(directo, (ingresoCurso.get(directo) ?? 0) + Number(p.monto));
      continue;
    }
    const lista = cursosDe.get(p.estudiante_id);
    if (!lista?.size) continue;
    for (const c of lista) ingresoCurso.set(c, (ingresoCurso.get(c) ?? 0) + Number(p.monto) / lista.size);
  }
  const listaCursos = cursos
    .filter((c) => c.activo)
    .map((c) => {
      const delCurso = filas.filter((f) => cursosDe.get(f.estudiante.id)?.has(c.id));
      const inscritos = delCurso.filter((f) => !f.estudiante.abandono).length;
      const a = porCursoAsist.get(c.id);
      const calificados = notas.filter((n) => n.curso_id === c.id && n.nota_final !== null);
      return {
        id: c.id,
        nombre: c.nombre,
        inscritos,
        abandonos: delCurso.length - inscritos,
        ocupacion: c.cupo_total ? Math.round((inscritos / c.cupo_total) * 100) : null,
        asistencia: a ? pct(a.presentes, a.total) : null,
        nota: calificados.length ? Math.round(calificados.reduce((s, n) => s + Number(n.nota_final), 0) / calificados.length) : null,
        ingreso: Math.round(ingresoCurso.get(c.id) ?? 0),
      };
    });
  const conCupo = cursos.filter((c) => c.activo && c.cupo_total);
  const ocupacion = pct(
    conCupo.reduce((s, c) => s + (listaCursos.find((x) => x.id === c.id)?.inscritos ?? 0), 0),
    conCupo.reduce((s, c) => s + (c.cupo_total ?? 0), 0)
  );

  /* ---------- Docentes (del mes elegido) ---------- */
  const diasDe = new Map<string, Set<number>>();
  for (const h of horarios) {
    const curso = cursos.find((c) => c.id === h.curso_id && c.activo);
    if (curso?.docente_id) diasDe.set(curso.docente_id, (diasDe.get(curso.docente_id) ?? new Set()).add(h.dia_semana));
  }
  const diasTranscurridos: number[] = [];
  for (let d = new Date(`${primerDia}T00:00:00Z`); d.toISOString().slice(0, 10) <= (finDeMes < hoy ? finDeMes : hoy); d.setUTCDate(d.getUTCDate() + 1)) {
    diasTranscurridos.push(((d.getUTCDay() + 6) % 7) + 1);
  }
  const suspendidos = await docentesSuspendidos();
  const listaDocentes = docentes.filter((d) => !suspendidos.has(d.id)).map((d) => {
    const m = marcasMes.filter((x) => x.docente_id === d.id);
    const esperados = diasTranscurridos.filter((dia) => diasDe.get(d.id)?.has(dia)).length;
    return {
      id: d.id,
      nombre: d.nombres,
      marcas: new Set(m.map((x) => x.fecha)).size,
      esperados,
      tarde: m.filter((x) => x.estado_llegada === "tarde").length,
      temprano: m.filter((x) => x.estado_llegada === "temprano").length,
      aTiempo: m.filter((x) => x.estado_llegada === "a_tiempo").length,
      atraso: m.reduce((s, x) => s + (x.minutos_atraso ?? 0), 0),
      antes: m.reduce((s, x) => s + (x.minutos_antes ?? 0), 0),
      extra: m.reduce((s, x) => s + (x.minutos_extra ?? 0), 0),
      sinSalida: m.filter((x) => !x.hora_salida && x.fecha < hoy).length,
    };
  });
  const suma = (k: "tarde" | "temprano" | "aTiempo" | "atraso" | "extra" | "sinSalida" | "esperados") => listaDocentes.reduce((s, d) => s + d[k], 0);
  const evaluadas = suma("tarde") + suma("temprano") + suma("aTiempo");
  const cumplidos = listaDocentes.reduce((s, d) => s + Math.min(d.marcas, d.esperados), 0);

  /* ---------- Finanzas ---------- */
  const ingresoMes = (clave: string) => pagos.filter((p) => p.fecha_pago.startsWith(clave)).reduce((s, p) => s + Number(p.monto), 0);
  const cobrado = ingresoMes(mes);
  const cobradoAnterior = ingresoMes(anterior);
  const esperado = cuentasCurso.length > 0 ? cuentasCurso.filter((i) => i.estado === "activa").reduce((s, i) => s + Number(i.mensualidad), 0) : activos.reduce((s, f) => s + Number(f.estudiante.mensualidad), 0);
  // Sueldos del mes = lo calculado en «Pagos a docentes» (horas reales × tarifa); si aún no hay tarifas, el sueldo fijo anotado antes
  const liquidacion = await cargarLiquidacion(mes).catch(() => null);
  const sueldoFijo = (sueldos.data ?? []).reduce((s, x) => s + Number(x.monto_mensual), 0);
  const totalSueldos = liquidacion && liquidacion.totales.total > 0 ? liquidacion.totales.total : sueldoFijo;
  const deuda = filas.filter((f) => f.cobro.estado === "vencido");

  /* ---------- Evolución de los últimos 6 meses ---------- */
  const historia = meses.map((m) => {
    const deDocentes = marcas.filter((x) => x.fecha.startsWith(m));
    const evaluadasMes = deDocentes.filter((x) => x.estado_llegada);
    const deAlumnos = asistencias.filter((a) => a.fecha.startsWith(m));
    return {
      etiqueta: etiquetaMes(m),
      inscripciones: filas.filter((f) => f.estudiante.fecha_inscripcion?.startsWith(m)).length,
      asistencia: pct(deAlumnos.filter((a) => a.estado === "presente" || a.estado === "atrasado").length, deAlumnos.length),
      puntualidad: pct(evaluadasMes.filter((x) => x.estado_llegada !== "tarde").length, evaluadasMes.length),
      atraso: deDocentes.reduce((s, x) => s + (x.minutos_atraso ?? 0), 0),
      extra: deDocentes.reduce((s, x) => s + (x.minutos_extra ?? 0), 0),
      cobrado: ingresoMes(m),
    };
  });
  const enCurso = mes === meses[meses.length - 1];

  return {
    historia,
    /** true si el mes elegido todavía no termina. */
    enCurso,
    diaDeHoy: Number(hoy.slice(8)),
    mes,
    meses: meses.map((m) => ({ clave: m, etiqueta: etiquetaMes(m) })),
    etiqueta: etiquetaMes(mes),
    umbrales,
    conPuntualidad,
    nombreCurso,
    estudiantes: {
      activos: activos.length,
      total: filas.length,
      presentes: presentesTotal,
      permisos: asistencias.filter((a) => a.estado === "permiso").length,
      faltas: asistencias.filter((a) => a.estado === "falta").length,
      clases: asistencias.length,
      abandonaron: abandonaron.length,
      aprobados,
      reprobados,
      aprobacion: pct(aprobados, aprobados + reprobados),
      abandono: pct(abandonaron.length, filas.length),
      asistencia: pct(presentesTotal, asistencias.length),
      enRiesgo,
      inscripciones,
    },
    cursos: {
      lista: listaCursos,
      ocupacion,
      ocupados: conCupo.reduce((s, c) => s + (listaCursos.find((x) => x.id === c.id)?.inscritos ?? 0), 0),
      cupos: conCupo.reduce((s, c) => s + (c.cupo_total ?? 0), 0),
      vacios: listaCursos.filter((c) => c.inscritos < 5).length,
    },
    docentes: {
      lista: listaDocentes,
      puntualidad: pct(suma("temprano") + suma("aTiempo"), evaluadas),
      tarde: suma("tarde"),
      temprano: suma("temprano"),
      aTiempo: suma("aTiempo"),
      atraso: suma("atraso"),
      extra: suma("extra"),
      sinSalida: suma("sinSalida"),
      cumplimiento: pct(cumplidos, suma("esperados")),
      evaluadas,
      cumplidos,
      esperados: suma("esperados"),
    },
    finanzas: {
      cobrado,
      cobradoAnterior,
      variacion: cobradoAnterior > 0 ? Math.round(((cobrado - cobradoAnterior) / cobradoAnterior) * 100) : null,
      esperado,
      recaudacion: pct(cobrado, esperado),
      morosidad: pct(resumen.vencido, activos.length),
      deudores: deuda.length,
      montoDeuda: deuda.reduce((s, f) => s + Number(f.estudiante.mensualidad), 0),
      sueldos: totalSueldos,
      ganancia: cobrado - totalSueldos,
      margen: cobrado > 0 ? Math.round(((cobrado - totalSueldos) / cobrado) * 100) : totalSueldos > 0 ? -100 : null,
      historial: meses.map((m) => ({ etiqueta: etiquetaMes(m), valor: ingresoMes(m) })),
      estudiantesDeuda: estudiantePorId.size ? deuda.slice(0, 12).map((f) => ({ id: f.estudiante.id, nombre: apellidosNombres(f.estudiante), monto: Number(f.estudiante.mensualidad) })) : [],
    },
  };
}

export type Kpis = Awaited<ReturnType<typeof calcularKpis>>;
