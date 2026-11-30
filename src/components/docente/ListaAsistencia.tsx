"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  crearListaAsistencia,
  eliminarListaAsistencia,
  guardarMarcas,
  type CambioMarca,
  marcarTodosPresentes,
  type EstadoMarca,
} from "@/lib/actions/lista-asistencia";
import { CalendarioFecha } from "@/components/panel/CalendarioFecha";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import { Ayuda } from "@/components/ui/Ayuda";
import type { DatosLista } from "@/lib/lista-asistencia";
import type { EstadoAsistencia } from "@/types/database";

type Marcas = Record<string, EstadoAsistencia>;
type Guardado = "ok" | "guardando" | "error";
type Filtro = "todos" | "optimo" | "regular" | "preocupante" | "deben";

/* ---------- Reglas ---------- */

/** Toque 1 → asistió, 2 → permiso, 3 → falta, 4 → vacía otra vez. */
function siguiente(actual: EstadoAsistencia | undefined): EstadoMarca | null {
  if (!actual) return "presente";
  if (actual === "presente" || actual === "atrasado") return "permiso";
  if (actual === "permiso") return "falta";
  return null;
}

const ESTILO_CELDA: Record<EstadoAsistencia, { letra: string; clase: string; nombre: string }> = {
  presente: { letra: "P", clase: "bg-emerald-500 text-white shadow-emerald-500/40", nombre: "Asistió" },
  atrasado: { letra: "R", clase: "bg-amber-400 text-azul-oscuro shadow-amber-400/40", nombre: "Retraso" },
  permiso: { letra: "L", clase: "bg-sky-500 text-white shadow-sky-500/40", nombre: "Permiso (licencia)" },
  falta: { letra: "F", clase: "bg-rose-500 text-white shadow-rose-500/40", nombre: "Falta" },
};

/** Los permisos no bajan el porcentaje; las casillas vacías no cuentan. */
function porcentaje(estudianteId: string, listas: string[], marcas: Marcas): { pct: number | null; p: number; l: number; f: number } {
  let p = 0;
  let l = 0;
  let f = 0;
  for (const fecha of listas) {
    const e = marcas[`${estudianteId}|${fecha}`];
    if (e === "presente" || e === "atrasado") p++;
    else if (e === "permiso") l++;
    else if (e === "falta") f++;
  }
  const base = p + l + f;
  return { pct: base === 0 ? null : Math.round(((p + l) / base) * 100), p, l, f };
}

function nivel(pct: number | null): { clave: "optimo" | "regular" | "preocupante" | "sin"; etiqueta: string; clase: string } {
  if (pct === null) return { clave: "sin", etiqueta: "Sin datos", clase: "bg-gray-100 text-gray-500" };
  if (pct >= 80) return { clave: "optimo", etiqueta: "Óptimo", clase: "bg-emerald-100 text-emerald-700" };
  if (pct >= 60) return { clave: "regular", etiqueta: "Regular", clase: "bg-amber-100 text-amber-800" };
  return { clave: "preocupante", etiqueta: "Preocupante", clase: "bg-rose-100 text-rose-700" };
}

