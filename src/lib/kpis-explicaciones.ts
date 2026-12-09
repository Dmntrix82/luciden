import type { InfoIndicador } from "@/components/kpis/Explicacion";
import type { Kpis } from "@/lib/kpis";
import { tiempo } from "@/lib/puntualidad";

const bs = (n: number) => `Bs. ${Math.round(n).toLocaleString("es-BO")}`;
const pc = (n: number | null) => (n === null ? "sin datos" : `${n}%`);

/** Qué mide cada indicador y con qué números salió. */
export function explicaciones(k: Kpis): Record<string, InfoIndicador> {
  const { estudiantes: e, docentes: d, cursos: c, finanzas: f, etiqueta } = k;
  const notas = e.aprobados + e.reprobados;
  return {
    recaudacion: { mide: "De todas las mensualidades que deberían entrar en un mes, cuánto entró.", formula: "Cobrado en el mes ÷ suma de las mensualidades de los estudiantes activos × 100", datos: `${bs(f.cobrado)} ÷ ${bs(f.esperado)} = ${pc(f.recaudacion)}` },
    cobrado: { mide: `Todo el dinero registrado como pago en ${etiqueta}.`, formula: "Suma de los pagos con fecha dentro del mes. El porcentaje compara con las mensualidades esperadas.", datos: `${bs(f.cobrado)} de ${bs(f.esperado)} = ${pc(f.recaudacion)}` },
    morosidad: { mide: "Cuántos estudiantes activos tienen su mensualidad vencida hoy.", formula: "Estudiantes con deuda vencida ÷ estudiantes activos × 100", datos: `${f.deudores} ÷ ${e.activos} = ${pc(f.morosidad)}` },
    deudores: { mide: "Estudiantes que hoy no deberían ingresar hasta pagar.", formula: "Se cuentan los que tienen la mensualidad vencida. El monto es una mensualidad por cada uno.", datos: `${f.deudores} estudiante(s), ${bs(f.montoDeuda)} · ${pc(f.morosidad)} de los activos` },
    ganancia: { mide: "Lo que queda después de pagar sueldos. No descuenta alquiler, luz ni otros gastos.", formula: "Cobrado en el mes − sueldos mensuales. El semáforo usa la ganancia como % de lo cobrado.", datos: `${bs(f.cobrado)} − ${bs(f.sueldos)} = ${bs(f.ganancia)}` },
    sueldos: { mide: "Lo que cuesta pagar a los docentes en un mes.", formula: "Suma de los sueldos anotados en «Pagos a docentes». El color indica si lo cobrado alcanza.", datos: `${bs(f.sueldos)} de sueldos frente a ${bs(f.cobrado)} cobrados` },
    variacion: { mide: "Si entró más o menos dinero que el mes anterior.", formula: "(Cobrado este mes − cobrado el mes anterior) ÷ cobrado el mes anterior × 100", datos: `(${bs(f.cobrado)} − ${bs(f.cobradoAnterior)}) ÷ ${bs(f.cobradoAnterior)} = ${pc(f.variacion)}` },
    aprobacion: { mide: "De los estudiantes con nota final, cuántos aprobaron.", formula: "Notas aprobadas ÷ (aprobadas + reprobadas) × 100", datos: `${e.aprobados} ÷ ${notas} = ${pc(e.aprobacion)}` },
    abandono: { mide: "Cuántos de los inscritos dejaron de venir (marcados como abandono).", formula: "Estudiantes que abandonaron ÷ todos los inscritos × 100", datos: `${e.abandonaron} ÷ ${e.total} = ${pc(e.abandono)}` },
    asistencia: { mide: "Qué tanto vienen a clase, según las listas de asistencia.", formula: "Casillas «asistió» ÷ todas las casillas marcadas × 100", datos: `${e.presentes} ÷ ${e.clases} = ${pc(e.asistencia)}` },
    riesgo: { mide: "Estudiantes activos que faltan tanto que podrían abandonar.", formula: "Se cuentan quienes tienen al menos 4 clases en lista y faltaron al 30 % o más.", datos: `${e.enRiesgo.length} estudiante(s)` },
    inscripciones: { mide: `Estudiantes nuevos en ${etiqueta}.`, formula: "Se cuentan los que tienen fecha de inscripción dentro del mes.", datos: `${e.inscripciones} inscripción(es)` },
    puntualidad: { mide: `Cuántas llegadas de docentes en ${etiqueta} fueron temprano o a tiempo.`, formula: "(Llegadas temprano + a tiempo) ÷ llegadas con horario × 100", datos: `${d.evaluadas - d.tarde} ÷ ${d.evaluadas} = ${pc(d.puntualidad)}` },
    atraso: { mide: `Todo el tiempo que se perdió por llegar tarde en ${etiqueta}.`, formula: "Suma de los minutos de atraso de cada llegada tarde (desde la hora de clase). 60 min = 1 h.", datos: `${d.tarde} llegada(s) tarde = ${tiempo(d.atraso)}` },
    extra: { mide: `Tiempo que los docentes se quedaron después de su última clase en ${etiqueta}.`, formula: "Suma de (hora de salida − hora en que terminaba su última clase)", datos: tiempo(d.extra) },
    sinSalida: { mide: "Días en que un docente marcó entrada y no marcó salida.", formula: "Se cuentan las marcas de días anteriores sin hora de salida.", datos: `${d.sinSalida} marca(s)` },
    cumplimiento: { mide: "Si los docentes vinieron los días que tenían clase.", formula: "Días marcados ÷ días que les tocaba según sus horarios × 100", datos: `${d.cumplidos} ÷ ${d.esperados} = ${pc(d.cumplimiento)}` },
    ocupacion: { mide: "Qué tan llenos están los cursos que tienen un cupo definido.", formula: "Inscritos ÷ cupos totales × 100", datos: `${c.ocupados} ÷ ${c.cupos} = ${pc(c.ocupacion)}` },
    cursosVacios: { mide: "Cursos activos con muy pocos estudiantes.", formula: "Se cuentan los cursos activos con menos de 5 inscritos.", datos: `${c.vacios} de ${c.lista.length} cursos` },
  };
}
