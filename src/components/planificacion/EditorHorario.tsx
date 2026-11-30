"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as EventoPuntero } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  actualizarCursoPlan,
  actualizarPlanificacion,
  crearAula,
  crearBloques,
  crearCursoPlan,
  crearPlanificacion,
  eliminarAula,
  eliminarBloque,
  eliminarCursoPlan,
  moverBloque,
  renombrarAula,
} from "@/lib/actions/planificacion";
import {
  DIAS_HORARIO,
  ETIQUETA_ESTADO,
  GRILLA_FIN,
  GRILLA_INICIO,
  PX_POR_MIN,
  ajustarAlPaso,
  bloqueQueChoca,
  bordeFicha,
  choquesDeDocentes,
  formatoHora,
  parseHora,
  textoDuracion,
} from "@/lib/horarios";
import { Ayuda } from "@/components/ui/Ayuda";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import { FichaPuzzle } from "@/components/planificacion/FichaPuzzle";
import { FormularioCursoPlan, type DatosCursoPlan } from "@/components/planificacion/FormularioCursoPlan";
import { GrillaHorario, type ColumnaGrilla, type PrevioArrastre } from "@/components/planificacion/GrillaHorario";
import type { EstadoPlanificacion, HorarioAula, HorarioBloque, HorarioCurso, HorarioPlanificacion } from "@/types/database";

type Origen = { tipo: "ficha"; cursoId: string } | { tipo: "bloque"; bloqueId: string; cursoId: string; offsetMin: number };
type PrevioExt = PrevioArrastre & { dia: number; aulaId: string };
type Repetir = "uno" | "lmv" | "mjs";

const DIAS_REPETIR: Record<Repetir, number[] | null> = { uno: null, lmv: [1, 3, 5], mjs: [2, 4, 6] };
const entrada = "rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm shadow-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30 disabled:bg-gray-100";

/**
 * Planificador de horarios: lista de cursos, fichas de rompecabezas que se arrastran al calendario
 * (con el dedo o el ratón) y calendario semanal por aula. Todo se guarda solo.
 */
