import Link from "next/link";
import { AjusteSemaforos } from "@/components/kpis/AjusteSemaforos";
import { Apiladas, Barras, Caja, Columnas, Indicador, Linea, Medidor, Pastel } from "@/components/kpis/Graficas";
import { explicaciones } from "@/lib/kpis-explicaciones";
import type { ClaveIndicador } from "@/lib/semaforo";
import { tiempo } from "@/lib/puntualidad";
import type { Kpis } from "@/lib/kpis";

export const PANELES = {
  resumen: { titulo: "Resumen y decisiones", icono: "⭐", claves: ["aprobacion", "abandono", "puntualidad", "ocupacion", "recaudacion", "morosidad", "margen"] },
  estudiantes: { titulo: "Estudiantes", icono: "🎓", claves: ["aprobacion", "abandono", "asistenciaEstudiantes", "riesgo", "inscripciones"] },
  docentes: { titulo: "Docentes", icono: "👩‍🏫", claves: ["puntualidad", "atraso", "extra", "sinSalida", "asistenciaDocentes"] },
  cursos: { titulo: "Cursos", icono: "📚", claves: ["ocupacion", "cursosVacios", "asistenciaEstudiantes", "aprobacion", "abandono"] },
  finanzas: { titulo: "Dinero", icono: "💰", claves: ["recaudacion", "morosidad", "margen", "variacion"] },
} satisfies Record<string, { titulo: string; icono: string; claves: ClaveIndicador[] }>;

export type NombrePanel = keyof typeof PANELES;

const BASE = "/admin-contenido/kpis";
const bs = (n: number) => `Bs. ${Math.round(n).toLocaleString("es-BO")}`;
const pc = (n: number | null) => (n === null ? "—" : `${n}%`);
const rejilla = "grid gap-3 sm:grid-cols-2 lg:grid-cols-5";
const dos = "grid gap-4 lg:grid-cols-2";
const docenteUrl = (id: string, mes: string) => `${BASE}/docente/${id}?mes=${mes}`;
const top = <T,>(lista: T[], valor: (x: T) => number, n = 6) => [...lista].sort((a, b) => valor(b) - valor(a)).filter((x) => valor(x) > 0).slice(0, n);

interface Decision {
  color: string;
  titulo: string;
  detalle: string;
  href: string;
}

/** Consejos concretos a partir de los datos: qué conviene hacer ahora. */
function decisiones(k: Kpis): Decision[] {
  const lista: Decision[] = [];
  const mejor = [...k.cursos.lista].sort((a, b) => b.ingreso - a.ingreso)[0];
  const flojo = [...k.cursos.lista].sort((a, b) => a.inscritos - b.inscritos)[0];
  const tardon = [...k.docentes.lista].sort((a, b) => b.atraso - a.atraso)[0];
  const extra = [...k.docentes.lista].sort((a, b) => b.extra - a.extra)[0];
  if (k.finanzas.deudores > 0) lista.push({ color: "🔴", titulo: `Cobrar a ${k.finanzas.deudores} estudiante(s) con deuda`, detalle: `Hay cerca de ${bs(k.finanzas.montoDeuda)} sin cobrar (una mensualidad por persona).`, href: "/admin-contenido/cobranza" });
  if (k.estudiantes.enRiesgo.length > 0) lista.push({ color: "🟡", titulo: `Llamar a ${k.estudiantes.enRiesgo.length} estudiante(s) que faltan mucho`, detalle: "Faltaron al 30 % o más de sus clases: podrían abandonar.", href: `${BASE}/estudiantes` });
  if (tardon && tardon.atraso > 0) lista.push({ color: "🔴", titulo: `Conversar con ${tardon.nombre} sobre su puntualidad`, detalle: `Acumula ${tiempo(tardon.atraso)} de atraso en ${k.etiqueta} (${tardon.tarde} día(s)).`, href: docenteUrl(tardon.id, k.mes) });
  if (extra && extra.extra >= 60) lista.push({ color: "🟡", titulo: `Valorar compensar a ${extra.nombre}`, detalle: `Se quedó ${tiempo(extra.extra)} más de su horario en ${k.etiqueta}.`, href: docenteUrl(extra.id, k.mes) });
  if (flojo && flojo.inscritos < 5) lista.push({ color: "🟡", titulo: `Impulsar o reorganizar «${flojo.nombre}»`, detalle: `Solo tiene ${flojo.inscritos} inscrito(s). Promociónalo o únelo con otro horario.`, href: `${BASE}/cursos` });
  if (mejor && mejor.ingreso > 0) lista.push({ color: "🟢", titulo: `«${mejor.nombre}» es tu curso que más ingresa`, detalle: `Lleva cobrados ${bs(mejor.ingreso)}. Considera abrir otro grupo.`, href: `${BASE}/cursos` });
  if (k.finanzas.margen !== null && k.finanzas.margen < 10) lista.push({ color: "🔴", titulo: "La ganancia del mes está muy ajustada", detalle: `Cobrado ${bs(k.finanzas.cobrado)} y sueldos ${bs(k.finanzas.sueldos)}. Revisa cobros pendientes antes de gastar más.`, href: `${BASE}/finanzas` });
  if (k.docentes.sinSalida > 0) lista.push({ color: "🟡", titulo: "Recordar que marquen su salida", detalle: `${k.docentes.sinSalida} marca(s) sin salida: así no se puede calcular el tiempo extra.`, href: `${BASE}/docentes` });
  return lista;
}

