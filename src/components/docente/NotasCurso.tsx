"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  calcularFila,
  formatoNota,
  resumirCurso,
  sumaPorcentajes,
  type Evaluacion,
  type EstudianteNotas,
} from "@/lib/notas-calculo";
import {
  cerrarConfiguracion,
  crearEvaluacion,
  editarEvaluacion,
  eliminarEvaluacion,
  guardarNotaEvaluacion,
  guardarNotaMinima,
  marcarAbandono,
} from "@/lib/actions/notas";

type Guardado = "ok" | "guardando" | "error";

function Ventana({ titulo, onCerrar, children }: { titulo: string; onCerrar: () => void; children: React.ReactNode }) {
  return createPortal(
    <div className="fixed inset-0 z-[100] grid place-items-center bg-azul-oscuro/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={titulo} onClick={onCerrar}>
      <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-extrabold text-azul-oscuro">{titulo}</h3>
        {children}
      </div>
    </div>,
    document.body
  );
}

type Dialogo =
  | { tipo: "evaluacion"; editar: Evaluacion | null }
  | { tipo: "eliminar"; evaluacion: Evaluacion }
  | { tipo: "abandono"; estudiante: { id: string; nombre: string }; quitar: boolean }
  | { tipo: "minima" }
  | null;

export function NotasCurso({
  cursoId,
  evaluaciones,
  estudiantes,
  notaMinima,
  cerrada,
  puedeEditar,
  faltaSql,
}: {
  cursoId: string;
  evaluaciones: Evaluacion[];
  estudiantes: EstudianteNotas[];
  notaMinima: number;
  cerrada: boolean;
  puedeEditar: boolean;
  faltaSql: boolean;
}) {
  const router = useRouter();
  // Las notas y los abandonos viven aquí mientras se escribe; el servidor guarda cada cambio al instante
  const [notas, setNotas] = useState<Record<string, Record<string, number>>>(() => Object.fromEntries(estudiantes.map((e) => [e.id, e.notas])));
  const [abandonos, setAbandonos] = useState<Set<string>>(() => new Set(estudiantes.filter((e) => e.abandono).map((e) => e.id)));
  const [textos, setTextos] = useState<Record<string, string>>({}); // lo que se está tecleando, por casilla
  const [guardado, setGuardado] = useState<Guardado>("ok");
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const pendientes = useRef(0);
  const temporizadores = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [, iniciar] = useTransition();

  const minima = notaMinima;
  const filas = useMemo(
    () => estudiantes.map((e) => calcularFila({ ...e, abandono: abandonos.has(e.id), notas: notas[e.id] ?? {} }, evaluaciones, minima)),
    [estudiantes, abandonos, notas, evaluaciones, minima]
  );
  const resumen = useMemo(() => resumirCurso(filas), [filas]);
  const suma = sumaPorcentajes(evaluaciones);
  const falta = Math.round((100 - suma) * 100) / 100;

  // Avisa si intenta salir con notas todavía sin guardar
  useEffect(() => {
    const alSalir = (e: BeforeUnloadEvent) => {
      if (pendientes.current > 0 || temporizadores.current.size > 0) e.preventDefault();
    };
    window.addEventListener("beforeunload", alSalir);
    return () => window.removeEventListener("beforeunload", alSalir);
  }, []);

  function enviar(evaluacionId: string, estudianteId: string, valor: string) {
    pendientes.current += 1;
    setGuardado("guardando");
    iniciar(async () => {
      const r = await guardarNotaEvaluacion(cursoId, evaluacionId, estudianteId, valor);
      pendientes.current -= 1;
      if (r.error) {
        setGuardado("error");
        setErrorGuardado(r.error);
      } else if (pendientes.current === 0) {
        setGuardado("ok");
        setErrorGuardado(null);
      }
    });
  }

  function cambiarNota(evaluacionId: string, estudianteId: string, texto: string) {
    const clave = `${evaluacionId}|${estudianteId}`;
    const limpio = texto.replace(",", ".").replace(/[^0-9.]/g, "");
    setTextos((t) => ({ ...t, [clave]: limpio }));
    const n = limpio === "" ? null : Number(limpio);
    const valida = n === null || (Number.isFinite(n) && n >= 0 && n <= 100);
    if (valida) {
      setNotas((prev) => {
        const fila = { ...(prev[estudianteId] ?? {}) };
        if (n === null) delete fila[evaluacionId];
        else fila[evaluacionId] = n;
        return { ...prev, [estudianteId]: fila };
      });
    }
    // Se guarda sola poco después de dejar de escribir (y también al salir de la casilla)
    const previo = temporizadores.current.get(clave);
    if (previo) clearTimeout(previo);
    if (!valida) return;
    temporizadores.current.set(
      clave,
      setTimeout(() => {
        temporizadores.current.delete(clave);
        enviar(evaluacionId, estudianteId, limpio);
      }, 700)
    );
  }

  function salirDeCasilla(evaluacionId: string, estudianteId: string) {
    const clave = `${evaluacionId}|${estudianteId}`;
    const t = temporizadores.current.get(clave);
    if (t) {
      clearTimeout(t);
      temporizadores.current.delete(clave);
      const valor = textos[clave] ?? "";
      const n = valor === "" ? null : Number(valor);
      if (n === null || (Number.isFinite(n) && n >= 0 && n <= 100)) enviar(evaluacionId, estudianteId, valor);
    }
    setTextos((t2) => {
      const { [clave]: _quitar, ...resto } = t2;
      void _quitar;
      return resto;
    });
  }

  const bloqueado = !puedeEditar;
  const sinColumnas = evaluaciones.length === 0;

  return (
    <div className="flex flex-col gap-4">
      {faltaSql && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800 ring-1 ring-amber-200">Falta un paso del administrador: ejecutar aplicar_pagos_notas.sql en Supabase para poder guardar notas.</p>}

      {/* Resumen del curso */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Indicador icono="🎓" titulo="Promedio del curso" valor={resumen.promedio === null ? "—" : `${formatoNota(resumen.promedio)}%`} detalle={resumen.promedio === null ? "Sin notas completas" : resumen.promedio >= minima ? "Aprobado" : "Reprobado"} clase="from-sky-50 to-sky-100 text-azul-oscuro" />
        <Indicador icono="✅" titulo="Aprobados" valor={String(resumen.aprobados)} detalle={`${resumen.pctAprobados}%`} clase="from-emerald-50 to-emerald-100 text-emerald-800" />
        <Indicador icono="❌" titulo="Reprobados" valor={String(resumen.reprobados)} detalle={`${resumen.pctReprobados}%`} clase="from-rose-50 to-rose-100 text-rose-800" />
        <Indicador icono="➖" titulo="Abandonos" valor={String(resumen.abandonos)} detalle={`${resumen.pctAbandonos}%`} clase="from-violet-50 to-violet-100 text-violet-800" />
      </div>
      <p className="-mt-2 px-1 text-xs font-semibold text-gray-500">
        {resumen.total} estudiante(s) inscrito(s)
        {resumen.pendientes > 0 && ` · ${resumen.pendientes} pendiente(s) de evaluar (${resumen.pctPendientes}%)`} · Nota mínima para aprobar: <b>{formatoNota(minima)}</b>
        {puedeEditar && (
          <button type="button" onClick={() => setDialogo({ tipo: "minima" })} className="ml-1 font-extrabold text-azul-brillante underline">
            cambiar
          </button>
        )}
      </p>

      {/* Gestión de evaluaciones */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-azul-oscuro">Gestión de calificaciones</h2>
          <p className="text-sm text-gray-500">Crea y administra las columnas de evaluación.</p>
        </div>
        {puedeEditar && (
          <button type="button" disabled={cerrada} onClick={() => setDialogo({ tipo: "evaluacion", editar: null })} className="min-h-12 rounded-2xl bg-azul-brillante px-5 text-base font-extrabold text-white shadow-lg shadow-azul-brillante/30 transition-all active:scale-95 disabled:opacity-50">
            ＋ Agregar columna
          </button>
        )}
      </div>

      {/* Porcentajes */}
      {!sinColumnas && (
        <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold ring-1 ${suma === 100 ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-amber-50 text-amber-800 ring-amber-200"}`}>
          <span>{suma === 100 ? `✔ Los porcentajes suman 100 %.${cerrada ? " Configuración cerrada." : ""}` : `Los porcentajes suman ${suma} %. Falta repartir ${falta} %: hasta entonces los estudiantes quedan «Pendiente».`}</span>
          {puedeEditar && (
            <button
              type="button"
              onClick={() =>
                iniciar(async () => {
                  const r = await cerrarConfiguracion(cursoId, !cerrada);
                  if (r.error) {
                    setErrorGuardado(r.error);
                    setGuardado("error");
                  } else router.refresh();
                })
              }
              disabled={!cerrada && suma !== 100}
              className="rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold shadow-sm ring-1 ring-black/10 active:scale-95 disabled:opacity-50"
              title={!cerrada && suma !== 100 ? "Solo se puede cerrar cuando suma 100 %" : undefined}
            >
              {cerrada ? "🔓 Reabrir configuración" : "🔒 Cerrar configuración"}
            </button>
          )}
        </div>
      )}

      {/* Indicador de guardado */}
      <p aria-live="polite" className={`text-sm font-bold ${guardado === "error" ? "text-rose-700" : guardado === "guardando" ? "text-amber-700" : "text-emerald-700"}`}>
        {guardado === "guardando" ? "Guardando…" : guardado === "error" ? `⚠ ${errorGuardado ?? "No se pudo guardar. Revisa tu conexión."}` : "✔ Todo guardado"}
      </p>

      {/* Tabla */}
      {filas.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-sm text-gray-500 ring-1 ring-sky-100">Este curso todavía no tiene estudiantes inscritos.</p>
      ) : sinColumnas ? (
        <p className="rounded-2xl bg-white p-6 text-center text-sm text-gray-600 ring-1 ring-sky-100">
          Aún no hay evaluaciones. {puedeEditar ? "Toca «＋ Agregar columna» para crear la primera (por ejemplo «Examen final», 100 %)." : ""}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-3xl bg-white shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th className="sticky left-0 z-20 min-w-[8.5rem] bg-sky-50 px-3 py-3 text-left font-extrabold text-azul-oscuro">Estudiantes ({filas.length})</th>
                {evaluaciones.map((e) => (
                  <th key={e.id} className="min-w-[6.5rem] bg-sky-50 px-2 py-2 text-center align-top">
                    <div className="relative flex items-start justify-center gap-1">
                      <span className="flex flex-col items-center">
                        <span className="font-extrabold text-azul-oscuro">{e.nombre}</span>
                        <span className="mt-1 rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-azul-medio">{e.porcentaje}%</span>
                      </span>
                      {puedeEditar && (
                        <>
                          <button type="button" aria-label={`Opciones de ${e.nombre}`} onClick={() => setMenu(menu === e.id ? null : e.id)} className="absolute right-0 top-0 h-7 w-7 rounded-lg text-lg font-black leading-none text-gray-500 hover:bg-white">
                            ⋮
                          </button>
                          {menu === e.id && (
                            <div className="absolute right-0 top-8 z-30 w-40 overflow-hidden rounded-xl bg-white text-left shadow-xl ring-1 ring-black/10">
                              <button type="button" disabled={cerrada} onClick={() => { setMenu(null); setDialogo({ tipo: "evaluacion", editar: e }); }} className="block w-full px-3 py-2.5 text-sm font-bold hover:bg-sky-50 disabled:opacity-40">
                                ✏️ Editar
                              </button>
                              <button type="button" disabled={cerrada} onClick={() => { setMenu(null); setDialogo({ tipo: "eliminar", evaluacion: e }); }} className="block w-full px-3 py-2.5 text-sm font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-40">
                                🗑 Eliminar
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </th>
                ))}
                <th className="sticky right-0 z-20 min-w-[5.5rem] bg-amber-50 px-2 py-3 text-center font-extrabold text-amber-900">
                  Promedio
                  <span className="mt-1 block text-[11px] font-bold text-amber-700">{suma}%</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => {
                const abandono = f.estado === "abandono";
                return (
                  <tr key={f.id} className={abandono ? "bg-violet-50/60" : ""}>
                    <th scope="row" className="sticky left-0 z-10 border-t border-sky-50 bg-sky-50/95 px-3 py-2 text-left font-normal">
                      <div className="flex items-start justify-between gap-1">
                        <span>
                          <span className="block font-extrabold leading-tight text-azul-oscuro">{f.apellidos}</span>
                          <span className="block text-gray-600">{f.nombres}</span>
                          {abandono && <span className="mt-0.5 inline-block rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-bold text-violet-800">Abandonó</span>}
                        </span>
                        {puedeEditar && (
                          <button type="button" aria-label={`${abandono ? "Quitar abandono de" : "Marcar abandono de"} ${f.nombres}`} title={abandono ? "Quitar marca de abandono" : "Marcar que dejó el curso"} onClick={() => setDialogo({ tipo: "abandono", estudiante: { id: f.id, nombre: `${f.nombres} ${f.apellidos}` }, quitar: abandono })} className="h-7 w-7 shrink-0 rounded-lg text-lg font-black leading-none text-gray-400 hover:bg-white">
                            ⋮
                          </button>
                        )}
                      </div>
                    </th>
                    {evaluaciones.map((e) => {
                      const clave = `${e.id}|${f.id}`;
                      const valor = notas[f.id]?.[e.id];
                      const bajo = valor !== undefined && valor < minima;
                      return (
                        <td key={e.id} className="border-t border-sky-50 px-1.5 py-1.5 text-center">
                          <input
                            inputMode="decimal"
                            aria-label={`${e.nombre} de ${f.nombres} ${f.apellidos}`}
                            disabled={bloqueado || abandono}
                            value={textos[clave] ?? (valor === undefined ? "" : String(valor))}
                            onChange={(ev) => cambiarNota(e.id, f.id, ev.target.value)}
                            onBlur={() => salirDeCasilla(e.id, f.id)}
                            placeholder="—"
                            className={`h-12 w-full min-w-[4.5rem] rounded-xl border text-center text-base font-bold outline-none transition-colors focus:border-azul-brillante focus:ring-2 focus:ring-azul-brillante/30 disabled:opacity-60 ${valor === undefined ? "border-gray-200 bg-gray-50 text-gray-500" : bajo ? "border-rose-200 bg-rose-50 text-rose-700" : "border-gray-200 bg-white text-gray-900"}`}
                          />
                        </td>
                      );
                    })}
                    <td className="sticky right-0 z-10 border-t border-sky-50 bg-amber-50/95 px-1.5 py-1.5 text-center">
                      <span
                        className={`inline-block min-w-[4.2rem] rounded-xl px-2 py-2.5 text-base font-extrabold ${
                          f.estado === "aprobado" ? "bg-emerald-100 text-emerald-700" : f.estado === "reprobado" ? "bg-rose-100 text-rose-700" : f.estado === "abandono" ? "bg-violet-100 text-violet-700" : "bg-gray-100 text-gray-500"
                        }`}
                        title={f.estado === "pendiente" ? `Faltan ${f.faltan} evaluación(es) o los porcentajes no suman 100 %` : undefined}
                      >
                        {f.promedio !== null ? `${formatoNota(f.promedio)}%` : f.estado === "abandono" ? "Abandono" : "Pendiente"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Exportar */}
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-[12rem] flex-1 rounded-2xl bg-sky-50 px-3 py-2.5 text-xs text-gray-600 ring-1 ring-sky-100">ⓘ El promedio se calcula automáticamente según el porcentaje de cada evaluación. Verde: aprobado · Rojo: reprobado · Gris: pendiente.</p>
        <a href={`/api/notas/${cursoId}`} className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-sm font-extrabold text-emerald-800 active:scale-95">
          📗 Exportar Excel
        </a>
        <a href={`/imprimir-notas/${cursoId}`} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 text-sm font-extrabold text-rose-800 active:scale-95">
          📕 Exportar PDF
        </a>
      </div>

      {dialogo?.tipo === "evaluacion" && <FormEvaluacion cursoId={cursoId} editar={dialogo.editar} falta={dialogo.editar ? Math.round((100 - suma + dialogo.editar.porcentaje) * 100) / 100 : falta} onCerrar={() => setDialogo(null)} />}
      {dialogo?.tipo === "eliminar" && (
        <Ventana titulo="¿Eliminar esta evaluación?" onCerrar={() => setDialogo(null)}>
          <p className="mt-2 text-sm text-gray-700">
            Se borrará la columna <b>{dialogo.evaluacion.nombre}</b> y todas las notas que escribiste en ella. Esto no se puede deshacer.
          </p>
          <Pie
            texto="Sí, eliminar"
            peligro
            onCerrar={() => setDialogo(null)}
            onAceptar={async () => {
              const r = await eliminarEvaluacion(cursoId, dialogo.evaluacion.id);
              if (!r.error) router.refresh();
              return r.error;
            }}
          />
        </Ventana>
      )}
      {dialogo?.tipo === "abandono" && (
        <Ventana titulo={dialogo.quitar ? "¿Quitar la marca de abandono?" : "¿Marcar abandono?"} onCerrar={() => setDialogo(null)}>
          <p className="mt-2 text-sm text-gray-700">
            {dialogo.quitar ? (
              <>
                <b>{dialogo.estudiante.nombre}</b> volverá a contar en el promedio y en los aprobados o reprobados.
              </>
            ) : (
              <>
                Confirma que <b>{dialogo.estudiante.nombre}</b> dejó el curso. Ya no contará como aprobado ni reprobado. Sus notas se conservan.
              </>
            )}
          </p>
          <Pie
            texto={dialogo.quitar ? "Sí, quitar" : "Sí, abandonó"}
            peligro={!dialogo.quitar}
            onCerrar={() => setDialogo(null)}
            onAceptar={async () => {
              const r = await marcarAbandono(cursoId, dialogo.estudiante.id, !dialogo.quitar);
              if (!r.error)
                setAbandonos((prev) => {
                  const n = new Set(prev);
                  if (dialogo.quitar) n.delete(dialogo.estudiante.id);
                  else n.add(dialogo.estudiante.id);
                  return n;
                });
              return r.error;
            }}
          />
        </Ventana>
      )}
      {dialogo?.tipo === "minima" && <FormMinima cursoId={cursoId} actual={minima} onCerrar={() => setDialogo(null)} />}
    </div>
  );
}

function Indicador({ icono, titulo, valor, detalle, clase }: { icono: string; titulo: string; valor: string; detalle: string; clase: string }) {
  return (
    <div className={`flex flex-col items-center rounded-2xl bg-gradient-to-b px-2 py-3 text-center shadow-sm ring-1 ring-black/5 ${clase}`}>
      <span className="text-2xl" aria-hidden>
        {icono}
      </span>
      <span className="text-xs font-semibold text-gray-700">{titulo}</span>
      <span className="text-3xl font-black leading-tight">{valor}</span>
      <span className="text-xs font-bold">{detalle}</span>
    </div>
  );
}

function Pie({ texto, peligro, onCerrar, onAceptar }: { texto: string; peligro?: boolean; onCerrar: () => void; onAceptar: () => Promise<string | undefined> }) {
  const [error, setError] = useState<string | null>(null);
  const [enProgreso, iniciar] = useTransition();
  return (
    <>
      {error && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">{error}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onCerrar} className="min-h-11 rounded-xl bg-gray-100 px-4 text-sm font-bold text-gray-700">
          Cancelar
        </button>
        <button
          type="button"
          disabled={enProgreso}
          onClick={() =>
            iniciar(async () => {
              const e = await onAceptar();
              if (e) setError(e);
              else onCerrar();
            })
          }
          className={`min-h-11 rounded-xl px-5 text-sm font-extrabold text-white shadow active:scale-95 disabled:opacity-60 ${peligro ? "bg-rose-600" : "bg-azul-brillante"}`}
        >
          {enProgreso ? "…" : texto}
        </button>
      </div>
    </>
  );
}

const SUGERENCIAS = ["Primer examen", "Segundo examen", "Tercer examen", "Examen final", "Trabajo práctico", "Proyecto", "Participación"];

function FormEvaluacion({ cursoId, editar, falta, onCerrar }: { cursoId: string; editar: Evaluacion | null; falta: number; onCerrar: () => void }) {
  const router = useRouter();
  const [nombre, setNombre] = useState(editar?.nombre ?? "");
  const [porcentaje, setPorcentaje] = useState(editar ? String(editar.porcentaje) : falta > 0 ? String(falta) : "");
  return (
    <Ventana titulo={editar ? "Editar evaluación" : "Nueva evaluación"} onCerrar={onCerrar}>
      <label className="mt-3 block text-sm font-bold text-gray-700">
        Nombre
        <input autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} placeholder="Ej.: Primer examen" className="mt-1 min-h-11 w-full rounded-xl border border-sky-200 px-3 text-base outline-none focus:border-azul-brillante" />
      </label>
      {!editar && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SUGERENCIAS.map((s) => (
            <button key={s} type="button" onClick={() => setNombre(s)} className="rounded-full bg-sky-100 px-2.5 py-1 text-xs font-bold text-azul-oscuro active:scale-95">
              {s}
            </button>
          ))}
        </div>
      )}
      <label className="mt-3 block text-sm font-bold text-gray-700">
        Porcentaje del promedio final
        <div className="mt-1 flex items-center gap-2">
          <input inputMode="decimal" value={porcentaje} onChange={(e) => setPorcentaje(e.target.value.replace(",", ".").replace(/[^0-9.]/g, ""))} placeholder="Ej.: 30" className="min-h-11 w-28 rounded-xl border border-sky-200 px-3 text-base outline-none focus:border-azul-brillante" />
          <span className="font-bold text-gray-600">%</span>
        </div>
      </label>
      <p className="mt-1 text-xs text-gray-500">Te quedan {falta}% por repartir. Todas las evaluaciones deben sumar 100 %.</p>
      <Pie
        texto="Guardar"
        onCerrar={onCerrar}
        onAceptar={async () => {
          const p = Number(porcentaje);
          const r = editar ? await editarEvaluacion(cursoId, editar.id, nombre, p) : await crearEvaluacion(cursoId, nombre, p);
          if (!r.error) router.refresh();
          return r.error;
        }}
      />
    </Ventana>
  );
}

function FormMinima({ cursoId, actual, onCerrar }: { cursoId: string; actual: number; onCerrar: () => void }) {
  const router = useRouter();
  const [valor, setValor] = useState(String(actual));
  return (
    <Ventana titulo="Nota mínima para aprobar" onCerrar={onCerrar}>
      <p className="mt-1 text-sm text-gray-600">Cada curso puede tener la suya. Quien llegue a esta nota o más, aprueba.</p>
      <input autoFocus inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value.replace(",", ".").replace(/[^0-9.]/g, ""))} className="mt-3 min-h-11 w-28 rounded-xl border border-sky-200 px-3 text-base outline-none focus:border-azul-brillante" />
      <Pie
        texto="Guardar"
        onCerrar={onCerrar}
        onAceptar={async () => {
          const r = await guardarNotaMinima(cursoId, Number(valor));
          if (!r.error) router.refresh();
          return r.error;
        }}
      />
    </Ventana>
  );
}