export function EditorHorario({
  plan,
  aulas: aulasIni,
  cursos: cursosIni,
  bloques: bloquesIni,
  docentes,
  base,
  puedeEditarBase,
}: {
  plan: HorarioPlanificacion;
  aulas: HorarioAula[];
  cursos: HorarioCurso[];
  bloques: HorarioBloque[];
  docentes: { id: string; nombre: string }[];
  /** Ruta del historial según el panel (por ejemplo /secretaria/planificacion). */
  base: string;
  puedeEditarBase: boolean;
}) {
  const router = useRouter();
  const [cab, setCab] = useState({ nombre: plan.nombre, periodo: plan.periodo ?? "", estado: plan.estado });
  const [aulas, setAulas] = useState(aulasIni);
  const [cursos, setCursos] = useState(cursosIni);
  const [bloques, setBloques] = useState(bloquesIni);
  const [vista, setVista] = useState<"semana" | "dia">("semana");
  const [aulaId, setAulaId] = useState(aulasIni[0]?.id ?? "");
  const [diaSel, setDiaSel] = useState(1);
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const [fichaMano, setFichaMano] = useState<string | null>(null);
  const [repetir, setRepetir] = useState<Repetir>("uno");
  const [aviso, setAviso] = useState<{ id: number; texto: string; tipo: "error" | "ok" } | null>(null);
  const [panel, setPanel] = useState<"horario" | "cursos" | "fichas">("horario");
  const [modalCurso, setModalCurso] = useState<{ curso: HorarioCurso | null } | null>(null);
  const [errorCurso, setErrorCurso] = useState<string | null>(null);
  const [guardandoCurso, setGuardandoCurso] = useState(false);
  const [borrarCurso, setBorrarCurso] = useState<HorarioCurso | null>(null);
  const [borrarAula, setBorrarAula] = useState<HorarioAula | null>(null);
  const [nuevaAula, setNuevaAula] = useState("");
  const [arrastre, setArrastre] = useState<{ origen: Origen; x: number; y: number; previo: PrevioExt | null } | null>(null);
  const [pendientes, setPendientes] = useState(0);
  const [duplicando, setDuplicando] = useState(false);

  const editable = puedeEditarBase && cab.estado !== "archivado";
  const mapaCursos = useMemo(() => new Map(cursos.map((c) => [c.id, c])), [cursos]);
  const nombreDocente = useCallback((id: string) => docentes.find((d) => d.id === id)?.nombre ?? "Docente", [docentes]);

  /* ----- Aviso flotante ----- */
  const contadorAviso = useRef(0);
  const temporizadorAviso = useRef<ReturnType<typeof setTimeout> | null>(null);
  const avisar = useCallback((texto: string, tipo: "error" | "ok" = "error") => {
    if (temporizadorAviso.current) clearTimeout(temporizadorAviso.current);
    setAviso({ id: ++contadorAviso.current, texto, tipo });
    temporizadorAviso.current = setTimeout(() => setAviso(null), 4500);
  }, []);

  /* ----- Cola de guardado: una operación a la vez, en orden ----- */
  const cola = useRef<Promise<unknown>>(Promise.resolve());
  const encolar = useCallback(<T,>(trabajo: () => Promise<T>): Promise<T> => {
    setPendientes((n) => n + 1);
    const p = cola.current.then(trabajo, trabajo);
    cola.current = p.catch(() => undefined);
    void p.finally(() => setPendientes((n) => n - 1));
    return p;
  }, []);

  /* ----- Estado más reciente para los manejadores de la ventana ----- */
  const ultimo = useRef({ bloques, mapaCursos, repetir, editable, aulaId });
  useEffect(() => {
    ultimo.current = { bloques, mapaCursos, repetir, editable, aulaId };
  });

  const contenedor = useRef<HTMLDivElement>(null);
  const interno = useRef<{
    activo: boolean;
    x0: number;
    y0: number;
    x: number;
    y: number;
    origen: Origen;
    tipo: string;
    listo: boolean;
    temporizador: ReturnType<typeof setTimeout> | null;
    desplazamiento: ReturnType<typeof setInterval> | null;
  } | null>(null);

  /* ----- Columnas según la vista ----- */
  const columnas: ColumnaGrilla[] = useMemo(() => {
    if (vista === "semana") return DIAS_HORARIO.map((d) => ({ clave: `d${d.valor}`, etiqueta: d.largo, dia: d.valor, aulaId }));
    return aulas.map((a) => ({ clave: `a${a.id}`, etiqueta: a.nombre, sub: DIAS_HORARIO.find((d) => d.valor === diaSel)?.largo, dia: diaSel, aulaId: a.id }));
  }, [vista, aulas, aulaId, diaSel]);

  /* ----- Avisos de docentes con dos clases a la vez ----- */
  const avisosDocente = useMemo(() => choquesDeDocentes(bloques, mapaCursos, aulas, nombreDocente), [bloques, mapaCursos, aulas, nombreDocente]);
  const conAviso = useMemo(() => new Set(avisosDocente.flatMap((a) => a.ids)), [avisosDocente]);

  /* ============================ Colocar / mover ============================ */

  const colocarFicha = useCallback(
    (cursoId: string, dia: number, aula: string, inicio: number) => {
      const L = ultimo.current;
      const curso = L.mapaCursos.get(cursoId);
      if (!curso || !L.editable) return;
      const dias = DIAS_REPETIR[L.repetir] ?? [dia];
      const nuevos: HorarioBloque[] = [];
      const omitidos: string[] = [];
      for (const d of dias) {
        const donde = { aula_id: aula, dia: d, inicio_min: inicio };
        if (bloqueQueChoca([...L.bloques, ...nuevos], L.mapaCursos, donde, curso.duracion_min)) {
          omitidos.push(DIAS_HORARIO.find((x) => x.valor === d)?.corto ?? String(d));
          continue;
        }
        nuevos.push({ id: `tmp-${Date.now()}-${d}`, planificacion_id: plan.id, curso_id: cursoId, ...donde, created_at: "" });
      }
      if (nuevos.length === 0) {
        avisar("Ese espacio ya está ocupado por otra clase.");
        return;
      }
      if (omitidos.length > 0) avisar(`No se pudo colocar el ${omitidos.join(", ")}: ya hay otra clase a esa hora.`);
      setBloques((b) => [...b, ...nuevos]);
      const temporales = new Set(nuevos.map((n) => n.id));
      void encolar(async () => {
        const r = await crearBloques(plan.id, nuevos.map((n) => ({ curso_id: n.curso_id, aula_id: n.aula_id, dia: n.dia, inicio_min: n.inicio_min })));
        if (r.error !== undefined) {
          setBloques((b) => b.filter((x) => !temporales.has(x.id)));
          avisar(r.error);
        } else {
          setBloques((b) => [...b.filter((x) => !temporales.has(x.id)), ...r.bloques]);
        }
      });
    },
    [avisar, encolar, plan.id]
  );

  const moverLocal = useCallback(
    (bloqueId: string, donde: { aula_id: string; dia: number; inicio_min: number }) => {
      const L = ultimo.current;
      const actual = L.bloques.find((b) => b.id === bloqueId);
      const curso = actual ? L.mapaCursos.get(actual.curso_id) : null;
      if (!actual || !curso || !L.editable) return;
      if (actual.aula_id === donde.aula_id && actual.dia === donde.dia && actual.inicio_min === donde.inicio_min) return;
      if (bloqueQueChoca(L.bloques, L.mapaCursos, donde, curso.duracion_min, bloqueId)) {
        avisar("Ese espacio ya está ocupado por otra clase.");
        return;
      }
      const anterior = { aula_id: actual.aula_id, dia: actual.dia, inicio_min: actual.inicio_min };
      setBloques((b) => b.map((x) => (x.id === bloqueId ? { ...x, ...donde } : x)));
      void encolar(async () => {
        const r = await moverBloque(plan.id, bloqueId, donde);
        if (r.error !== undefined) {
          setBloques((b) => b.map((x) => (x.id === bloqueId ? { ...x, ...anterior } : x)));
          avisar(r.error);
        }
      });
    },
    [avisar, encolar, plan.id]
  );

  /* ============================ Arrastre (ratón y dedo) ============================ */

  const calcularPrevio = useCallback((x: number, y: number, origen: Origen): PrevioExt | null => {
    const L = ultimo.current;
    const curso = L.mapaCursos.get(origen.cursoId);
    if (!curso) return null;
    const el = (document.elementFromPoint(x, y) as HTMLElement | null)?.closest("[data-columna]") as HTMLElement | null;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const compensar = origen.tipo === "bloque" ? origen.offsetMin : 6;
    let inicio = ajustarAlPaso(GRILLA_INICIO + (y - rect.top) / PX_POR_MIN - compensar);
    inicio = Math.min(Math.max(inicio, GRILLA_INICIO), GRILLA_FIN - curso.duracion_min);
    const dia = Number(el.dataset.dia);
    const aula = el.dataset.aula ?? "";
    const choque = !!bloqueQueChoca(L.bloques, L.mapaCursos, { aula_id: aula, dia, inicio_min: inicio }, curso.duracion_min, origen.tipo === "bloque" ? origen.bloqueId : undefined);
    return { clave: el.dataset.columna ?? "", inicio, choque, duracion: curso.duracion_min, color: curso.color, dia, aulaId: aula };
  }, []);

  const terminarArrastre = useCallback(() => {
    const i = interno.current;
    if (i?.temporizador) clearTimeout(i.temporizador);
    if (i?.desplazamiento) clearInterval(i.desplazamiento);
    interno.current = null;
    window.removeEventListener("pointermove", alMover);
    window.removeEventListener("pointerup", alSoltar);
    window.removeEventListener("pointercancel", alCancelar);
    window.removeEventListener("touchmove", impedirDesplazar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function impedirDesplazar(e: TouchEvent) {
    if (interno.current?.activo) e.preventDefault();
  }

  function alMover(e: PointerEvent) {
    const i = interno.current;
    if (!i) return;
    i.x = e.clientX;
    i.y = e.clientY;
    if (!i.activo) {
      const d = Math.hypot(e.clientX - i.x0, e.clientY - i.y0);
      if (i.tipo === "touch" && !i.listo) {
        if (d > 9) terminarArrastre(); // el dedo se movió antes del toque largo: era un desplazamiento
        return;
      }
      if (d < 5) return;
      i.activo = true;
      // Mientras se arrastra, el calendario se desplaza solo si el cursor está cerca del borde
      i.desplazamiento = setInterval(() => {
        const c = contenedor.current;
        const act = interno.current;
        if (!c || !act?.activo) return;
        const r = c.getBoundingClientRect();
        if (act.y < r.top + 70) c.scrollTop -= 14;
        else if (act.y > r.bottom - 70) c.scrollTop += 14;
        setArrastre((a) => (a ? { ...a, previo: calcularPrevio(act.x, act.y, act.origen) } : a));
      }, 40);
    }
    setArrastre({ origen: i.origen, x: e.clientX, y: e.clientY, previo: calcularPrevio(e.clientX, e.clientY, i.origen) });
  }

  function alSoltar(e: PointerEvent) {
    const i = interno.current;
    if (!i) return;
    const origen = i.origen;
    const activo = i.activo;
    terminarArrastre();
    setArrastre(null);
    if (!activo) {
      // Un toque sin arrastrar: selecciona el bloque o toma la ficha «en la mano»
      if (origen.tipo === "bloque") setSeleccionado((s) => (s === origen.bloqueId ? null : origen.bloqueId));
      else setFichaMano((f) => (f === origen.cursoId ? null : origen.cursoId));
      return;
    }
    const previo = calcularPrevio(e.clientX, e.clientY, origen);
    if (!previo) return;
    if (previo.choque) {
      avisar("Ese espacio ya está ocupado por otra clase.");
      return;
    }
    if (origen.tipo === "ficha") colocarFicha(origen.cursoId, previo.dia, previo.aulaId, previo.inicio);
    else moverLocal(origen.bloqueId, { aula_id: previo.aulaId, dia: previo.dia, inicio_min: previo.inicio });
  }

  function alCancelar() {
    terminarArrastre();
    setArrastre(null);
  }

  function presionar(e: EventoPuntero<HTMLElement>, origen: Origen) {
    if (!ultimo.current.editable && origen.tipo === "ficha") return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const t = e.pointerType;
    const nuevo = {
      activo: false,
      x0: e.clientX,
      y0: e.clientY,
      x: e.clientX,
      y: e.clientY,
      origen,
      tipo: t,
      listo: t !== "touch",
      temporizador: null as ReturnType<typeof setTimeout> | null,
      desplazamiento: null as ReturnType<typeof setInterval> | null,
    };
    if (t === "touch") {
      nuevo.temporizador = setTimeout(() => {
        nuevo.listo = true;
        if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(15);
      }, 320);
    }
    interno.current = nuevo;
    window.addEventListener("pointermove", alMover);
    window.addEventListener("pointerup", alSoltar);
    window.addEventListener("pointercancel", alCancelar);
    window.addEventListener("touchmove", impedirDesplazar, { passive: false });
  }

  useEffect(() => terminarArrastre, [terminarArrastre]);

  function presionarBloque(e: EventoPuntero<HTMLDivElement>, b: HorarioBloque) {
    e.stopPropagation();
    if (!editable) {
      setSeleccionado((s) => (s === b.id ? null : b.id));
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    presionar(e, { tipo: "bloque", bloqueId: b.id, cursoId: b.curso_id, offsetMin: Math.max(0, (e.clientY - rect.top) / PX_POR_MIN) });
  }

  function tocarColumna(clientY: number, col: ColumnaGrilla, rectTop: number) {
    if (!fichaMano || !editable) {
      setSeleccionado(null);
      return;
    }
    const curso = mapaCursos.get(fichaMano);
    if (!curso) return;
    let inicio = ajustarAlPaso(GRILLA_INICIO + (clientY - rectTop) / PX_POR_MIN - 6);
    inicio = Math.min(Math.max(inicio, GRILLA_INICIO), GRILLA_FIN - curso.duracion_min);
    colocarFicha(fichaMano, col.dia, col.aulaId, inicio);
  }

  /* ============================ Cursos ============================ */

  async function guardarCurso(datos: DatosCursoPlan) {
    setGuardandoCurso(true);
    setErrorCurso(null);
    const editando = modalCurso?.curso;
    const r = await encolar(() => (editando ? actualizarCursoPlan(plan.id, editando.id, datos) : crearCursoPlan(plan.id, datos)));
    setGuardandoCurso(false);
    if (r.error !== undefined) {
      setErrorCurso(r.error);
      return;
    }
    setCursos((c) => (editando ? c.map((x) => (x.id === r.curso.id ? r.curso : x)) : [...c, r.curso]));
    setModalCurso(null);
    avisar(editando ? "Curso actualizado." : "Curso agregado. Arrastra su ficha al horario.", "ok");
  }

  async function quitarCurso(curso: HorarioCurso) {
    setBorrarCurso(null);
    const antes = { cursos, bloques };
    setCursos((c) => c.filter((x) => x.id !== curso.id));
    setBloques((b) => b.filter((x) => x.curso_id !== curso.id));
    if (fichaMano === curso.id) setFichaMano(null);
    const r = await encolar(() => eliminarCursoPlan(plan.id, curso.id));
    if (r.error !== undefined) {
      setCursos(antes.cursos);
      setBloques(antes.bloques);
      avisar(r.error);
    }
  }

  /* ============================ Cabecera ============================ */

  async function guardarCabecera(cambios: { nombre?: string; periodo?: string; estado?: EstadoPlanificacion }) {
    const r = await encolar(() => actualizarPlanificacion(plan.id, cambios));
    if (r.error !== undefined) {
      avisar(r.error);
      setCab({ nombre: plan.nombre, periodo: plan.periodo ?? "", estado: plan.estado });
    } else router.refresh();
  }

  async function duplicar() {
    setDuplicando(true);
    const r = await crearPlanificacion({ nombre: `${cab.nombre} (copia)`, periodo: cab.periodo, base: plan.id });
    setDuplicando(false);
    if (r.error !== undefined) avisar(r.error);
    else router.push(`${base}/${r.id}`);
  }

  /* ============================ Aulas ============================ */

  async function agregarAula() {
    const nombre = nuevaAula.trim();
    if (!nombre) return;
    const r = await encolar(() => crearAula(plan.id, nombre));
    if (r.error !== undefined) return avisar(r.error);
    setAulas((a) => [...a, r.aula]);
    setNuevaAula("");
  }

  async function cambiarNombreAula(id: string, nombre: string) {
    const limpio = nombre.trim();
    const actual = aulas.find((a) => a.id === id);
    if (!limpio || !actual || limpio === actual.nombre) return;
    setAulas((a) => a.map((x) => (x.id === id ? { ...x, nombre: limpio } : x)));
    const r = await encolar(() => renombrarAula(plan.id, id, limpio));
    if (r.error !== undefined) {
      setAulas((a) => a.map((x) => (x.id === id ? actual : x)));
      avisar(r.error);
    }
  }

  async function quitarAula(aula: HorarioAula) {
    setBorrarAula(null);
    const antes = { aulas, bloques };
    setAulas((a) => a.filter((x) => x.id !== aula.id));
    setBloques((b) => b.filter((x) => x.aula_id !== aula.id));
    if (aulaId === aula.id) setAulaId(aulas.find((a) => a.id !== aula.id)?.id ?? "");
    const r = await encolar(() => eliminarAula(plan.id, aula.id));
    if (r.error !== undefined) {
      setAulas(antes.aulas);
      setBloques(antes.bloques);
      avisar(r.error);
    }
  }

  /* ============================ Bloque seleccionado ============================ */

  const bloqueSel = bloques.find((b) => b.id === seleccionado) ?? null;
  const cursoSel = bloqueSel ? mapaCursos.get(bloqueSel.curso_id) : null;

  async function quitarBloqueSel() {
    if (!bloqueSel) return;
    const b = bloqueSel;
    setSeleccionado(null);
    setBloques((x) => x.filter((y) => y.id !== b.id));
    const r = await encolar(() => eliminarBloque(plan.id, b.id));
    if (r.error !== undefined) {
      setBloques((x) => [...x, b]);
      avisar(r.error);
    }
  }

  const horasOcupadas = (id: string) => bloques.filter((b) => b.aula_id === id).reduce((s, b) => s + (mapaCursos.get(b.curso_id)?.duracion_min ?? 0), 0);
  const vecesColocado = (id: string) => bloques.filter((b) => b.curso_id === id).length;
  const estadoGuardado = pendientes > 0 ? "guardando" : "ok";

  /* ============================ Pantalla ============================ */

  const arrastrado = arrastre ? mapaCursos.get(arrastre.origen.cursoId) : null;

  return (
    <div className="flex flex-col gap-4">
      {/* ===== Cabecera ===== */}
      <section className="hero-fondo relative overflow-hidden rounded-3xl p-5 text-white shadow-xl shadow-azul-oscuro/25 sm:p-6">
        <div className="hero-puntos pointer-events-none absolute inset-0 opacity-60" />
        <div className="mancha -right-16 -top-20 h-56 w-56 bg-amber-300/50" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 basis-72">
            <Link href={base} className="text-sm font-bold text-sky-200 hover:underline">
              ← Historial de horarios
            </Link>
            <input
              value={cab.nombre}
              disabled={!editable}
              onChange={(e) => setCab((c) => ({ ...c, nombre: e.target.value }))}
              onBlur={() => cab.nombre.trim() !== plan.nombre && void guardarCabecera({ nombre: cab.nombre })}
              aria-label="Nombre del horario"
              className="mt-1 w-full rounded-xl bg-white/10 px-3 py-1.5 text-2xl font-extrabold text-white outline-none ring-white/30 transition focus:bg-white/20 focus:ring-2 disabled:bg-transparent sm:text-3xl"
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                value={cab.periodo}
                disabled={!editable}
                onChange={(e) => setCab((c) => ({ ...c, periodo: e.target.value }))}
                onBlur={() => cab.periodo.trim() !== (plan.periodo ?? "") && void guardarCabecera({ periodo: cab.periodo })}
                placeholder="Periodo (ej. Vacaciones de invierno 2027)"
                aria-label="Periodo"
                className="min-w-0 flex-1 basis-60 rounded-xl bg-white/10 px-3 py-1.5 text-sm font-semibold text-white outline-none placeholder:text-white/50 focus:bg-white/20 focus:ring-2 focus:ring-white/30 disabled:bg-transparent"
              />
              <Ayuda titulo="Estado del horario" texto="Borrador: todavía lo estás pensando. En planificación: lo estás armando. Vigente: es el horario que se usa ahora. Archivado: queda guardado solo para consultar y ya no se modifica.">
                <select
                  value={cab.estado}
                  disabled={!puedeEditarBase}
                  onChange={(e) => {
                    const estado = e.target.value as EstadoPlanificacion;
                    setCab((c) => ({ ...c, estado }));
                    void guardarCabecera({ estado });
                  }}
                  aria-label="Estado"
                  className="rounded-xl bg-white px-3 py-1.5 text-sm font-extrabold text-azul-oscuro outline-none"
                >
                  {Object.entries(ETIQUETA_ESTADO).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.texto}
                    </option>
                  ))}
                </select>
              </Ayuda>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-extrabold ${estadoGuardado === "ok" ? "bg-emerald-400/90 text-azul-oscuro" : "bg-amber-300 text-azul-oscuro"}`}
              role="status"
            >
              {estadoGuardado === "guardando" && <span className="h-3 w-3 animate-spin rounded-full border-2 border-azul-oscuro/30 border-t-azul-oscuro" />}
              {estadoGuardado === "ok" ? "✓ Todo guardado" : "Guardando…"}
            </span>
            <Ayuda titulo="Exportar PDF" texto="Abre el horario listo para imprimir o guardar como PDF, a hoja completa y sin márgenes, con los colores de cada curso. Elige una hoja por aula o una hoja por día.">
              <span className="inline-flex overflow-hidden rounded-xl bg-white text-sm font-extrabold text-azul-oscuro shadow">
                <a href={`/imprimir-horario/${plan.id}?vista=aulas`} target="_blank" rel="noopener noreferrer" className="px-3 py-2 transition-colors hover:bg-sky-50">
                  📄 PDF por aula
                </a>
                <a href={`/imprimir-horario/${plan.id}?vista=dias`} target="_blank" rel="noopener noreferrer" className="border-l border-gray-200 px-3 py-2 transition-colors hover:bg-sky-50">
                  PDF por día
                </a>
              </span>
            </Ayuda>
            {puedeEditarBase && (
              <button type="button" onClick={duplicar} disabled={duplicando} className="rounded-xl bg-white/15 px-3 py-2 text-sm font-extrabold ring-1 ring-white/40 transition-all hover:bg-white/25 active:scale-95 disabled:opacity-60">
                {duplicando ? "Duplicando…" : "📑 Duplicar"}
              </button>
            )}
          </div>
        </div>
      </section>

      {cab.estado === "archivado" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-700 ring-1 ring-slate-200">
          <span>📦 Este horario está archivado: solo se puede consultar. Para armar uno nuevo a partir de él, duplícalo.</span>
          {puedeEditarBase && (
            <button type="button" onClick={duplicar} className="rounded-xl bg-azul-brillante px-4 py-2 font-extrabold text-white shadow active:scale-95">
              Duplicar como borrador
            </button>
          )}
        </div>
      )}
      {!puedeEditarBase && cab.estado !== "archivado" && (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800 ring-1 ring-amber-200">Solo lectura: no tienes permiso para modificar este horario.</p>
      )}

      {avisosDocente.length > 0 && (
        <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200" role="alert">
          <p className="font-extrabold">⚠ {avisosDocente.length === 1 ? "Un docente tiene dos clases a la misma hora" : `${avisosDocente.length} docentes con dos clases a la misma hora`}</p>
          <ul className="mt-1 list-disc pl-5 text-xs font-semibold">
            {avisosDocente.slice(0, 5).map((a, i) => (
              <li key={i}>
                <b>{a.docente}</b> · {a.texto}
              </li>
            ))}
          </ul>
        </div>
      )}

      {fichaMano && mapaCursos.get(fichaMano) && (
        <div className="entrada flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-sky-50 px-4 py-3 text-sm font-bold text-azul-oscuro ring-1 ring-sky-200">
          <span>
            🧩 Tienes en la mano «{mapaCursos.get(fichaMano)!.nombre}»: <span className="text-azul-brillante">toca en el calendario el lugar donde quieres ponerla.</span>
          </span>
          <button type="button" onClick={() => setFichaMano(null)} className="rounded-lg bg-white px-3 py-1 text-xs font-extrabold shadow-sm active:scale-95">
            Soltar
          </button>
        </div>
      )}

      {/* ===== Pestañas (celular) ===== */}
      <div className="flex gap-1.5 rounded-2xl bg-white p-1.5 shadow md:hidden" role="tablist">
        {(
          [
            ["horario", "📅 Horario"],
            ["cursos", "📚 Cursos"],
            ["fichas", "🧩 Fichas"],
          ] as const
        ).map(([k, t]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={panel === k}
            onClick={() => setPanel(k)}
            className={`flex-1 rounded-xl py-2.5 text-sm font-extrabold transition-all active:scale-95 ${panel === k ? "bg-azul-brillante text-white shadow-md" : "text-gray-600"}`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[17rem_14.5rem_minmax(0,1fr)]">
        {/* ===== 1. Cursos ===== */}
        <section className={`${panel === "cursos" ? "block" : "hidden"} rounded-3xl bg-white p-4 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100 md:block`}>
          <div className="mb-3 flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-sm font-extrabold text-white">1</span>
            <div>
              <h2 className="font-extrabold text-azul-oscuro">Planificación de cursos</h2>
              <p className="text-xs text-gray-500">Registra los cursos que se dictarán.</p>
            </div>
          </div>
          {editable && (
            <button
              type="button"
              onClick={() => {
                setErrorCurso(null);
                setModalCurso({ curso: null });
              }}
              className="mb-3 w-full rounded-xl bg-gradient-to-b from-violet-500 to-indigo-600 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-indigo-500/30 transition-all hover:-translate-y-0.5 active:scale-[0.98]"
            >
              ➕ Agregar curso
            </button>
          )}
          <ul className="flex max-h-[34rem] flex-col gap-1.5 overflow-y-auto pr-1">
            {cursos.map((c) => (
              <li key={c.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-2 ring-1 ring-slate-100">
                <span className="h-5 w-5 shrink-0 rounded-full ring-2 ring-white" style={{ background: c.color }} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold text-azul-oscuro">{c.nombre}</p>
                  <p className="truncate text-[11px] font-semibold text-gray-500">
                    {textoDuracion(c.duracion_min)}
                    {c.grupo ? ` · ${c.grupo}` : ""} · en el horario: {vecesColocado(c.id)}
                  </p>
                </div>
                {editable && (
                  <>
                    <button type="button" onClick={() => { setErrorCurso(null); setModalCurso({ curso: c }); }} aria-label={`Editar ${c.nombre}`} className="grid h-8 w-8 place-items-center rounded-lg text-sm hover:bg-sky-100">
                      ✏️
                    </button>
                    <button type="button" onClick={() => setBorrarCurso(c)} aria-label={`Quitar ${c.nombre}`} className="grid h-8 w-8 place-items-center rounded-lg text-sm hover:bg-rose-100">
                      🗑
                    </button>
                  </>
                )}
              </li>
            ))}
            {cursos.length === 0 && <li className="rounded-xl bg-sky-50 px-3 py-6 text-center text-sm font-semibold text-azul-oscuro">Aún no hay cursos. Agrega el primero con el botón violeta.</li>}
          </ul>
        </section>

        {/* ===== 2. Fichas ===== */}
        <section className={`${panel === "fichas" ? "block" : "hidden"} rounded-3xl bg-white p-4 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100 md:block`}>
          <div className="mb-3 flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-sm font-extrabold text-white">2</span>
            <div>
              <h2 className="font-extrabold text-azul-oscuro">Fichas del horario</h2>
              <p className="text-xs text-gray-500">Arrástralas al calendario.</p>
            </div>
          </div>
          <div className="flex max-h-[34rem] flex-col gap-4 overflow-y-auto py-2 pl-5 pr-1">
            {cursos.map((c) => (
              <div
                key={c.id}
                onPointerDown={(e) => presionar(e, { tipo: "ficha", cursoId: c.id })}
                className={`select-none ${editable ? "cursor-grab active:cursor-grabbing" : ""} ${fichaMano === c.id ? "scale-[1.03] drop-shadow-xl" : ""}`}
                style={{ WebkitTouchCallout: "none" }}
              >
                <FichaPuzzle
                  color={c.color}
                  pestana="izquierda"
                  className={`px-3 py-2 text-center ${fichaMano === c.id ? "ring-4 ring-azul-brillante/50" : ""}`}
                  style={{ minHeight: Math.max(46, Math.min(c.duracion_min * 0.55, 150)) }}
                >
                  <p className="text-sm font-extrabold leading-tight">{c.nombre}</p>
                  {c.grupo && <p className="text-[10px] font-semibold leading-tight opacity-75">{c.grupo}</p>}
                  <p className="text-xs font-bold" style={{ color: bordeFicha(c.color) }}>
                    {textoDuracion(c.duracion_min)}
                  </p>
                </FichaPuzzle>
              </div>
            ))}
            {cursos.length === 0 && <p className="rounded-xl bg-sky-50 px-3 py-6 text-center text-sm font-semibold text-azul-oscuro">Cuando agregues cursos, aquí aparecen sus fichas.</p>}
          </div>
          {editable && cursos.length > 0 && (
            <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-semibold leading-snug text-amber-900">
              En el celular: mantén presionada una ficha y arrástrala, o tócala y luego toca el lugar en el calendario.
            </p>
          )}
        </section>

        {/* ===== 3. Horario ===== */}
        <section className={`${panel === "horario" ? "block" : "hidden"} min-w-0 md:col-span-2 md:block xl:col-span-1`}>
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-3xl bg-white p-3 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-sm font-extrabold text-white">3</span>
            <h2 className="mr-1 font-extrabold text-azul-oscuro">Armado del horario</h2>

            <div className="flex overflow-hidden rounded-xl ring-1 ring-sky-200" role="group" aria-label="Vista">
              {(
                [
                  ["semana", "Semana por aula"],
                  ["dia", "Un día, todas las aulas"],
                ] as const
              ).map(([k, t]) => (
                <button key={k} type="button" aria-pressed={vista === k} onClick={() => setVista(k)} className={`px-3 py-2 text-xs font-extrabold transition-colors ${vista === k ? "bg-azul-brillante text-white" : "bg-white text-gray-600 hover:bg-sky-50"}`}>
                  {t}
                </button>
              ))}
            </div>

            {vista === "semana" ? (
              <label className="flex items-center gap-1.5 text-sm font-bold text-gray-600">
                Aula
                <select value={aulaId} onChange={(e) => setAulaId(e.target.value)} className={entrada}>
                  {aulas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nombre}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="flex items-center gap-1.5 text-sm font-bold text-gray-600">
                Día
                <select value={diaSel} onChange={(e) => setDiaSel(Number(e.target.value))} className={entrada}>
                  {DIAS_HORARIO.map((d) => (
                    <option key={d.valor} value={d.valor}>
                      {d.largo}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {editable && (
              <Ayuda titulo="Repetir al soltar" texto="Si la clase se repite (por ejemplo lunes, miércoles y viernes), elige aquí una opción y al soltar la ficha se coloca en los tres días a la misma hora. Si algún día ya está ocupado, solo se omite ese día.">
                <div className="flex items-center gap-1 rounded-xl bg-amber-50 p-1 ring-1 ring-amber-200" role="group" aria-label="Repetir al soltar">
                  <span className="px-2 text-[11px] font-extrabold uppercase text-amber-800">Al soltar:</span>
                  {(
                    [
                      ["uno", "Solo ese día"],
                      ["lmv", "L-M-V"],
                      ["mjs", "M-J-S"],
                    ] as const
                  ).map(([k, t]) => (
                    <button key={k} type="button" aria-pressed={repetir === k} onClick={() => setRepetir(k)} className={`rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition-all active:scale-95 ${repetir === k ? "bg-amber-400 text-azul-oscuro shadow" : "text-amber-900 hover:bg-amber-100"}`}>
                      {t}
                    </button>
                  ))}
                </div>
              </Ayuda>
            )}
          </div>

          <GrillaHorario
            contenedor={contenedor}
            columnas={columnas}
            bloques={bloques}
            cursos={mapaCursos}
            seleccionado={seleccionado}
            previo={arrastre?.previo ?? null}
            conAviso={conAviso}
            puedeEditar={editable}
            hayFichaEnMano={!!fichaMano}
            alPresionarBloque={presionarBloque}
            alTocarColumna={tocarColumna}
          />

          {/* Curso seleccionado */}
          <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
            <section className="rounded-3xl bg-white p-4 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100">
              <h3 className="mb-2 flex items-center gap-2 font-extrabold text-azul-oscuro">🧩 Clase seleccionada</h3>
              {bloqueSel && cursoSel ? (
                <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
                  <FichaPuzzle color={cursoSel.color} className="w-36 px-3 py-3 text-center">
                    <p className="text-sm font-extrabold leading-tight">{cursoSel.nombre}</p>
                    {cursoSel.grupo && <p className="text-[11px] font-semibold opacity-80">{cursoSel.grupo}</p>}
                    <p className="mt-1 text-xs font-bold">{textoDuracion(cursoSel.duracion_min)}</p>
                  </FichaPuzzle>
                  <div className="grid grid-cols-2 gap-2.5 text-sm">
                    <label className="col-span-2 flex flex-col gap-1 font-bold text-gray-600 sm:col-span-1">
                      Hora de inicio
                      <input
                        type="time"
                        step={900}
                        disabled={!editable}
                        value={formatoHora(bloqueSel.inicio_min)}
                        onChange={(e) => {
                          const m = parseHora(e.target.value);
                          if (m === null) return;
                          if (m < GRILLA_INICIO || m + cursoSel.duracion_min > GRILLA_FIN) return avisar(`El horario va de ${formatoHora(GRILLA_INICIO)} a ${formatoHora(GRILLA_FIN)}.`);
                          moverLocal(bloqueSel.id, { aula_id: bloqueSel.aula_id, dia: bloqueSel.dia, inicio_min: m });
                        }}
                        className={entrada}
                      />
                    </label>
                    <div className="flex flex-col gap-1 font-bold text-gray-600">
                      Termina a las
                      <span className="rounded-xl bg-sky-50 px-3 py-2 font-mono text-base font-extrabold text-azul-brillante">{formatoHora(bloqueSel.inicio_min + cursoSel.duracion_min)}</span>
                    </div>
                    <label className="flex flex-col gap-1 font-bold text-gray-600">
                      Día
                      <select disabled={!editable} value={bloqueSel.dia} onChange={(e) => moverLocal(bloqueSel.id, { aula_id: bloqueSel.aula_id, dia: Number(e.target.value), inicio_min: bloqueSel.inicio_min })} className={entrada}>
                        {DIAS_HORARIO.map((d) => (
                          <option key={d.valor} value={d.valor}>
                            {d.largo}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 font-bold text-gray-600">
                      Aula
                      <select disabled={!editable} value={bloqueSel.aula_id} onChange={(e) => moverLocal(bloqueSel.id, { aula_id: e.target.value, dia: bloqueSel.dia, inicio_min: bloqueSel.inicio_min })} className={entrada}>
                        {aulas.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.nombre}
                          </option>
                        ))}
                      </select>
                    </label>
                    {cursoSel.docente_id && <p className="col-span-2 text-xs font-semibold text-gray-500">👩‍🏫 Docente: {nombreDocente(cursoSel.docente_id)}</p>}
                    {editable && (
                      <button type="button" onClick={quitarBloqueSel} className="col-span-2 rounded-xl bg-rose-50 py-2 text-sm font-extrabold text-rose-600 transition-all hover:bg-rose-100 active:scale-95">
                        🗑 Quitar esta clase del horario
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="rounded-xl bg-sky-50 px-4 py-6 text-center text-sm font-semibold text-azul-oscuro">Toca una clase del calendario para ver y cambiar su hora, día y aula.</p>
              )}
            </section>

            <section className="rounded-3xl bg-white p-4 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100">
              <h3 className="mb-2 font-extrabold text-azul-oscuro">🏫 Aulas</h3>
              <ul className="flex flex-col gap-1.5">
                {aulas.map((a) => (
                  <li key={a.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-1.5 ring-1 ring-slate-100">
                    {editable ? (
                      <input
                        defaultValue={a.nombre}
                        onBlur={(e) => void cambiarNombreAula(a.id, e.target.value)}
                        aria-label={`Nombre del aula ${a.nombre}`}
                        className="min-w-0 flex-1 rounded-lg bg-transparent px-1.5 py-1 text-sm font-extrabold text-azul-oscuro outline-none focus:bg-white focus:ring-2 focus:ring-azul-brillante/30"
                      />
                    ) : (
                      <span className="flex-1 text-sm font-extrabold text-azul-oscuro">{a.nombre}</span>
                    )}
                    <span className="text-[11px] font-bold text-gray-500">{textoDuracion(horasOcupadas(a.id)) === "0 min" ? "libre" : textoDuracion(horasOcupadas(a.id))}</span>
                    {editable && aulas.length > 1 && (
                      <button type="button" onClick={() => setBorrarAula(a)} aria-label={`Quitar ${a.nombre}`} className="grid h-7 w-7 place-items-center rounded-lg text-xs hover:bg-rose-100">
                        🗑
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {editable && (
                <div className="mt-2 flex gap-2">
                  <input value={nuevaAula} onChange={(e) => setNuevaAula(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void agregarAula()} placeholder="Nueva aula…" className={`${entrada} min-w-0 flex-1`} />
                  <button type="button" onClick={() => void agregarAula()} disabled={!nuevaAula.trim()} className="rounded-xl bg-azul-brillante px-3 py-2 text-sm font-extrabold text-white shadow active:scale-95 disabled:opacity-40">
                    ➕
                  </button>
                </div>
              )}
              <p className="mt-2 text-[11px] text-gray-400">Cada curso conserva su color en la lista, la ficha, el horario y el PDF.</p>
            </section>
          </div>
        </section>
      </div>

      {/* ===== Ficha que se arrastra ===== */}
      {arrastre?.origen && arrastrado &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="pointer-events-none fixed z-[400] w-32 -translate-x-1/2 -translate-y-1/2 rotate-2 opacity-90 drop-shadow-2xl" style={{ left: arrastre.x, top: arrastre.y }}>
            <FichaPuzzle color={arrastrado.color} className="px-2 py-2.5 text-center" style={{ minHeight: Math.min(Math.max(arrastrado.duracion_min * 0.55, 46), 130) }}>
              <p className="text-xs font-extrabold leading-tight">{arrastrado.nombre}</p>
              <p className="text-[10px] font-bold">{textoDuracion(arrastrado.duracion_min)}</p>
            </FichaPuzzle>
          </div>,
          document.body
        )}

      {/* ===== Aviso ===== */}
      {aviso && (
        <div key={aviso.id} className="popup-entrar pointer-events-none fixed inset-x-0 bottom-5 z-[350] flex justify-center px-4" role="status" aria-live="polite">
          <span className={`max-w-md rounded-2xl px-4 py-3 text-sm font-extrabold shadow-2xl ${aviso.tipo === "error" ? "bg-red-700 text-white ring-2 ring-red-300" : "bg-emerald-600 text-white"}`}>{aviso.texto}</span>
        </div>
      )}

      {modalCurso && (
        <FormularioCursoPlan
          inicial={modalCurso.curso}
          cursos={cursos}
          docentes={docentes}
          guardando={guardandoCurso}
          error={errorCurso}
          alGuardar={(d) => void guardarCurso(d)}
          alCerrar={() => setModalCurso(null)}
        />
      )}

      <ModalConfirmacion
        abierto={!!borrarCurso}
        titulo="Quitar el curso"
        mensaje={borrarCurso ? `¿Quitar «${borrarCurso.nombre}» de esta planificación? También desaparecen sus ${vecesColocado(borrarCurso.id)} clase(s) del horario.` : ""}
        textoConfirmar="Sí, quitar"
        onConfirmar={() => borrarCurso && void quitarCurso(borrarCurso)}
        onCancelar={() => setBorrarCurso(null)}
      />
      <ModalConfirmacion
        abierto={!!borrarAula}
        titulo="Quitar el aula"
        mensaje={borrarAula ? `¿Quitar «${borrarAula.nombre}»? También desaparecen sus clases del horario.` : ""}
        textoConfirmar="Sí, quitar"
        onConfirmar={() => borrarAula && void quitarAula(borrarAula)}
        onCancelar={() => setBorrarAula(null)}
      />
    </div>
  );
}