export function PanelKpi({ panel, k }: { panel: NombrePanel; k: Kpis }) {
  const u = k.umbrales;
  const e = k.estudiantes;
  const d = k.docentes;
  const c = k.cursos;
  const f = k.finanzas;
  const ruta = (p: NombrePanel) => (p === "resumen" ? BASE : `${BASE}/${p}`);
  const consejos = decisiones(k);
  const x_ = explicaciones(k);
  const h = k.historia;
  const etiquetas = h.map((m) => m.etiqueta);
  const mejorMes = <T extends { etiqueta: string }>(valor: (m: T) => number, lista: T[]) => [...lista].sort((a, b) => valor(b) - valor(a))[0];
  const porciento = (n: number) => `${n}%`;
  const masCobrado = mejorMes((m) => m.cobrado, h);
  const masInscritos = mejorMes((m) => m.inscripciones, h);
  const masAtraso = mejorMes((m) => m.atraso, h);
  const masExtra = mejorMes((m) => m.extra, h);
  const curso = (id: string) => `/secretaria/cursos/${id}`;

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Paneles de indicadores" className="flex flex-wrap gap-2">
        {(Object.keys(PANELES) as NombrePanel[]).map((p) => (
          <Link key={p} href={`${ruta(p)}?mes=${k.mes}`} aria-current={p === panel ? "page" : undefined} className={`rounded-2xl px-4 py-3 text-sm font-extrabold shadow transition-all active:scale-95 ${p === panel ? "bg-azul-brillante text-white" : "bg-white text-azul-oscuro hover:-translate-y-0.5"}`}>
            {PANELES[p].icono} {PANELES[p].titulo}
          </Link>
        ))}
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-bold text-gray-600">Mes:</span>
          {k.meses.map((m) => (
            <Link key={m.clave} href={`${ruta(panel)}?mes=${m.clave}`} className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${m.clave === k.mes ? "bg-azul-oscuro text-white" : "bg-white text-gray-600 ring-1 ring-sky-100"}`}>
              {m.etiqueta}
            </Link>
          ))}
        </div>
        <AjusteSemaforos claves={PANELES[panel].claves} umbrales={u} />
      </div>

      {k.enCurso && k.diaDeHoy <= 10 && (
        <p className="rounded-2xl bg-sky-50 px-4 py-3 text-sm font-semibold text-azul-oscuro ring-1 ring-sky-200">
          ℹ️ El mes recién empieza (hoy es día {k.diaDeHoy}): es normal que los cobros y sueldos del mes se vean en rojo. Para comparar un mes completo, elige el anterior arriba.
        </p>
      )}

      {!k.conPuntualidad && (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800 ring-1 ring-amber-200">
          Falta ejecutar supabase/aplicar_puntualidad.sql: hasta entonces no hay datos de atrasos ni de tiempo extra, y no se pueden guardar límites.
        </p>
      )}

      {panel === "resumen" && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador info={x_.recaudacion} titulo="Cobrado frente a lo esperado" valor={f.recaudacion} mostrar={pc(f.recaudacion)} clave="recaudacion" umbrales={u} href={`${BASE}/finanzas`} />
            <Indicador info={x_.morosidad} titulo="Con deuda vencida" valor={f.morosidad} mostrar={pc(f.morosidad)} clave="morosidad" umbrales={u} href={`${BASE}/finanzas`} />
            <Indicador info={x_.ganancia} titulo="Ganancia después de sueldos" valor={f.margen} mostrar={bs(f.ganancia)} clave="margen" umbrales={u} href={`${BASE}/finanzas`} />
            <Indicador info={x_.aprobacion} titulo="Aprobación" valor={e.aprobacion} mostrar={pc(e.aprobacion)} clave="aprobacion" umbrales={u} href={`${BASE}/estudiantes`} />
            <Indicador info={x_.abandono} titulo="Abandono" valor={e.abandono} mostrar={pc(e.abandono)} clave="abandono" umbrales={u} href={`${BASE}/estudiantes`} />
            <Indicador info={x_.puntualidad} titulo="Puntualidad docente" valor={d.puntualidad} mostrar={pc(d.puntualidad)} clave="puntualidad" umbrales={u} href={`${BASE}/docentes`} />
            <Indicador info={x_.ocupacion} titulo="Cupos ocupados" valor={c.ocupacion} mostrar={pc(c.ocupacion)} clave="ocupacion" umbrales={u} href={`${BASE}/cursos`} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Caja titulo="Cobranza del mes" ayuda="Cuánto se cobró de lo que se esperaba.">
              <Medidor valor={f.recaudacion} clave="recaudacion" umbrales={u} texto={`${bs(f.cobrado)} de ${bs(f.esperado)}`} />
            </Caja>
            <Caja titulo="Puntualidad" ayuda="Llegadas de docentes que no fueron tarde.">
              <Medidor valor={d.puntualidad} clave="puntualidad" umbrales={u} texto={`${d.evaluadas - d.tarde} de ${d.evaluadas} llegadas`} />
            </Caja>
            <Caja titulo="Cupos" ayuda="Qué tan llenos están los cursos.">
              <Medidor valor={c.ocupacion} clave="ocupacion" umbrales={u} texto={`${c.ocupados} de ${c.cupos} lugares`} />
            </Caja>
            <Caja titulo="Aprobación" ayuda="Estudiantes que aprobaron.">
              <Medidor valor={e.aprobacion} clave="aprobacion" umbrales={u} texto={`${e.aprobados} de ${e.aprobados + e.reprobados} notas`} />
            </Caja>
          </div>
          <div className={dos}>
            <Caja titulo="Dinero cobrado cada mes" ayuda="La altura de la línea es lo que entró ese mes." conclusion={masCobrado.cobrado > 0 ? `El mejor mes fue ${masCobrado.etiqueta} con ${bs(masCobrado.cobrado)}.` : undefined}>
              <Linea etiquetas={etiquetas} valores={h.map((m) => m.cobrado)} formato={(n) => n.toLocaleString("es-BO")} color="#059669" />
            </Caja>
            <Caja titulo="Estudiantes nuevos cada mes" ayuda="Cada columna son las inscripciones de ese mes." conclusion={masInscritos.inscripciones > 0 ? `Más inscripciones en ${masInscritos.etiqueta}: ${masInscritos.inscripciones}.` : undefined}>
              <Columnas etiquetas={etiquetas} series={[{ nombre: "Inscripciones", color: "#0250ce", valores: h.map((m) => m.inscripciones) }]} />
            </Caja>
          </div>
          <Caja titulo="Decisiones recomendadas" ayuda="Toca una para ver el detalle.">
            {consejos.length === 0 ? (
              <p className="text-sm text-gray-500">No hay nada urgente. 🎉</p>
            ) : (
              <ul className="grid gap-2 md:grid-cols-2">
                {consejos.map((x) => (
                  <li key={x.titulo}>
                    <Link href={x.href} className="flex h-full gap-3 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200 transition-colors hover:bg-sky-50">
                      <span className="text-xl" aria-hidden>
                        {x.color}
                      </span>
                      <span>
                        <b className="block text-sm text-azul-oscuro">{x.titulo}</b>
                        <span className="text-xs text-gray-600">{x.detalle}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Caja>
        </>
      )}

      {panel === "estudiantes" && (
        <>
          <div className={rejilla}>
            <Indicador info={x_.aprobacion} titulo="Aprobación" valor={e.aprobacion} mostrar={pc(e.aprobacion)} clave="aprobacion" umbrales={u} nota={`${e.aprobados} aprobados · ${e.reprobados} reprobados`} />
            <Indicador info={x_.abandono} titulo="Abandono" valor={e.abandono} mostrar={pc(e.abandono)} clave="abandono" umbrales={u} nota={`${e.abandonaron} dejaron de venir`} />
            <Indicador info={x_.asistencia} titulo="Asistencia" valor={e.asistencia} mostrar={pc(e.asistencia)} clave="asistenciaEstudiantes" umbrales={u} />
            <Indicador info={x_.riesgo} titulo="En riesgo por faltas" valor={e.enRiesgo.length} clave="riesgo" umbrales={u} />
            <Indicador info={x_.inscripciones} titulo="Inscripciones del mes" valor={e.inscripciones} clave="inscripciones" umbrales={u} nota={`${e.activos} estudiantes activos`} />
          </div>
          <div className={dos}>
            <Caja titulo="Aprobados y reprobados" ayuda="De todas las notas finales registradas: verde aprobó, rojo reprobó." conclusion={e.aprobacion === null ? undefined : `De cada 100 notas, ${e.aprobacion} son aprobadas y ${100 - e.aprobacion} reprobadas.`}>
              <Pastel
                unidad="notas finales"
                partes={[
                  { nombre: "Aprobados", valor: e.aprobados, color: "#10b981" },
                  { nombre: "Reprobados", valor: e.reprobados, color: "#ef4444" },
                ]}
              />
            </Caja>
            <Caja titulo="Cómo asisten los estudiantes" ayuda="Todas las casillas marcadas en las listas de asistencia." conclusion={e.asistencia === null ? undefined : `En ${e.asistencia} de cada 100 casillas el estudiante estuvo presente.`}>
              <Pastel
                unidad="casillas de lista"
                partes={[
                  { nombre: "Asistió", valor: e.presentes, color: "#10b981" },
                  { nombre: "Permiso", valor: e.permisos, color: "#f59e0b" },
                  { nombre: "Faltó", valor: e.faltas, color: "#ef4444" },
                ]}
              />
            </Caja>
            <Caja titulo="Asistencia mes a mes" ayuda="Porcentaje de presentes en cada mes. Si baja, hay que averiguar por qué.">
              <Linea etiquetas={etiquetas} valores={h.map((m) => m.asistencia)} formato={porciento} maximo={100} />
            </Caja>
            <Caja titulo="Inscripciones mes a mes" ayuda="Estudiantes nuevos en cada mes." conclusion={masInscritos.inscripciones > 0 ? `El mes con más inscripciones fue ${masInscritos.etiqueta} (${masInscritos.inscripciones}). Conviene hacer publicidad antes de esa fecha.` : undefined}>
              <Columnas etiquetas={etiquetas} series={[{ nombre: "Inscripciones", color: "#0250ce", valores: h.map((m) => m.inscripciones) }]} />
            </Caja>
            <Caja titulo="Abandono por curso" ayuda="Cuántos estudiantes dejaron cada curso. La barra más larga es la que más pierde.">
              <Barras color="bg-rose-500" vacio="Nadie abandonó." datos={top(c.lista, (x) => x.abandonos).map((x) => ({ nombre: x.nombre, valor: x.abandonos, href: curso(x.id) }))} />
            </Caja>
            <Caja titulo="Mejor rendimiento (nota promedio)" ayuda="Promedio de las notas finales de cada curso (sobre 100).">
              <Barras color="bg-emerald-500" datos={top(c.lista, (x) => x.nota ?? 0).map((x) => ({ nombre: x.nombre, valor: x.nota ?? 0, href: curso(x.id) }))} />
            </Caja>
            <Caja titulo="Estudiantes que más faltan" ayuda="Toca un nombre para ver su ficha.">
              <Barras color="bg-amber-500" vacio="Nadie en riesgo." datos={e.enRiesgo.slice(0, 8).map((x) => ({ nombre: x.nombre, valor: Math.round((x.faltas / x.clases) * 100), texto: `${x.faltas} de ${x.clases} clases`, href: `/secretaria/estudiantes/${x.id}` }))} />
            </Caja>
          </div>
        </>
      )}

      {panel === "docentes" && (
        <>
          <div className={rejilla}>
            <Indicador info={x_.puntualidad} titulo="Llegadas puntuales" valor={d.puntualidad} mostrar={pc(d.puntualidad)} clave="puntualidad" umbrales={u} />
            <Indicador info={x_.atraso} titulo="Atraso acumulado" valor={d.atraso} mostrar={tiempo(d.atraso)} clave="atraso" umbrales={u} nota={`${d.tarde} llegada(s) tarde`} />
            <Indicador info={x_.extra} titulo="Tiempo extra" valor={d.extra} mostrar={tiempo(d.extra)} clave="extra" umbrales={u} />
            <Indicador info={x_.sinSalida} titulo="Marcas sin salida" valor={d.sinSalida} clave="sinSalida" umbrales={u} />
            <Indicador info={x_.cumplimiento} titulo="Días cumplidos" valor={d.cumplimiento} mostrar={pc(d.cumplimiento)} clave="asistenciaDocentes" umbrales={u} nota="Según los horarios de sus cursos" />
          </div>
          <div className={dos}>
            <Caja titulo="Cómo están llegando" ayuda={`Cada llegada de ${k.etiqueta} comparada con la hora de la primera clase.`} conclusion={d.evaluadas ? `De ${d.evaluadas} llegadas, ${d.tarde} fueron tarde.` : "Aún no hay llegadas con horario en este mes."}>
              <Pastel
                unidad="llegadas del mes"
                partes={[
                  { nombre: "Temprano", valor: d.temprano, color: "#0ea5e9" },
                  { nombre: "A tiempo", valor: d.aTiempo, color: "#10b981" },
                  { nombre: "Tarde", valor: d.tarde, color: "#ef4444" },
                ]}
              />
            </Caja>
            <Caja titulo="Cada docente: temprano, a tiempo o tarde" ayuda="Los tres números son días: temprano / a tiempo / tarde.">
              <Apiladas
                partes={[
                  { nombre: "Temprano", color: "#0ea5e9" },
                  { nombre: "A tiempo", color: "#10b981" },
                  { nombre: "Tarde", color: "#ef4444" },
                ]}
                filas={d.lista.map((x) => ({ nombre: x.nombre, valores: [x.temprano, x.aTiempo, x.tarde], href: docenteUrl(x.id, k.mes) }))}
              />
            </Caja>
            <Caja titulo="Puntualidad mes a mes" ayuda="Porcentaje de llegadas que no fueron tarde. Mientras más arriba, mejor.">
              <Linea etiquetas={etiquetas} valores={h.map((m) => m.puntualidad)} formato={porciento} maximo={100} />
            </Caja>
            <Caja titulo="Minutos de atraso por mes" ayuda="Suma de los atrasos de todos los docentes." conclusion={masAtraso.atraso > 0 ? `El mes con más atraso fue ${masAtraso.etiqueta}: ${tiempo(masAtraso.atraso)}.` : undefined}>
              <Columnas etiquetas={etiquetas} formato={tiempo} series={[{ nombre: "Atraso", color: "#ef4444", valores: h.map((m) => m.atraso) }]} />
            </Caja>
            <Caja titulo="Tiempo extra por mes" ayuda="Tiempo que se quedaron después de su última clase." conclusion={masExtra.extra > 0 ? `El mes con más tiempo extra fue ${masExtra.etiqueta}: ${tiempo(masExtra.extra)}.` : undefined}>
              <Columnas etiquetas={etiquetas} formato={tiempo} series={[{ nombre: "Extra", color: "#7c3aed", valores: h.map((m) => m.extra) }]} />
            </Caja>
            <Caja titulo="Más atrasos" ayuda="Toca un nombre para ver todas sus asistencias.">
              <Barras color="bg-rose-500" vacio="Nadie llegó tarde. 🎉" datos={top(d.lista, (x) => x.atraso).map((x) => ({ nombre: x.nombre, valor: x.atraso, texto: `${tiempo(x.atraso)} · ${x.tarde} vez/veces`, href: docenteUrl(x.id, k.mes) }))} />
            </Caja>
            <Caja titulo="Quién llega más temprano">
              <Barras color="bg-sky-500" datos={top(d.lista, (x) => x.temprano).map((x) => ({ nombre: x.nombre, valor: x.temprano, texto: `${x.temprano} día(s) · ${tiempo(x.antes)} antes`, href: docenteUrl(x.id, k.mes) }))} />
            </Caja>
            <Caja titulo="Quién se queda más tiempo (extra)">
              <Barras color="bg-violet-500" datos={top(d.lista, (x) => x.extra).map((x) => ({ nombre: x.nombre, valor: x.extra, texto: tiempo(x.extra), href: docenteUrl(x.id, k.mes) }))} />
            </Caja>
          </div>
          <Caja titulo="Todos los docentes" ayuda="Entre paréntesis: días marcados en el mes.">
            <div className="flex flex-wrap gap-2">
              {d.lista.map((x) => (
                <Link key={x.id} href={docenteUrl(x.id, k.mes)} className="rounded-xl bg-sky-50 px-3 py-2 text-sm font-bold text-azul-oscuro ring-1 ring-sky-100 hover:bg-sky-100">
                  {x.nombre} ({x.marcas})
                </Link>
              ))}
            </div>
          </Caja>
        </>
      )}

      {panel === "cursos" && (
        <>
          <div className={rejilla}>
            <Indicador info={x_.ocupacion} titulo="Cupos ocupados" valor={c.ocupacion} mostrar={pc(c.ocupacion)} clave="ocupacion" umbrales={u} />
            <Indicador info={x_.cursosVacios} titulo="Cursos con pocos inscritos" valor={c.vacios} clave="cursosVacios" umbrales={u} nota="Menos de 5" />
            <Indicador info={x_.asistencia} titulo="Asistencia general" valor={e.asistencia} mostrar={pc(e.asistencia)} clave="asistenciaEstudiantes" umbrales={u} />
            <Indicador info={x_.aprobacion} titulo="Aprobación general" valor={e.aprobacion} mostrar={pc(e.aprobacion)} clave="aprobacion" umbrales={u} />
            <Indicador info={x_.abandono} titulo="Abandono general" valor={e.abandono} mostrar={pc(e.abandono)} clave="abandono" umbrales={u} />
          </div>
          <div className={dos}>
            <Caja titulo="Cursos que más ingresan" ayuda="Todo lo cobrado a sus estudiantes (si alguien lleva dos cursos, se reparte).">
              <Barras color="bg-emerald-500" datos={top(c.lista, (x) => x.ingreso, 8).map((x) => ({ nombre: x.nombre, valor: x.ingreso, texto: `${bs(x.ingreso)} · ${x.inscritos} alumnos`, href: curso(x.id) }))} />
            </Caja>
            <Caja titulo="Siguen y abandonaron, por curso" ayuda="Los dos números son: siguen cursando / abandonaron.">
              <Apiladas
                partes={[
                  { nombre: "Siguen", color: "#10b981" },
                  { nombre: "Abandonaron", color: "#ef4444" },
                ]}
                filas={c.lista.map((x) => ({ nombre: x.nombre, valores: [x.inscritos, x.abandonos], href: curso(x.id) }))}
              />
            </Caja>
            <Caja titulo="Inscritos por curso" ayuda="Estudiantes que siguen cursando.">
              <Barras datos={top(c.lista, (x) => x.inscritos, 8).map((x) => ({ nombre: x.nombre, valor: x.inscritos, href: curso(x.id) }))} />
            </Caja>
            <Caja titulo="Donde asisten más seguido" ayuda="Porcentaje de presentes en las listas de cada curso.">
              <Barras color="bg-sky-500" datos={top(c.lista, (x) => x.asistencia ?? 0, 8).map((x) => ({ nombre: x.nombre, valor: x.asistencia ?? 0, texto: `${x.asistencia}%`, href: curso(x.id) }))} />
            </Caja>
            <Caja titulo="Cupos ocupados por curso" ayuda="100 % significa que ya no hay lugar.">
              <Barras color="bg-violet-500" datos={top(c.lista, (x) => x.ocupacion ?? 0, 8).map((x) => ({ nombre: x.nombre, valor: x.ocupacion ?? 0, texto: `${x.ocupacion}%`, href: curso(x.id) }))} />
            </Caja>
          </div>
        </>
      )}

      {panel === "finanzas" && (
        <>
          <div className={rejilla}>
            <Indicador info={x_.cobrado} titulo="Cobrado en el mes" valor={f.recaudacion} mostrar={bs(f.cobrado)} clave="recaudacion" umbrales={u} nota={`${pc(f.recaudacion)} de ${bs(f.esperado)} esperados`} />
            <Indicador info={x_.variacion} titulo="Frente al mes anterior" valor={f.variacion} mostrar={f.variacion === null ? "—" : `${f.variacion > 0 ? "+" : ""}${f.variacion}%`} clave="variacion" umbrales={u} nota={`Antes: ${bs(f.cobradoAnterior)}`} />
            <Indicador info={x_.deudores} titulo="Con deuda vencida" valor={f.morosidad} mostrar={String(f.deudores)} clave="morosidad" umbrales={u} nota={`${bs(f.montoDeuda)} por cobrar`} href="/admin-contenido/cobranza" />
            <Indicador info={x_.sueldos} titulo="Sueldos del mes" valor={f.margen} mostrar={bs(f.sueldos)} clave="margen" umbrales={u} href="/secretaria/pagos-docentes" />
            <Indicador info={x_.ganancia} titulo="Ganancia" valor={f.margen} mostrar={bs(f.ganancia)} clave="margen" umbrales={u} nota="Cobrado menos sueldos (sin otros gastos)" />
          </div>
          <div className={dos}>
            <Caja titulo="Lo que entró frente a los sueldos" ayuda="Verde: cobrado cada mes. Naranja: sueldos (los actuales). Si el naranja es más alto, ese mes se perdió." conclusion={`En ${k.etiqueta} entraron ${bs(f.cobrado)} y los sueldos suman ${bs(f.sueldos)}.`}>
              <Columnas
                etiquetas={etiquetas}
                formato={bs}
                series={[
                  { nombre: "Cobrado", color: "#10b981", valores: h.map((m) => m.cobrado) },
                  { nombre: "Sueldos", color: "#f59e0b", valores: h.map(() => f.sueldos) },
                ]}
              />
            </Caja>
            <Caja titulo="Ganancia o pérdida por mes" ayuda="Cobrado menos sueldos. Por debajo de cero es pérdida.">
              <Linea etiquetas={etiquetas} valores={h.map((m) => (m.cobrado > 0 ? m.cobrado - f.sueldos : null))} formato={(n) => n.toLocaleString("es-BO")} />
            </Caja>
            <Caja titulo="Cobrado y pendiente del mes" ayuda="De todas las mensualidades que deberían entrar: verde ya está cobrado, naranja todavía no." conclusion={f.recaudacion === null ? undefined : `Falta cobrar ${bs(Math.max(0, f.esperado - f.cobrado))} de ${bs(f.esperado)}.`}>
              <Pastel
                unidad="Bs esperados"
                partes={[
                  { nombre: "Cobrado (Bs)", valor: Math.round(f.cobrado), color: "#10b981" },
                  { nombre: "Falta cobrar (Bs)", valor: Math.max(0, Math.round(f.esperado - f.cobrado)), color: "#f59e0b" },
                ]}
              />
            </Caja>
            <Caja titulo="Quiénes deben" ayuda="Toca un nombre para cobrarle.">
              <Barras color="bg-rose-500" vacio="Nadie debe. 🎉" datos={f.estudiantesDeuda.map((x) => ({ nombre: x.nombre, valor: x.monto, texto: bs(x.monto), href: `/secretaria/estudiantes/${x.id}#pago` }))} />
            </Caja>
            <Caja titulo="Cursos que más ingresan">
              <Barras datos={top(c.lista, (x) => x.ingreso).map((x) => ({ nombre: x.nombre, valor: x.ingreso, texto: bs(x.ingreso) }))} />
            </Caja>
          </div>
        </>
      )}
    </div>
  );
}
