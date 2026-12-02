"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent as EventoPuntero } from "react";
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
  cambiarDuracionBloque,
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
  ajustarAlPaso,
  bloqueQueChoca,
  duracionDe,
  choquesDeDocentes,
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
  const [vista, setVista] = useState<"semana" | "dia" | "todo">("semana");
  const [aulaId, setAulaId] = useState(aulasIni[0]?.id ?? "");
  const [diaSel, setDiaSel] = useState(1);
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const [fichaMano, setFichaMano] = useState<string | null>(null);
  const [repetir, setRepetir] = useState<Repetir>("uno");
  const [aviso, setAviso] = useState<{ id: number; texto: string; tipo: "error" | "ok" } | null>(null);
  const [pxMin, setPxMin] = useState(0.8);
  const [opciones, setOpciones] = useState(false);
  const [modalDatos, setModalDatos] = useState(false);
  const [modalPdf, setModalPdf] = useState(false);
  const montado = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [modalCurso, setModalCurso] = useState<{ curso: HorarioCurso | null; bloque?: HorarioBloque } | null>(null);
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
  const ultimo = useRef({ bloques, mapaCursos, repetir, editable, aulaId, pxMin });
  useEffect(() => {
    ultimo.current = { bloques, mapaCursos, repetir, editable, aulaId, pxMin };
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

  /* ----- El horario siempre cabe en pantalla: se calcula cuánto mide cada minuto ----- */
  useEffect(() => {
    const el = contenedor.current;
    if (!el) return;
    const medir = () => {
      const cab = el.querySelector<HTMLElement>("[data-cabecera]")?.offsetHeight ?? 36;
      const px = (el.clientHeight - cab - 2) / (GRILLA_FIN - GRILLA_INICIO);
      if (px > 0) setPxMin(Math.min(Math.max(px, 0.3), 1.6));
    };
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, [montado]);

  /* ----- Columnas según la vista ----- */
  const columnas: ColumnaGrilla[] = useMemo(() => {
    if (vista === "semana") return DIAS_HORARIO.map((d) => ({ clave: `d${d.valor}`, etiqueta: d.largo, dia: d.valor, aulaId }));
    if (vista === "todo")
      return DIAS_HORARIO.flatMap((d) => aulas.map((a, i) => ({ clave: `t${d.valor}-${a.id}`, etiqueta: a.nombre, sub: d.corto, dia: d.valor, aulaId: a.id, inicioGrupo: i === 0 })));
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
        nuevos.push({ id: `tmp-${Date.now()}-${d}`, planificacion_id: plan.id, curso_id: cursoId, ...donde, created_at: "", duracion_min: null });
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
      if (bloqueQueChoca(L.bloques, L.mapaCursos, donde, duracionDe(actual, curso), bloqueId)) {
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
    const enMovimiento = origen.tipo === "bloque" ? L.bloques.find((b) => b.id === origen.bloqueId) : undefined;
    const dur = enMovimiento ? duracionDe(enMovimiento, curso) : curso.duracion_min;
    const el = (document.elementFromPoint(x, y) as HTMLElement | null)?.closest("[data-columna]") as HTMLElement | null;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const compensar = origen.tipo === "bloque" ? origen.offsetMin : 6;
    let inicio = ajustarAlPaso(GRILLA_INICIO + (y - rect.top) / L.pxMin - compensar);
    inicio = Math.min(Math.max(inicio, GRILLA_INICIO), GRILLA_FIN - dur);
    const dia = Number(el.dataset.dia);
    const aula = el.dataset.aula ?? "";
    const choque = !!bloqueQueChoca(L.bloques, L.mapaCursos, { aula_id: aula, dia, inicio_min: inicio }, dur, origen.tipo === "bloque" ? origen.bloqueId : undefined);
    return { clave: el.dataset.columna ?? "", inicio, choque, duracion: dur, color: curso.color, dia, aulaId: aula };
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
    presionar(e, { tipo: "bloque", bloqueId: b.id, cursoId: b.curso_id, offsetMin: Math.max(0, (e.clientY - rect.top) / pxMin) });
  }

  function tocarColumna(clientY: number, col: ColumnaGrilla, rectTop: number) {
    if (!fichaMano || !editable) {
      setSeleccionado(null);
      return;
    }
    const curso = mapaCursos.get(fichaMano);
    if (!curso) return;
    let inicio = ajustarAlPaso(GRILLA_INICIO + (clientY - rectTop) / pxMin - 6);
    inicio = Math.min(Math.max(inicio, GRILLA_INICIO), GRILLA_FIN - curso.duracion_min);
    colocarFicha(fichaMano, col.dia, col.aulaId, inicio);
  }

  /* ============================ Cursos ============================ */

  async function guardarCurso(datos: DatosCursoPlan) {
    setGuardandoCurso(true);
    setErrorCurso(null);
    const editando = modalCurso?.curso;
    const soloBloque = modalCurso?.bloque;
    // Con el lápiz de una ficha del horario, la duración cambia solo en esa ficha; el curso conserva la suya
    const datosCurso = editando && soloBloque ? { ...datos, duracion_min: editando.duracion_min } : datos;
    const r = await encolar(() => (editando ? actualizarCursoPlan(plan.id, editando.id, datosCurso) : crearCursoPlan(plan.id, datosCurso)));
    setGuardandoCurso(false);
    if (r.error !== undefined) {
      setErrorCurso(r.error);
      return;
    }
    setCursos((c) => (editando ? c.map((x) => (x.id === r.curso.id ? r.curso : x)) : [...c, r.curso]));
    setModalCurso(null);
    if (soloBloque) {
      let actual = soloBloque;
      const nuevoInicio = datos.inicio_min ?? soloBloque.inicio_min;
      if (nuevoInicio !== soloBloque.inicio_min) {
        moverLocal(soloBloque.id, { aula_id: soloBloque.aula_id, dia: soloBloque.dia, inicio_min: nuevoInicio });
        actual = { ...soloBloque, inicio_min: nuevoInicio };
      }
      if (datos.duracion_min !== duracionDe(soloBloque, editando ?? undefined)) await cambiarDuracion(actual, datos.duracion_min);
    }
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


  async function quitarBloque(b: HorarioBloque) {
    setSeleccionado((s) => (s === b.id ? null : s));
    setBloques((x) => x.filter((y) => y.id !== b.id));
    const r = await encolar(() => eliminarBloque(plan.id, b.id));
    if (r.error !== undefined) {
      setBloques((x) => [...x, b]);
      avisar(r.error);
    }
  }

  async function cambiarDuracion(b: HorarioBloque, minutos: number) {
    const curso = mapaCursos.get(b.curso_id);
    if (!curso || !editable) return;
    const nueva = minutos === curso.duracion_min ? null : minutos;
    if (b.inicio_min + minutos > GRILLA_FIN) return avisar("Con esa duración la clase pasa del final del horario.");
    if (bloqueQueChoca(bloques, mapaCursos, b, minutos, b.id)) return avisar("Con esa duración se pisaría con otra clase.");
    const antes = b.duracion_min;
    setBloques((x) => x.map((y) => (y.id === b.id ? { ...y, duracion_min: nueva } : y)));
    const r = await encolar(() => cambiarDuracionBloque(plan.id, b.id, nueva));
    if (r.error !== undefined) {
      setBloques((x) => x.map((y) => (y.id === b.id ? { ...y, duracion_min: antes } : y)));
      avisar(r.error);
    }
  }


  const horasOcupadas = (id: string) => bloques.filter((b) => b.aula_id === id).reduce((s, b) => s + duracionDe(b, mapaCursos.get(b.curso_id)), 0);
  const vecesColocado = (id: string) => bloques.filter((b) => b.curso_id === id).length;
  const estadoGuardado = pendientes > 0 ? "guardando" : "ok";

  /* ============================ Pantalla ============================ */

  const arrastrado = arrastre ? mapaCursos.get(arrastre.origen.cursoId) : null;

  return (
    <>
      {montado && createPortal(
        <section className="fixed inset-0 z-[200] flex flex-col items-center gap-3 overflow-hidden bg-slate-100 p-3 sm:p-6 tel:items-stretch tel:gap-1.5 tel:p-1.5 tel-h:grid tel-h:grid-cols-[minmax(0,1fr)_9.5rem] tel-h:grid-rows-[auto_minmax(0,1fr)]">
          <div className="relative flex w-full max-w-[1400px] shrink-0 flex-wrap items-center gap-2 rounded-3xl bg-white p-2 shadow-lg tel:max-w-none tel:gap-1.5 tel:rounded-2xl tel:p-1.5 tel-h:col-span-2 shadow-azul-medio/10 ring-1 ring-sky-100">
            <span className={`order-last rounded-full px-2.5 py-1.5 text-[11px] font-extrabold ${estadoGuardado === "ok" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`} role="status">
              {estadoGuardado === "ok" ? "✓ Guardado" : "Guardando…"}
            </span>
            {(
              <Link href={base} className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-extrabold text-azul-oscuro active:scale-95" title="Volver al historial de horarios">
                ← Historial
              </Link>
            )}
            {editable && (
              <button
                type="button"
                onClick={() => {
                  setErrorCurso(null);
                  setModalCurso({ curso: null });
                }}
                className="rounded-xl bg-gradient-to-b from-violet-500 to-indigo-600 px-4 py-2 text-sm font-extrabold text-white shadow-lg shadow-indigo-500/30 transition-all hover:-translate-y-0.5 active:scale-95"
              >
                ➕ Crear ficha
              </button>
            )}
            <button type="button" onClick={() => setOpciones((o) => !o)} aria-expanded={opciones} className="hidden rounded-xl bg-slate-100 px-3 py-2 text-xs font-extrabold text-azul-oscuro active:scale-95 tel:inline-flex">
              {opciones ? "✕ Cerrar" : "⚙ Opciones"}
            </button>
            <div className={`contents ${opciones ? "tel:flex" : "tel:hidden"} tel:absolute tel:inset-x-0 tel:top-full tel:z-50 tel:mt-1 tel:flex-wrap tel:items-center tel:gap-2 tel:rounded-2xl tel:bg-white tel:p-2 tel:shadow-2xl tel:ring-1 tel:ring-sky-200`}>
            <button type="button" onClick={() => setModalPdf(true)} className="order-last rounded-xl bg-slate-100 px-3 py-2 text-xs font-extrabold text-azul-oscuro active:scale-95">
              📄 PDF
            </button>
            <button type="button" onClick={() => setModalDatos(true)} className="order-last ml-auto max-w-[14rem] truncate rounded-xl bg-slate-100 px-3 py-2 text-xs font-extrabold text-azul-oscuro active:scale-95" title="Nombre, estado y aulas del horario">
              📝 {cab.nombre}
            </button>

            <div className="flex overflow-hidden rounded-xl ring-1 ring-sky-200" role="group" aria-label="Vista">
              {(
                [
                  ["semana", "Semana por aula"],
                  ["dia", "Un día, todas las aulas"],
                  ["todo", "Todas las aulas y días"],
                ] as const
              ).map(([k, t]) => (
                <button key={k} type="button" aria-pressed={vista === k} onClick={() => setVista(k)} className={`px-3 py-2 text-xs font-extrabold transition-colors ${vista === k ? "bg-azul-brillante text-white" : "bg-white text-gray-600 hover:bg-sky-50"}`}>
                  {t}
                </button>
              ))}
            </div>

            {vista === "todo" ? null : vista === "semana" ? (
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
          </div>

          {editable && cursos.length > 0 && (
            <div className="flex w-full max-w-[1400px] shrink-0 gap-3 overflow-x-auto rounded-2xl bg-white py-2 pl-5 pr-2 ring-1 tel:order-last tel:max-w-none tel:py-3 tel-h:order-none tel-h:col-start-2 tel-h:row-start-2 tel-h:min-h-0 tel-h:flex-col tel-h:gap-4 tel-h:overflow-y-auto tel-h:overflow-x-hidden tel-h:py-2 tel-h:pl-4 tel-h:pr-2 tel-h:[&_p]:whitespace-normal ring-sky-100">
              {cursos.map((c) => (
                <div key={c.id} onPointerDown={(e) => presionar(e, { tipo: "ficha", cursoId: c.id })} className={`relative shrink-0 cursor-grab select-none ${fichaMano === c.id ? "drop-shadow-xl" : ""}`} style={{ WebkitTouchCallout: "none" }}>
                  <FichaPuzzle color={c.color} pestana="izquierda" className={`px-3 py-1.5 text-center ${fichaMano === c.id ? "ring-4 ring-azul-brillante/50" : ""}`}>
                    <p className="whitespace-nowrap text-xs font-extrabold leading-tight">{c.nombre}</p>
                    {c.docente_id && <p className="whitespace-nowrap text-[10px] font-bold leading-tight opacity-90">👩‍🏫 {nombreDocente(c.docente_id)}</p>}
                    <p className="text-[10px] font-bold">{textoDuracion(c.duracion_min)}</p>
                  </FichaPuzzle>
                  {editable && (
                    <button type="button" aria-label={`Editar ${c.nombre}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => { setErrorCurso(null); setModalCurso({ curso: c }); }} className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-white text-[10px] shadow ring-1 ring-sky-200">
                      ✏️
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <GrillaHorario
            clase="min-h-0 w-full max-w-[1400px] flex-1 !max-h-none tel:max-w-none tel-h:col-start-1 tel-h:row-start-2"
            pxMin={pxMin}
            alEditar={editable ? (b) => { const cu = mapaCursos.get(b.curso_id); if (cu) { setErrorCurso(null); setModalCurso({ curso: cu, bloque: b }); } } : undefined}
            nombreDocente={nombreDocente}
            alQuitar={editable ? (b) => void quitarBloque(b) : undefined}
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
        </section>
        , document.body)}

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
          inicioInicial={modalCurso.bloque?.inicio_min}
          duracionInicial={modalCurso.bloque ? duracionDe(modalCurso.bloque, modalCurso.curso ?? undefined) : undefined}
          soloEstaFicha={!!modalCurso.bloque}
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

      {modalDatos && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center overflow-y-auto bg-azul-oscuro/60 p-4 backdrop-blur-sm" role="presentation" onClick={() => setModalDatos(false)}>
          <div role="dialog" aria-modal="true" aria-label="Datos del horario" onClick={(e) => e.stopPropagation()} className="popup-entrar my-auto w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="hero-fondo relative px-5 py-4 text-white">
              <h2 className="text-lg font-extrabold">Datos del horario</h2>
              <p className="text-sm text-white/75">Nombre, estado y aulas.</p>
            </div>
            <div className="flex max-h-[70dvh] flex-col gap-4 overflow-y-auto p-5">
              <label className="flex flex-col gap-1.5 text-sm font-bold text-gray-700">
                Nombre (es también el nombre del PDF)
                <input value={cab.nombre} disabled={!editable} onChange={(e) => setCab((c) => ({ ...c, nombre: e.target.value }))} onBlur={() => cab.nombre.trim() !== plan.nombre && void guardarCabecera({ nombre: cab.nombre })} className={entrada} />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-bold text-gray-700">
                Estado
                <select value={cab.estado} disabled={!puedeEditarBase} onChange={(e) => { const estado = e.target.value as EstadoPlanificacion; setCab((c) => ({ ...c, estado })); void guardarCabecera({ estado }); }} className={entrada}>
                  {Object.entries(ETIQUETA_ESTADO).map(([k, v]) => (
                    <option key={k} value={k}>{v.texto}</option>
                  ))}
                </select>
              </label>
              <div>
                <p className="mb-1.5 text-sm font-bold text-gray-700">🏫 Aulas</p>
                <ul className="flex flex-col gap-1.5">
                  {aulas.map((a) => (
                    <li key={a.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-1.5 ring-1 ring-slate-100">
                      {editable ? (
                        <input defaultValue={a.nombre} onBlur={(e) => void cambiarNombreAula(a.id, e.target.value)} aria-label={`Nombre del aula ${a.nombre}`} className="min-w-0 flex-1 rounded-lg bg-transparent px-1.5 py-1 text-sm font-extrabold text-azul-oscuro outline-none focus:bg-white focus:ring-2 focus:ring-azul-brillante/30" />
                      ) : (
                        <span className="flex-1 text-sm font-extrabold text-azul-oscuro">{a.nombre}</span>
                      )}
                      <span className="text-[11px] font-bold text-gray-500">{horasOcupadas(a.id) === 0 ? "libre" : textoDuracion(horasOcupadas(a.id))}</span>
                      {editable && aulas.length > 1 && (
                        <button type="button" onClick={() => setBorrarAula(a)} aria-label={`Quitar ${a.nombre}`} className="grid h-7 w-7 place-items-center rounded-lg text-xs hover:bg-rose-100">🗑</button>
                      )}
                    </li>
                  ))}
                </ul>
                {editable && (
                  <div className="mt-2 flex gap-2">
                    <input value={nuevaAula} onChange={(e) => setNuevaAula(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void agregarAula()} placeholder="Nueva aula…" className={`${entrada} min-w-0 flex-1`} />
                    <button type="button" onClick={() => void agregarAula()} disabled={!nuevaAula.trim()} className="rounded-xl bg-azul-brillante px-3 py-2 text-sm font-extrabold text-white shadow active:scale-95 disabled:opacity-40">➕</button>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {puedeEditarBase && (
                  <button type="button" onClick={duplicar} disabled={duplicando} className="rounded-xl bg-violet-50 px-4 py-2.5 text-sm font-extrabold text-violet-700 active:scale-95">
                    {duplicando ? "Duplicando…" : "📑 Duplicar este horario"}
                  </button>
                )}
                <button type="button" onClick={() => setModalDatos(false)} className="ml-auto rounded-xl bg-azul-brillante px-5 py-2.5 text-sm font-extrabold text-white shadow active:scale-95">Listo</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {modalPdf && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center overflow-y-auto bg-azul-oscuro/60 p-4 backdrop-blur-sm" role="presentation" onClick={() => setModalPdf(false)}>
          <div role="dialog" aria-modal="true" aria-label="Descargar PDF" onClick={(e) => e.stopPropagation()} className="popup-entrar my-auto w-full max-w-sm overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="hero-fondo relative px-5 py-4 text-white">
              <h2 className="text-lg font-extrabold">Descargar PDF</h2>
              <p className="text-sm text-white/75">Se abre listo para guardar como PDF, con los colores de cada curso.</p>
            </div>
            <div className="flex flex-col gap-2.5 p-5">
              {(
                [
                  ["aulas", "🏫 PDF por aula", "Una hoja por aula, con la semana completa."],
                  ["dias", "📅 PDF por día", "Una hoja por día, con todas las aulas."],
                  ["completo", "🗂 PDF completo", "Todos los días y aulas en una sola hoja."],
                ] as const
              ).map(([v, t, d]) => (
                <a key={v} href={`/imprimir-horario/${plan.id}?vista=${v}`} target="_blank" rel="noopener noreferrer" onClick={() => setModalPdf(false)} className="rounded-2xl bg-sky-50 px-4 py-3 ring-1 ring-sky-100 transition-all hover:-translate-y-0.5 hover:bg-sky-100 active:scale-[0.98]">
                  <p className="font-extrabold text-azul-oscuro">{t}</p>
                  <p className="text-xs font-semibold text-gray-500">{d}</p>
                </a>
              ))}
              <button type="button" onClick={() => setModalPdf(false)} className="rounded-xl py-2 text-sm font-bold text-gray-500 hover:bg-gray-100 active:scale-95">Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