function partesFecha(iso: string) {
  const [a, m, d] = iso.split("-").map(Number);
  const f = new Date(Date.UTC(a, m - 1, d));
  return {
    dia: new Intl.DateTimeFormat("es-BO", { timeZone: "UTC", weekday: "short" }).format(f).replace(".", ""),
    corta: `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`,
    larga: new Intl.DateTimeFormat("es-BO", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(f),
    anio: a,
  };
}

/* ---------- Componente ---------- */

export function ListaAsistencia({
  cursoId,
  datos,
  hoy,
  puedeEditar,
  rutaCobro = null,
}: {
  cursoId: string;
  datos: DatosLista;
  hoy: string;
  puedeEditar: boolean;
  /** Si se indica (secretaría), cada estudiante que debe pagar muestra un enlace "Cobrar" a su ficha. */
  rutaCobro?: string | null;
}) {
  const { estudiantes, bloqueados } = datos;
  const [listas, setListas] = useState(datos.listas);
  const [marcas, setMarcas] = useState<Marcas>(datos.marcas);
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [guardado, setGuardado] = useState<Guardado>("ok");
  const [aviso, setAviso] = useState<string | null>(null);
  const [recien, setRecien] = useState<string | null>(null);
  const [verCalendario, setVerCalendario] = useState(false);
  const [fechaElegida, setFechaElegida] = useState(hoy);
  const [borrando, setBorrando] = useState<string | null>(null);
  const [ayuda, setAyuda] = useState(false);
  const [tocada, setTocada] = useState<string | null>(null);
  const [toque, setToque] = useState<{ id: number; texto: string; estado: EstadoAsistencia | "debe" | null } | null>(null);
  const avisoToque = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contadorToque = useRef(0);

  const contenedor = useRef<HTMLDivElement>(null);
  const pendientes = useRef(new Map<string, CambioMarca>());
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reintento = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enCurso = useRef<Promise<boolean> | null>(null);
  const fallos = useRef(0);
  const enviarLoteRef = useRef<() => Promise<boolean>>(undefined);

  /* ----- Guardado automático -----
   * Los toques se juntan en una cola. Un solo envío a la vez (en orden) manda todo lo pendiente
   * en un lote. Si falla (sin internet, servidor ocupado) se reintenta solo, cada vez con más espera,
   * y el cambio sigue en pantalla. Enviar el mismo lote dos veces es seguro. */

  const enviarLote = useCallback((): Promise<boolean> => {
    if (enCurso.current) return enCurso.current;
    if (pendientes.current.size === 0) return Promise.resolve(true);

    const tarea = (async () => {
      let ok = true;
      while (pendientes.current.size > 0 && ok) {
        const lote = new Map(pendientes.current);
        let mensaje: string | null = null;
        try {
          const r = await guardarMarcas(cursoId, Array.from(lote.values()));
          mensaje = r.error ?? null;
        } catch {
          mensaje = "Sin conexión o servidor ocupado. Tus cambios siguen aquí y se guardarán solos.";
        }

        if (mensaje === null) {
          // Se quitan solo las casillas que no volvieron a cambiar mientras se enviaba
          lote.forEach((c, k) => {
            if (pendientes.current.get(k) === c) pendientes.current.delete(k);
          });
          fallos.current = 0;
          setAviso(null);
        } else {
          ok = false;
          fallos.current++;
          setAviso(mensaje);
          const espera = Math.min(2000 * fallos.current, 10000);
          if (reintento.current) clearTimeout(reintento.current);
          reintento.current = setTimeout(() => {
            void enviarLoteRef.current?.();
          }, espera);
        }
      }
      return ok;
    })();

    enCurso.current = tarea;
    void tarea.then((ok) => {
      enCurso.current = null;
      setGuardado(ok ? (pendientes.current.size === 0 ? "ok" : "guardando") : "error");
    });
    return tarea;
  }, [cursoId]);

  useEffect(() => {
    enviarLoteRef.current = enviarLote;
  }, [enviarLote]);

  const programar = useCallback(
    (estudianteId: string, fecha: string, estado: EstadoMarca | null) => {
      pendientes.current.set(`${estudianteId}|${fecha}`, { estudianteId, fecha, estado });
      setGuardado("guardando");
      if (temporizador.current) clearTimeout(temporizador.current);
      // Pausa corta: si sigues tocando, todo viaja junto en un solo envío
      temporizador.current = setTimeout(() => void enviarLote(), 700);
    },
    [enviarLote]
  );

  /** Envía ya todo lo pendiente (al salir de la pantalla, al volver el internet o antes de acciones en bloque). */
  const vaciarPendientes = useCallback(async () => {
    if (temporizador.current) clearTimeout(temporizador.current);
    if (reintento.current) clearTimeout(reintento.current);
    return enviarLote();
  }, [enviarLote]);

  useEffect(() => {
    const alOcultar = () => {
      if (document.visibilityState === "hidden") void vaciarPendientes();
    };
    const alVolverInternet = () => void vaciarPendientes();
    const alSalir = (e: BeforeUnloadEvent) => {
      if (pendientes.current.size > 0) {
        void vaciarPendientes();
        e.preventDefault();
        e.returnValue = "";
      }
    };
    document.addEventListener("visibilitychange", alOcultar);
    window.addEventListener("pagehide", alOcultar);
    window.addEventListener("online", alVolverInternet);
    window.addEventListener("beforeunload", alSalir);
    return () => {
      document.removeEventListener("visibilitychange", alOcultar);
      window.removeEventListener("pagehide", alOcultar);
      window.removeEventListener("online", alVolverInternet);
      window.removeEventListener("beforeunload", alSalir);
      void vaciarPendientes();
    };
  }, [vaciarPendientes]);

  /* ----- Acciones ----- */

  function irAColumna(fecha: string) {
    requestAnimationFrame(() => {
      const el = contenedor.current?.querySelector<HTMLElement>(`[data-fecha="${fecha}"]`);
      el?.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
    });
    setRecien(fecha);
    setTimeout(() => setRecien((r) => (r === fecha ? null : r)), 2200);
  }

  async function crearLista(fecha: string) {
    if (!puedeEditar) return;
    if (listas.includes(fecha)) {
      irAColumna(fecha);
      return;
    }
    setListas((l) => [...l, fecha].sort().reverse());
    irAColumna(fecha);
    setGuardado("guardando");
    try {
      const r = await crearListaAsistencia(cursoId, fecha);
      if (r.error) {
        setListas((l) => l.filter((x) => x !== fecha));
        setAviso(r.error);
        setGuardado("error");
      } else {
        setAviso(null);
        setGuardado(pendientes.current.size === 0 ? "ok" : "guardando");
      }
    } catch {
      setListas((l) => l.filter((x) => x !== fecha));
      setAviso("No se pudo crear la lista: sin conexión. Inténtalo de nuevo cuando vuelva el internet.");
      setGuardado("error");
    }
  }

  function tocarCelda(estudianteId: string, fecha: string) {
    if (!puedeEditar) return;
    const deudor = estudiantes.find((x) => x.id === estudianteId);
    if (bloqueados[estudianteId]) {
      // Quien debe pagar no puede pasar clases: la casilla está bloqueada
      if (avisoToque.current) clearTimeout(avisoToque.current);
      setToque({
        id: ++contadorToque.current,
        texto: `${deudor ? deudor.nombres.split(" ")[0] + " " + deudor.apellidos.split(" ")[0] : "Este estudiante"} debe pagar`,
        estado: "debe",
      });
      avisoToque.current = setTimeout(() => setToque(null), 3200);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate([30, 40, 30]);
      return;
    }
    const clave = `${estudianteId}|${fecha}`;
    setTocada(clave);
    const nuevo = siguiente(marcas[clave]);
    setMarcas((m) => {
      const copia = { ...m };
      if (nuevo) copia[clave] = nuevo;
      else delete copia[clave];
      return copia;
    });
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(8);
    programar(estudianteId, fecha, nuevo);

    const alumno = estudiantes.find((x) => x.id === estudianteId);
    const nombreCorto = alumno ? `${alumno.nombres.split(" ")[0]} ${alumno.apellidos.split(" ")[0]}` : "";
    if (avisoToque.current) clearTimeout(avisoToque.current);
    setToque({
      id: ++contadorToque.current,
      texto: `${nombreCorto} · ${partesFecha(fecha).corta}`,
      estado: nuevo,
    });
    avisoToque.current = setTimeout(() => setToque(null), 1800);
  }

  async function todosPresentes(fecha: string) {
    if (!puedeEditar) return;
    const sinPendientes = await vaciarPendientes();
    if (!sinPendientes) return; // hay cambios sin guardar: el aviso ya lo explica
    setGuardado("guardando");
    // Optimista: se llenan las casillas vacías
    setMarcas((m) => {
      const copia = { ...m };
      for (const e of estudiantes) if (!bloqueados[e.id] && !copia[`${e.id}|${fecha}`]) copia[`${e.id}|${fecha}`] = "presente";
      return copia;
    });
    try {
      const r = await marcarTodosPresentes(cursoId, fecha);
      if (r.error) {
        setMarcas((m) => {
          const copia = { ...m };
          // Se deshace solo lo que se había marcado de golpe
          for (const e of estudiantes) {
            const k = `${e.id}|${fecha}`;
            if (copia[k] === "presente" && !(datos.marcas[k] === "presente")) delete copia[k];
          }
          return copia;
        });
        setAviso(r.error);
        setGuardado("error");
      } else {
        setAviso(null);
        setGuardado("ok");
      }
    } catch {
      setAviso("No se pudo marcar a todos: sin conexión. Revisa tu internet y vuelve a intentar.");
      setGuardado("error");
    }
  }

  async function borrarLista(fecha: string) {
    setBorrando(null);
    setListas((l) => l.filter((x) => x !== fecha));
    try {
      const r = await eliminarListaAsistencia(cursoId, fecha);
      if (r.error) {
        setListas((l) => [...l, fecha].sort().reverse());
        setAviso(r.error);
        setGuardado("error");
      }
    } catch {
      setListas((l) => [...l, fecha].sort().reverse());
      setAviso("No se pudo borrar la lista: sin conexión.");
      setGuardado("error");
    }
  }

  /* ----- Datos derivados ----- */

  const filas = useMemo(
    () =>
      estudiantes.map((e) => {
        const r = porcentaje(e.id, listas, marcas);
        return { ...e, ...r, nivel: nivel(r.pct), bloqueo: bloqueados[e.id] ?? null };
      }),
    [estudiantes, listas, marcas, bloqueados]
  );

  const conteo = useMemo(() => {
    const c = { optimo: 0, regular: 0, preocupante: 0 };
    let suma = 0;
    let n = 0;
    for (const f of filas) {
      if (f.bloqueo) continue; // quien debe pagar no entra en los promedios
      if (f.nivel.clave !== "sin") c[f.nivel.clave]++;
      if (f.pct !== null) {
        suma += f.pct;
        n++;
      }
    }
    return { ...c, promedio: n ? Math.round(suma / n) : null };
  }, [filas]);

  const deudores = filas.filter((f) => f.bloqueo);
  const habilitados = estudiantes.length - deudores.length;
  const visibles =
    filtro === "todos" ? filas : filtro === "deben" ? deudores : filas.filter((f) => !f.bloqueo && f.nivel.clave === filtro);

  const resumenColumna = (fecha: string) => {
    let presentes = 0;
    let marcadas = 0;
    for (const e of estudiantes) {
      if (bloqueados[e.id]) continue;
      const m = marcas[`${e.id}|${fecha}`];
      if (m) marcadas++;
      if (m === "presente" || m === "atrasado") presentes++;
    }
    return { presentes, marcadas };
  };

  const hayLista = listas.includes(hoy);
  const promedio = nivel(conteo.promedio);

  return (
    <div className="flex flex-col gap-4">
      {/* ===== Barra de acciones ===== */}
      <div className="flex flex-wrap items-center gap-2">
        {puedeEditar && (
          <>
            <button
              type="button"
              onClick={() => crearLista(hoy)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-5 py-3.5 text-base font-extrabold text-white shadow-lg shadow-emerald-500/30 transition-all active:scale-[0.97] sm:flex-none"
            >
              {hayLista ? "📍 Ir a la lista de hoy" : "➕ Pasar lista de hoy"}
            </button>
            <button
              type="button"
              onClick={() => {
                setFechaElegida(hoy);
                setVerCalendario(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-4 py-3.5 text-sm font-extrabold text-azul-brillante shadow ring-1 ring-sky-100 transition-all active:scale-95"
            >
              📅 Otra fecha
            </button>
          </>
        )}
        <Ayuda
          className="ml-auto"
          titulo="Guardado automático"
          texto="No hay botón de guardar: cada cambio se guarda solo. Si dice «Sin guardar» es que no hay internet; se reintenta solo y no se pierde nada."
        >
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-extrabold ${
            guardado === "ok"
              ? "bg-emerald-100 text-emerald-700"
              : guardado === "guardando"
                ? "bg-amber-100 text-amber-800"
                : "bg-rose-100 text-rose-700"
          }`}
          role="status"
        >
          {guardado === "guardando" && <span className="h-3 w-3 animate-spin rounded-full border-2 border-amber-300 border-t-amber-700" />}
          {guardado === "ok" ? "✓ Todo guardado" : guardado === "guardando" ? "Guardando…" : "⚠ Sin guardar"}
        </span>
        </Ayuda>
      </div>

      {aviso && (
        <div className="entrada flex items-start justify-between gap-3 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 ring-1 ring-rose-200" role="alert">
          <span>{aviso}</span>
          <span className="flex shrink-0 items-center gap-2">
            {guardado === "error" && (
              <button type="button" onClick={() => void vaciarPendientes()} className="rounded-lg bg-white px-2.5 py-1 text-xs font-extrabold text-rose-700 shadow-sm active:scale-95">
                Reintentar ahora
              </button>
            )}
            <button type="button" onClick={() => setAviso(null)} className="text-rose-400" aria-label="Cerrar aviso">
              ✕
            </button>
          </span>
        </div>
      )}

      {!puedeEditar && (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800 ring-1 ring-amber-200">
          Solo lectura: no puedes modificar estas listas.
        </p>
      )}

      {/* ===== Alerta: estudiantes que deben pagar ===== */}
      {deudores.length > 0 && (
        <div className="entrada overflow-hidden rounded-3xl bg-gradient-to-r from-rose-700 via-red-600 to-rose-600 p-4 text-white shadow-xl shadow-red-600/30 ring-2 ring-red-300" role="alert">
          <div className="flex items-start gap-3">
            <span className="grid h-12 w-12 shrink-0 animate-pulse place-items-center rounded-2xl bg-white/20 text-2xl ring-2 ring-white/40" aria-hidden>
              🚫
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-lg font-extrabold leading-tight">
                {deudores.length === 1 ? "1 estudiante DEBE PAGAR" : `${deudores.length} estudiantes DEBEN PAGAR`}
              </p>
              <p className="text-sm font-semibold text-white/90">
                No deben pasar clases hasta regularizar su mensualidad. Su asistencia está bloqueada y se desbloquea sola cuando se registre el pago.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {deudores.map((d) => (
                  <span key={d.id} className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-red-700">
                    {d.apellidos.split(" ")[0]} {d.nombres.split(" ")[0]} · {d.bloqueo!.dias} {d.bloqueo!.dias === 1 ? "día" : "días"}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-xs font-semibold text-white/80">
                {rutaCobro ? "Toca «Cobrar» junto a su nombre para registrar el pago." : "Avisa en secretaría o dirección para que regularicen su pago."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFiltro((f) => (f === "deben" ? "todos" : "deben"))}
            className="mt-3 w-full rounded-xl bg-white/15 py-2 text-sm font-extrabold ring-1 ring-white/40 transition-all active:scale-[0.98]"
          >
            {filtro === "deben" ? "Ver a todos los estudiantes" : "Ver solo a quienes deben pagar"}
          </button>
        </div>
      )}

      {/* ===== Resumen del curso ===== */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(
          [
            { clave: "todos", titulo: "Promedio del curso", valor: conteo.promedio === null ? "—" : `${conteo.promedio}%`, sub: promedio.etiqueta, clase: promedio.clase },
            { clave: "optimo", titulo: "Óptimos", valor: conteo.optimo, sub: "80% o más", clase: "bg-emerald-100 text-emerald-700" },
            { clave: "regular", titulo: "Regulares", valor: conteo.regular, sub: "60% a 79%", clase: "bg-amber-100 text-amber-800" },
            { clave: "preocupante", titulo: "Preocupantes", valor: conteo.preocupante, sub: "menos de 60%", clase: "bg-rose-100 text-rose-700" },
          ] as const
        ).map((t) => (
          <Ayuda
            key={t.clave}
            bloque
            titulo={t.titulo}
            texto={
              t.clave === "todos"
                ? "Promedio del porcentaje de asistencia de todos los estudiantes del curso (sin contar a quienes deben pagar)."
                : t.clave === "optimo"
                  ? "Estudiantes con 80% o más de asistencia: van muy bien. Toca para ver solo a ese grupo."
                  : t.clave === "regular"
                    ? "Estudiantes con entre 60% y 79%: conviene vigilarlos. Toca para ver solo a ese grupo."
                    : "Estudiantes con menos de 60%: faltan mucho y hay que hablar con ellos o sus familias. Toca para ver solo a ese grupo."
            }
          >
            <button
              type="button"
              onClick={() => setFiltro((f) => (f === t.clave || t.clave === "todos" ? "todos" : t.clave))}
              className={`w-full rounded-2xl p-3 text-left transition-all active:scale-95 ${t.clase} ${
                filtro === t.clave && t.clave !== "todos" ? "ring-4 ring-azul-brillante/40" : "ring-1 ring-black/5"
              }`}
            >
              <p className="text-[11px] font-extrabold uppercase tracking-wide opacity-70">{t.titulo}</p>
              <p className="text-2xl font-extrabold leading-tight">{t.valor}</p>
              <p className="text-[11px] font-semibold opacity-80">{t.sub}</p>
            </button>
          </Ayuda>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 text-xs text-gray-500">
        <button type="button" onClick={() => setAyuda((a) => !a)} className="font-bold text-azul-brillante">
          ℹ️ {ayuda ? "Ocultar ayuda" : "¿Cómo se marca?"}
        </button>
        {filtro !== "todos" && (
          <button type="button" onClick={() => setFiltro("todos")} className="font-bold text-azul-brillante">
            Quitar filtro ({visibles.length})
          </button>
        )}
      </div>

      {ayuda && (
        <div className="entrada rounded-2xl bg-sky-50 p-4 text-sm text-azul-oscuro ring-1 ring-sky-100">
          <p className="mb-2 font-extrabold">Toca una casilla para cambiarla:</p>
          <div className="flex flex-wrap items-center gap-2 font-bold">
            <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-dashed border-gray-300 text-gray-300">–</span>→
            <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-500 text-white">P</span>→
            <span className="grid h-8 w-8 place-items-center rounded-full bg-sky-500 text-white">L</span>→
            <span className="grid h-8 w-8 place-items-center rounded-full bg-rose-500 text-white">F</span>→
            <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-dashed border-gray-300 text-gray-300">–</span>
          </div>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-[13px] font-medium">
            <li>
              <b>P</b> asistió · <b>L</b> permiso (licencia) · <b>F</b> falta · vacío = sin marcar.
            </li>
            <li>El botón <b>Todos ✓</b> de una columna marca a todos como asistieron; luego cambia solo a quienes faltaron.</li>
            <li>
              <b>Todo se guarda solo</b> en cuanto tocas: no hay botón de guardar.
            </li>
            <li>Los permisos no bajan el porcentaje. Óptimo ≥ 80% · Regular 60–79% · Preocupante &lt; 60%.</li>
            <li>
              <b>D = Debe pagar</b>: lo pone el sistema solo cuando la mensualidad venció. No se puede cambiar: se quita cuando
              secretaría o dirección registran el pago.
            </li>
          </ul>
        </div>
      )}

      {/* ===== Leyenda (siempre visible) ===== */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-white px-4 py-2.5 text-[13px] font-bold text-azul-oscuro shadow-sm ring-1 ring-sky-100" aria-label="Significado de las letras">
        <Ayuda titulo="P · Asistió" texto="El estudiante vino a clase. Cuenta a favor de su porcentaje de asistencia.">
          <span className="inline-flex items-center gap-1.5">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-500 text-xs font-extrabold text-white">P</span> Asistió
          </span>
        </Ayuda>
        <Ayuda titulo="L · Permiso (licencia)" texto="Faltó pero avisó o tiene justificación. No baja su porcentaje de asistencia.">
          <span className="inline-flex items-center gap-1.5">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-sky-500 text-xs font-extrabold text-white">L</span> Permiso (licencia)
          </span>
        </Ayuda>
        <Ayuda titulo="F · Falta" texto="No vino y no avisó. Baja su porcentaje de asistencia.">
          <span className="inline-flex items-center gap-1.5">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-rose-500 text-xs font-extrabold text-white">F</span> Falta
          </span>
        </Ayuda>
        <Ayuda titulo="D · Debe pagar" texto="Lo pone el sistema solo cuando la mensualidad venció. El estudiante no debe pasar clases y su casilla queda bloqueada hasta que se registre el pago.">
          <span className="inline-flex items-center gap-1.5 text-rose-800">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-rose-900 text-xs font-extrabold text-white ring-2 ring-rose-300">D</span> Debe pagar (automático)
          </span>
        </Ayuda>
        <Ayuda titulo="Sin marcar" texto="Todavía no se anotó nada. Toca la casilla: 1 vez asistió, 2 permiso, 3 falta, 4 vuelve a vacía.">
          <span className="inline-flex items-center gap-1.5 text-gray-500">
            <span className="grid h-6 w-6 place-items-center rounded-full border-2 border-dashed border-gray-300 text-xs text-gray-300">–</span> Sin marcar
          </span>
        </Ayuda>
      </div>

      {/* ===== Tabla ===== */}
      <div ref={contenedor} className="relative max-h-[70dvh] overflow-auto rounded-3xl bg-white shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100">
        <table className="w-max min-w-full border-separate border-spacing-0 text-left">
          <thead>
            <tr>
              <th className="sticky left-0 top-0 z-30 w-[9.75rem] min-w-[9.75rem] border-b border-r border-sky-100 bg-sky-50 px-3 py-3 text-xs font-extrabold uppercase tracking-wide text-azul-oscuro sm:w-60 sm:min-w-[15rem]">
                Estudiantes <span className="text-gray-400">({visibles.length})</span>
              </th>
              {listas.map((f) => {
                const info = partesFecha(f);
                const { presentes, marcadas } = resumenColumna(f);
                const esHoy = f === hoy;
                return (
                  <th
                    key={f}
                    data-fecha={f}
                    className={`sticky top-0 z-20 min-w-[4.75rem] scroll-ml-[9.75rem] border-b border-sky-100 px-1 py-2 align-top sm:scroll-ml-60 ${
                      esHoy ? "bg-amber-50" : "bg-white"
                    } ${recien === f ? "columna-nueva" : ""}`}
                  >
                    <div className="flex flex-col items-center gap-0.5" title={info.larga}>
                      <span className="text-[10px] font-extrabold uppercase text-gray-400">{info.dia}</span>
                      <span className="text-sm font-extrabold text-azul-oscuro">{info.corta}</span>
                      {info.anio !== Number(hoy.slice(0, 4)) && <span className="text-[9px] font-bold text-gray-400">{info.anio}</span>}
                      {esHoy && <span className="rounded-full bg-amber-300 px-1.5 text-[9px] font-extrabold text-azul-oscuro">HOY</span>}
                      <Ayuda titulo="Asistentes del día" texto={`${presentes} de ${habilitados} estudiantes asistieron ese día (no se cuenta a quienes deben pagar).`}>
                        <span className="text-[10px] font-bold text-gray-500">
                          ✓ {presentes}/{habilitados}
                        </span>
                      </Ayuda>
                      {puedeEditar && (
                        <Ayuda titulo="Todos ✓" texto="Marca como «asistió» a todos los que están en blanco en esta columna. Después solo cambias a quienes faltaron o tienen permiso.">
                          <button
                            type="button"
                            onClick={() => todosPresentes(f)}
                            className="mt-0.5 rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-extrabold text-emerald-700 transition-all active:scale-90"
                          >
                            Todos ✓
                          </button>
                        </Ayuda>
                      )}
                      {puedeEditar && marcadas === 0 && (
                        <button type="button" onClick={() => setBorrando(f)} className="text-[10px] font-bold text-gray-300 hover:text-rose-500" aria-label={`Borrar la lista del ${info.corta}`}>
                          🗑
                        </button>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visibles.map((e) => (
              <tr key={e.id} className="group">
                <th
                  scope="row"
                  className={`sticky left-0 z-10 w-[9.75rem] min-w-[9.75rem] border-b border-r px-3 py-2 text-left font-normal sm:w-60 sm:min-w-[15rem] ${
                    e.bloqueo
                      ? "border-l-4 border-b-rose-200 border-l-red-600 border-r-rose-200 bg-rose-100 group-odd:bg-rose-100"
                      : "border-sky-50 bg-white group-odd:bg-slate-50"
                  }`}
                >
                  <p className={`line-clamp-1 text-[13px] font-extrabold leading-tight ${e.bloqueo ? "text-red-800" : "text-azul-oscuro"}`}>{e.apellidos}</p>
                  <p className={`line-clamp-1 text-xs leading-tight ${e.bloqueo ? "text-red-700" : "text-gray-600"}`}>{e.nombres}</p>
                  {e.bloqueo ? (
                    <div className="mt-1 flex flex-col gap-1">
                      <span className="inline-flex w-fit animate-pulse items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-white">
                        🚫 Debe pagar
                      </span>
                      <span className="text-[10px] font-bold text-red-700">
                        Venció hace {e.bloqueo.dias} {e.bloqueo.dias === 1 ? "día" : "días"} · no debe pasar clases
                      </span>
                      {rutaCobro && (
                        <a href={`${rutaCobro}/${e.id}#pago`} className="w-fit rounded-lg bg-red-700 px-2.5 py-1 text-[11px] font-extrabold text-white shadow active:scale-95">
                          💵 Cobrar
                        </a>
                      )}
                    </div>
                  ) : (
                    <p className="mt-1 flex items-center gap-1">
                      <Ayuda
                        titulo={e.pct === null ? "Sin datos" : `${e.pct}% · ${e.nivel.etiqueta}`}
                        texto={
                          e.pct === null
                            ? "Todavía no hay asistencias marcadas para calcular su porcentaje."
                            : `Asistencia: ${e.p} veces presente, ${e.l} con permiso y ${e.f} faltas. Los permisos no bajan el porcentaje. Óptimo: 80% o más · Regular: 60 a 79% · Preocupante: menos de 60%.`
                        }
                      >
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${e.nivel.clase}`}>
                          {e.pct === null ? "—" : `${e.pct}%`}
                        </span>
                      </Ayuda>
                      <span className="hidden text-[10px] font-semibold text-gray-400 sm:inline">
                        {e.pct === null ? "" : `${e.nivel.etiqueta} · P${e.p} L${e.l} F${e.f}`}
                      </span>
                    </p>
                  )}
                </th>
                {listas.map((f) => {
                  const clave = `${e.id}|${f}`;
                  const estado = marcas[clave];
                  const est = estado ? ESTILO_CELDA[estado] : null;
                  // Quien debe pagar: desde su fecha de vencimiento la casilla muestra "D" (bloqueada)
                  const esDebe = !!e.bloqueo && !est && f >= e.bloqueo.vencimiento;
                  const letra = esDebe ? "D" : est ? est.letra : "–";
                  return (
                    <td
                      key={f}
                      className={`border-b px-1 py-1.5 text-center ${
                        e.bloqueo ? "border-rose-200 bg-rose-50 group-odd:bg-rose-50" : `border-sky-50 group-odd:bg-slate-50 ${f === hoy ? "bg-amber-50/60 group-odd:bg-amber-50/80" : ""}`
                      } ${recien === f ? "columna-nueva" : ""}`}
                    >
                      <button
                        key={`${clave}-${estado ?? "v"}`}
                        type="button"
                        disabled={!puedeEditar}
                        onClick={() => tocarCelda(e.id, f)}
                        aria-label={`${e.apellidos} ${e.nombres}, ${partesFecha(f).corta}: ${esDebe ? "debe pagar, bloqueado" : est ? est.nombre : "sin marcar"}`}
                        className={`${tocada === clave ? "celda-pop" : ""} mx-auto grid h-11 w-11 touch-manipulation select-none place-items-center rounded-full text-base font-extrabold transition-transform active:scale-90 disabled:cursor-default ${
                          esDebe
                            ? "bg-rose-900 text-white ring-4 ring-rose-300"
                            : est
                              ? `${est.clase} shadow-md ${e.bloqueo ? "opacity-60" : ""}`
                              : e.bloqueo
                                ? "border-2 border-dashed border-rose-300 bg-rose-50 text-rose-300"
                                : "border-2 border-dashed border-gray-300 bg-white text-gray-300"
                        }`}
                      >
                        {letra}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
            {visibles.length === 0 && (
              <tr>
                <td colSpan={listas.length + 1} className="px-4 py-10 text-center text-gray-500">
                  {estudiantes.length === 0 ? "No hay estudiantes inscritos en este curso." : "Ningún estudiante en este grupo."}
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {listas.length === 0 && estudiantes.length > 0 && (
          <div className="border-t border-sky-50 px-4 py-6 text-center">
            <p className="text-lg font-extrabold text-azul-oscuro">Aún no hay listas de asistencia</p>
            <p className="text-sm text-gray-500">
              {puedeEditar ? "Toca «Pasar lista de hoy» para crear la primera columna." : "Todavía no se pasó lista en este curso."}
            </p>
          </div>
        )}
      </div>

      {/* ===== Aviso de lo que se acaba de marcar ===== */}
      {toque && (
        <div
          key={toque.id}
          className="popup-entrar pointer-events-none fixed inset-x-0 bottom-5 z-[80] flex justify-center px-4"
          role="status"
          aria-live="polite"
        >
          {toque.estado === "debe" ? (
            <span className="inline-flex max-w-md items-center gap-2 rounded-2xl bg-red-700 px-4 py-3 text-sm font-extrabold text-white shadow-2xl ring-2 ring-red-300">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/25 text-base">🚫</span>
              <span>
                {toque.texto}: no puede pasar clases.
                <span className="block text-xs font-semibold text-white/85">Su asistencia se desbloquea al registrar el pago.</span>
              </span>
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-extrabold shadow-xl ${
                toque.estado ? ESTILO_CELDA[toque.estado].clase : "bg-gray-700 text-white"
              }`}
            >
              <span className="grid h-6 w-6 place-items-center rounded-full bg-white/25 text-xs">{toque.estado ? ESTILO_CELDA[toque.estado].letra : "–"}</span>
              {toque.texto}: {toque.estado ? ESTILO_CELDA[toque.estado].nombre : "Sin marcar"}
            </span>
          )}
        </div>
      )}

      {/* ===== Calendario para otra fecha ===== */}
      {verCalendario &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-azul-oscuro/60 p-4 backdrop-blur-sm" onClick={() => setVerCalendario(false)}>
            <div className="popup-entrar w-full max-w-sm rounded-3xl bg-white p-4 shadow-2xl" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
              <p className="mb-3 text-center text-base font-extrabold text-azul-oscuro">¿De qué día es la lista?</p>
              <div className="flex justify-center">
                <CalendarioFecha valor={fechaElegida} hoy={hoy} onCambio={setFechaElegida} />
              </div>
              <p className="mt-3 text-center text-sm font-bold capitalize text-gray-600">{partesFecha(fechaElegida).larga}</p>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => setVerCalendario(false)} className="rounded-xl px-4 py-3 text-sm font-bold text-gray-500">
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVerCalendario(false);
                    void crearLista(fechaElegida);
                  }}
                  className="flex-1 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 py-3 text-base font-extrabold text-white shadow-lg shadow-emerald-500/30 active:scale-[0.98]"
                >
                  {listas.includes(fechaElegida) ? "Ir a esa lista" : "Crear lista"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <ModalConfirmacion
        abierto={!!borrando}
        titulo="Borrar lista"
        mensaje={borrando ? `¿Borrar la lista del ${partesFecha(borrando).corta}? Está en blanco, así que no se pierde ninguna asistencia.` : ""}
        textoConfirmar="Sí, borrar"
        onConfirmar={() => borrando && void borrarLista(borrando)}
        onCancelar={() => setBorrando(null)}
      />
    </div>
  );
}
