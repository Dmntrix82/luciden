"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition, type ElementType, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { cambiarVisibilidadSitio, guardarCamposSitio } from "@/lib/actions/sitio-editable";
import type { TipoCampo } from "@/lib/contenido-config";

/* ============================================================================
 * Modo edición del sitio público
 * Solo lo ve el personal (secretaría, dirección, administración) con sesión iniciada que entró
 * desde su panel con «Ver página pública». Los visitantes normales nunca ven nada de esto:
 * ni siquiera se hace la consulta de sesión.
 * ========================================================================== */

const CLAVE_VOLVER = "luciden-volver-panel";
const CLAVE_EDICION = "luciden-modo-edicion";

interface Contexto {
  puede: boolean;
  activo: boolean;
  cambiar: (v: boolean) => void;
  /** Panel desde el que se entró: «secretaria», «direccion» o «admin». */
  desde: string | null;
}
const Ctx = createContext<Contexto>({ puede: false, activo: false, cambiar: () => {}, desde: null });
export const useModoEdicion = () => useContext(Ctx);

export function ModoEdicionProvider({ children }: { children: ReactNode }) {
  const [puede, setPuede] = useState(false);
  const [activo, setActivo] = useState(false);
  const [desde, setDesde] = useState<string | null>(null);

  useEffect(() => {
    // Solo se pregunta si el visitante llegó desde un panel (parámetro o pestaña recordada)
    let viene = false;
    try {
      viene = !!new URLSearchParams(window.location.search).get("volver") || !!window.sessionStorage.getItem(CLAVE_VOLVER);
    } catch {
      /* sin almacenamiento */
    }
    if (!viene) return;

    let cancelado = false;
    fetch("/api/sesion-personal", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { puede?: boolean }) => {
        if (cancelado || !d.puede) return;
        setPuede(true);
        try {
          setDesde(new URLSearchParams(window.location.search).get("volver") ?? window.sessionStorage.getItem(CLAVE_VOLVER));
          setActivo(window.sessionStorage.getItem(CLAVE_EDICION) === "1");
        } catch {
          /* sin almacenamiento */
        }
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, []);

  const cambiar = useCallback((v: boolean) => {
    setActivo(v);
    try {
      window.sessionStorage.setItem(CLAVE_EDICION, v ? "1" : "0");
    } catch {
      /* sin almacenamiento */
    }
  }, []);

  return <Ctx.Provider value={{ puede, activo: puede && activo, cambiar, desde }}>{children}</Ctx.Provider>;
}

/** Interruptor «Editar textos» que aparece en la barra superior (solo para el personal). */
export function InterruptorEdicion() {
  const { puede, activo, cambiar } = useModoEdicion();
  if (!puede) return null;
  return (
    <button
      type="button"
      onClick={() => cambiar(!activo)}
      aria-pressed={activo}
      className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-extrabold shadow transition-all active:scale-95 ${
        activo ? "bg-emerald-400 text-azul-oscuro" : "bg-white/15 text-white ring-1 ring-white/40 hover:bg-white/25"
      }`}
    >
      <span aria-hidden>✏️</span>
      {activo ? "Edición activada" : "Editar textos"}
      <span className={`relative h-5 w-9 rounded-full transition-colors ${activo ? "bg-azul-oscuro/70" : "bg-white/30"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${activo ? "left-[1.1rem]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

/* ============================================================================
 * Ventana para editar uno o varios campos
 * ========================================================================== */

export interface CampoEditor {
  clave: string;
  etiqueta: string;
  valor: string;
  tipo?: TipoCampo;
  multilinea?: boolean;
  /** Texto que se muestra cuando el campo queda vacío (para avisar qué pasa al restaurar). */
  original?: string;
}

function EditorCampos({
  titulo,
  seccion,
  campos,
  alCerrar,
}: {
  titulo: string;
  seccion: string;
  campos: CampoEditor[];
  alCerrar: () => void;
}) {
  const router = useRouter();
  const [valores, setValores] = useState<Record<string, string>>(() => Object.fromEntries(campos.map((c) => [c.clave, c.valor])));
  const [error, setError] = useState<{ texto: string; campo?: string } | null>(null);
  const [guardando, iniciar] = useTransition();

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && alCerrar();
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [alCerrar]);

  function guardar() {
    iniciar(async () => {
      const r = await guardarCamposSitio(
        seccion,
        campos.map((c) => ({ clave: c.clave, valor: valores[c.clave] ?? "" }))
      );
      if (r.error) {
        setError({ texto: r.error, campo: r.campo });
        return;
      }
      alCerrar();
      router.refresh(); // la página se vuelve a pedir y muestra el texto nuevo
    });
  }

  const clase =
    "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-[15px] text-gray-900 shadow-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30";

  return createPortal(
    <div className="fixed inset-0 z-[300] flex items-center justify-center overflow-y-auto bg-azul-oscuro/60 p-4 backdrop-blur-sm" role="presentation">
      <div role="dialog" aria-modal="true" aria-label={titulo} className="popup-entrar my-auto w-full max-w-xl overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="hero-fondo relative px-5 py-4 text-white">
          <div className="hero-puntos pointer-events-none absolute inset-0 opacity-60" />
          <p className="relative text-xs font-bold uppercase tracking-widest text-white/70">Editar la página pública</p>
          <h2 className="relative text-lg font-extrabold">{titulo}</h2>
        </div>

        <div className="flex flex-col gap-4 p-5">
          {campos.map((c) => (
            <label key={c.clave} className="flex flex-col gap-1.5">
              <span className="text-sm font-bold text-gray-700">{c.etiqueta}</span>
              {c.multilinea ? (
                <textarea
                  rows={5}
                  value={valores[c.clave] ?? ""}
                  onChange={(e) => {
                    setValores((v) => ({ ...v, [c.clave]: e.target.value }));
                    setError(null);
                  }}
                  aria-invalid={error?.campo === c.clave || undefined}
                  className={clase}
                  autoFocus={c === campos[0]}
                />
              ) : (
                <input
                  value={valores[c.clave] ?? ""}
                  onChange={(e) => {
                    setValores((v) => ({ ...v, [c.clave]: e.target.value }));
                    setError(null);
                  }}
                  inputMode={c.tipo === "numero" || c.tipo === "telefono" ? "numeric" : undefined}
                  aria-invalid={error?.campo === c.clave || undefined}
                  className={clase}
                  autoFocus={c === campos[0]}
                />
              )}
              {c.original !== undefined && (valores[c.clave] ?? "") !== "" && (
                <button
                  type="button"
                  onClick={() => setValores((v) => ({ ...v, [c.clave]: "" }))}
                  className="w-fit text-xs font-bold text-azul-brillante hover:underline"
                >
                  ↺ Volver al texto original
                </button>
              )}
              {(valores[c.clave] ?? "") === "" && c.original !== undefined && c.original !== "" && (
                <span className="text-xs text-gray-500">Vacío: se mostrará el texto original («{c.original.slice(0, 80)}{c.original.length > 80 ? "…" : ""}»).</span>
              )}
            </label>
          ))}

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700 ring-1 ring-rose-200" role="alert">
              {error.texto}
            </p>
          )}

          <div className="flex gap-3">
            <button type="button" onClick={alCerrar} className="rounded-xl px-5 py-3 text-sm font-bold text-gray-500 transition-all hover:bg-gray-100 active:scale-95">
              Cancelar
            </button>
            <button
              type="button"
              onClick={guardar}
              disabled={guardando}
              className="flex-1 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 py-3 text-base font-extrabold text-white shadow-lg shadow-emerald-500/30 transition-all hover:-translate-y-0.5 active:scale-[0.98] disabled:bg-none disabled:bg-gray-300 disabled:shadow-none"
            >
              {guardando ? "Guardando…" : "💾 Guardar y publicar"}
            </button>
          </div>
          <p className="text-center text-xs text-gray-400">Al guardar, el cambio se ve de inmediato en la página para todos los visitantes.</p>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ============================================================================
 * Texto que se escribe en su mismo sitio
 * ========================================================================== */

/**
 * Muestra un texto del sitio. En modo edición, al tocar el recuadro se puede escribir ahí mismo;
 * apenas cambia algo aparecen «Guardar» y «Cancelar». Para los visitantes es solo el texto.
 */
export function TextoEditable({
  seccion,
  clave,
  valor,
  etiqueta,
  original,
  tipo,
  multilinea = false,
  as: Etiqueta = "span",
  className = "",
  children,
}: {
  seccion: string;
  clave: string;
  valor: string;
  etiqueta: string;
  /** Presentación especial (por ejemplo un contador animado o etiquetas) en lugar del texto plano. */
  children?: ReactNode;
  /** Texto por defecto: si se deja vacío, vuelve este. */
  original?: string;
  tipo?: TipoCampo;
  multilinea?: boolean;
  as?: ElementType;
  className?: string;
}) {
  const router = useRouter();
  const { activo } = useModoEdicion();
  const [borrador, setBorrador] = useState<string | null>(null); // null = no se está escribiendo
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciar] = useTransition();
  const caja = useRef<HTMLTextAreaElement>(null);

  // Mientras la página no se vuelve a pedir, se muestra lo recién guardado
  const [previo, setPrevio] = useState(valor);
  const [vista, setVista] = useState(valor);
  const [guardado, setGuardado] = useState(false);
  if (valor !== previo) {
    setPrevio(valor);
    setVista(valor);
    setGuardado(false);
  }

  const escribiendo = activo && borrador !== null;
  const cambiado = escribiendo && borrador !== vista;

  // El cuadro de escritura crece con el texto
  useEffect(() => {
    const t = caja.current;
    if (!t) return;
    t.style.height = "auto";
    t.style.height = `${t.scrollHeight}px`;
  }, [borrador]);

  function cancelar() {
    setBorrador(null);
    setError(null);
  }

  function guardar() {
    if (borrador === null || guardando) return;
    const texto = borrador;
    iniciar(async () => {
      try {
        const r = await guardarCamposSitio(seccion, [{ clave, valor: texto === original ? "" : texto }]);
        if (r.error) return setError(r.error);
        setVista(texto.trim() === "" ? (original ?? "") : texto);
        setGuardado(true);
        cancelar();
        router.refresh();
      } catch {
        setError("No se pudo guardar. Revisa tu internet e inténtalo otra vez.");
      }
    });
  }

  const marco = activo ? "relative rounded-lg outline-dashed outline-2 outline-offset-4 outline-amber-400" : "";

  return (
    <Etiqueta
      className={`${className} ${multilinea ? "whitespace-pre-line" : ""} ${marco} ${activo && !escribiendo ? "cursor-text" : ""}`}
      title={activo && !escribiendo ? `Toca para escribir: ${etiqueta}` : undefined}
      onClick={
        activo
          ? (e: React.MouseEvent) => {
              // Dentro de un enlace, tocar para escribir no debe cambiar de página
              e.preventDefault();
              e.stopPropagation();
              if (borrador === null) setBorrador(vista);
            }
          : undefined
      }
    >
      {escribiendo ? (
        <span className="block text-left">
          <textarea
            ref={caja}
            autoFocus
            rows={1}
            value={borrador}
            aria-label={etiqueta}
            inputMode={tipo === "numero" || tipo === "telefono" ? "numeric" : undefined}
            onChange={(e) => {
              setBorrador(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") cancelar();
              if (e.key === "Enter" && !multilinea) {
                e.preventDefault();
                if (cambiado) guardar();
              }
            }}
            onBlur={() => !cambiado && !guardando && cancelar()}
            className="block w-full min-w-[8rem] resize-none overflow-hidden rounded-lg bg-white px-2 py-1 font-[inherit] text-[length:inherit] leading-[inherit] text-gray-900 shadow-inner outline-none ring-2 ring-azul-brillante"
          />
          {cambiado && (
            <span className="mt-2 flex flex-wrap items-center gap-2 whitespace-normal text-sm font-extrabold normal-case tracking-normal">
              <button type="button" onClick={guardar} disabled={guardando} className="rounded-xl bg-emerald-600 px-4 py-2 text-white shadow-lg active:scale-95 disabled:bg-gray-400">
                {guardando ? "Guardando…" : "💾 Guardar"}
              </button>
              <button type="button" onClick={cancelar} disabled={guardando} className="rounded-xl bg-white px-4 py-2 text-gray-700 shadow ring-1 ring-gray-300 active:scale-95">
                Cancelar
              </button>
              {borrador.trim() === "" && original ? <span className="rounded-lg bg-white px-2 py-1 text-xs text-gray-600">Si lo dejas vacío vuelve el texto original.</span> : null}
            </span>
          )}
          {error && (
            <span className="mt-2 block rounded-lg bg-rose-50 px-3 py-2 text-sm font-bold normal-case text-rose-700" role="alert">
              {error}
            </span>
          )}
        </span>
      ) : (
        (guardado ? vista : (children ?? vista))
      )}
      {activo && !escribiendo && (
        <button
          type="button"
          aria-label={`Editar: ${etiqueta}`}
          className="absolute -right-3 -top-4 z-20 grid h-8 w-8 place-items-center rounded-full bg-amber-400 text-sm text-azul-oscuro shadow-lg ring-2 ring-white active:scale-95"
        >
          ✏️
        </button>
      )}
    </Etiqueta>
  );
}

/* ============================================================================
 * Bloque con lápiz e interruptor «mostrar»
 * ========================================================================== */

/**
 * Envuelve un dato de contacto (WhatsApp, Instagram, dirección…).
 * · Visitantes: solo se ve si el interruptor está encendido y tiene dato.
 * · Modo edición: siempre se ve, con un lápiz para cambiar el dato y un interruptor para mostrarlo u ocultarlo.
 */
export function BloqueEditable({
  seccion,
  clave,
  titulo,
  campos,
  visible,
  tieneDato,
  children,
}: {
  seccion: string;
  /** Clave del interruptor (por ejemplo «instagram»). */
  clave: string;
  titulo: string;
  campos: CampoEditor[];
  visible: boolean;
  tieneDato: boolean;
  children: ReactNode;
}) {
  const { activo } = useModoEdicion();
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [encendido, setEncendido] = useState(visible);
  const [previo, setPrevio] = useState(visible);
  const [cambiando, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (visible !== previo) {
    setPrevio(visible);
    setEncendido(visible);
  }

  const mostrar = encendido && tieneDato;
  if (!mostrar && !activo) return null;

  function alternar() {
    const nuevo = !encendido;
    setEncendido(nuevo);
    setError(null);
    iniciar(async () => {
      const r = await cambiarVisibilidadSitio(seccion, clave, nuevo);
      if (r.error) {
        setEncendido(!nuevo);
        setError(r.error);
        return;
      }
      router.refresh();
    });
  }

  if (!activo) return <>{children}</>;

  return (
    <div className="relative rounded-2xl outline-dashed outline-2 outline-offset-4 outline-amber-400">
      <div className={mostrar ? "" : "pointer-events-none opacity-40 grayscale"}>{tieneDato ? children : <SinDato titulo={titulo} />}</div>

      <div className="absolute -top-4 right-2 z-20 flex items-center gap-1.5 rounded-full bg-white px-1.5 py-1 shadow-lg ring-1 ring-black/10">
        <button
          type="button"
          onClick={() => setAbierto(true)}
          aria-label={`Editar: ${titulo}`}
          title={`Editar: ${titulo}`}
          className="grid h-7 w-7 place-items-center rounded-full bg-amber-400 text-xs transition-transform hover:scale-110 active:scale-95"
        >
          ✏️
        </button>
        <button
          type="button"
          role="switch"
          aria-checked={encendido}
          onClick={alternar}
          disabled={cambiando}
          title={encendido ? "Visible en la página: toca para ocultarlo" : "Oculto: toca para mostrarlo"}
          className="flex items-center gap-1.5 pr-1.5 text-[11px] font-extrabold text-azul-oscuro"
        >
          <span className={`relative h-5 w-9 rounded-full transition-colors ${encendido ? "bg-emerald-500" : "bg-gray-300"}`}>
            <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${encendido ? "left-[1.1rem]" : "left-0.5"}`} />
          </span>
          {encendido ? "Visible" : "Oculto"}
        </button>
      </div>
      {!tieneDato && <p className="mt-1 text-center text-[11px] font-bold text-amber-700">Sin dato: toca el lápiz para agregarlo</p>}
      {error && <p className="mt-1 text-center text-[11px] font-bold text-rose-600">{error}</p>}

      {abierto && <EditorCampos titulo={titulo} seccion={seccion} campos={campos} alCerrar={() => setAbierto(false)} />}
    </div>
  );
}

function SinDato({ titulo }: { titulo: string }) {
  return (
    <div className="flex h-20 items-center justify-center rounded-2xl border-2 border-dashed border-gray-300 bg-gray-50 px-4 text-sm font-bold text-gray-400">
      {titulo}: sin dato
    </div>
  );
}
