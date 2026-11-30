"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { crearMiembroEquipo, guardarMiembroEquipo, quitarMiembroEquipo, subirFotoMiembro } from "@/lib/actions/equipo-editable";
import { useModoEdicion } from "@/components/publico/EdicionSitio";
import type { MiembroEquipo } from "@/lib/equipo-publico";

const clase =
  "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-[15px] text-gray-900 shadow-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30";

function EditorMiembro({ m, alCerrar }: { m: MiembroEquipo; alCerrar: () => void }) {
  const router = useRouter();
  const [datos, setDatos] = useState({
    nombre: m.nombre,
    cargo: m.cargo ?? "",
    especialidad: m.especialidad ?? "",
    experiencia: m.experiencia_anios === null ? "" : String(m.experiencia_anios),
    biografia: m.biografia ?? "",
  });
  const [foto, setFoto] = useState<File | null>(null);
  const [vista, setVista] = useState<string | null>(null);
  const [error, setError] = useState<{ texto: string; campo?: string } | null>(null);
  const [confirmarQuitar, setConfirmarQuitar] = useState(false);
  const [trabajando, iniciar] = useTransition();
  const entrada = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && alCerrar();
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [alCerrar]);

  const cambiar = (campo: keyof typeof datos, valor: string) => {
    setDatos((d) => ({ ...d, [campo]: valor }));
    setError(null);
  };

  function guardar() {
    iniciar(async () => {
      if (foto) {
        const fd = new FormData();
        fd.set("foto", foto);
        const rf = await subirFotoMiembro(m.id, fd);
        if (rf.error) {
          setError({ texto: rf.error });
          return;
        }
      }
      const r = await guardarMiembroEquipo(m.id, datos);
      if (r.error) {
        setError({ texto: r.error, campo: r.campo });
        return;
      }
      alCerrar();
      router.refresh();
    });
  }

  function quitar() {
    iniciar(async () => {
      const r = await quitarMiembroEquipo(m.id);
      if (r.error) {
        setError({ texto: r.error });
        return;
      }
      alCerrar();
      router.refresh();
    });
  }

  const campoFila = (campo: keyof typeof datos, etiqueta: string, opciones?: { multilinea?: boolean; numero?: boolean }) => (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-bold text-gray-700">{etiqueta}</span>
      {opciones?.multilinea ? (
        <textarea rows={5} value={datos[campo]} onChange={(e) => cambiar(campo, e.target.value)} aria-invalid={error?.campo === campo || undefined} className={clase} />
      ) : (
        <input
          value={datos[campo]}
          onChange={(e) => cambiar(campo, e.target.value)}
          inputMode={opciones?.numero ? "numeric" : undefined}
          aria-invalid={error?.campo === campo || undefined}
          className={clase}
        />
      )}
    </label>
  );

  return createPortal(
    <div className="fixed inset-0 z-[300] flex items-center justify-center overflow-y-auto bg-azul-oscuro/60 p-4 backdrop-blur-sm" role="presentation">
      <div role="dialog" aria-modal="true" aria-label={`Editar a ${m.nombre}`} className="popup-entrar my-auto w-full max-w-xl overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="hero-fondo relative px-5 py-4 text-white">
          <div className="hero-puntos pointer-events-none absolute inset-0 opacity-60" />
          <p className="relative text-xs font-bold uppercase tracking-widest text-white/70">Editar la página pública</p>
          <h2 className="relative text-lg font-extrabold">{m.tipo === "directora" ? "Directora" : m.tipo === "secretaria" ? "Secretaria" : "Docente"}: {m.nombre}</h2>
        </div>

        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-center gap-4">
            <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full bg-sky-100 text-2xl font-extrabold text-azul-brillante ring-4 ring-sky-50">
              {vista || m.foto_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- vista previa local
                <img src={vista ?? m.foto_url!} alt="" className="h-full w-full object-cover" />
              ) : (
                datos.nombre.trim().charAt(0).toUpperCase()
              )}
            </div>
            <div>
              <button type="button" onClick={() => entrada.current?.click()} className="rounded-xl bg-sky-100 px-4 py-2 text-sm font-bold text-azul-brillante transition-all hover:bg-sky-200 active:scale-95">
                📷 {m.foto_url || foto ? "Cambiar foto" : "Subir foto"}
              </button>
              <p className="mt-1 text-xs text-gray-500">PNG, JPG o WEBP · máximo 3 MB. Mejor una foto cuadrada.</p>
              <input
                ref={entrada}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setFoto(f);
                  setVista((v) => {
                    if (v) URL.revokeObjectURL(v);
                    return f ? URL.createObjectURL(f) : null;
                  });
                }}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {campoFila("nombre", "Nombre completo")}
            {campoFila("cargo", "Cargo (ej. Docente de Inglés)")}
            {campoFila("especialidad", "Especialidad")}
            {campoFila("experiencia", "Años de experiencia", { numero: true })}
          </div>
          {campoFila("biografia", "Descripción (quién es, su trayectoria)", { multilinea: true })}

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700 ring-1 ring-rose-200" role="alert">
              {error.texto}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={alCerrar} className="rounded-xl px-5 py-3 text-sm font-bold text-gray-500 transition-all hover:bg-gray-100 active:scale-95">
              Cancelar
            </button>
            <button
              type="button"
              onClick={guardar}
              disabled={trabajando}
              className="min-w-40 flex-1 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 py-3 text-base font-extrabold text-white shadow-lg shadow-emerald-500/30 transition-all hover:-translate-y-0.5 active:scale-[0.98] disabled:bg-none disabled:bg-gray-300 disabled:shadow-none"
            >
              {trabajando ? "Guardando…" : "💾 Guardar y publicar"}
            </button>
          </div>

          <div className="border-t border-gray-100 pt-3">
            {confirmarQuitar ? (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
                <span className="flex-1 font-semibold">¿Quitar a esta persona de la página pública? No se borra del sistema.</span>
                <button type="button" onClick={() => setConfirmarQuitar(false)} className="rounded-lg px-3 py-1.5 font-bold">
                  No
                </button>
                <button type="button" onClick={quitar} disabled={trabajando} className="rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white">
                  Sí, quitar
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmarQuitar(true)} className="text-sm font-bold text-rose-600 hover:underline">
                🗑 Quitar de la página pública
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

/** Lápiz sobre la tarjeta de una persona del equipo (solo en modo edición). */
export function LapizMiembro({ m, className = "right-3 top-3" }: { m: MiembroEquipo; className?: string }) {
  const { activo } = useModoEdicion();
  const [abierto, setAbierto] = useState(false);
  if (!activo) return null;
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setAbierto(true);
        }}
        aria-label={`Editar a ${m.nombre}`}
        title={`Editar a ${m.nombre}`}
        className={`absolute z-30 grid h-9 w-9 place-items-center rounded-full bg-amber-400 text-base text-azul-oscuro shadow-lg ring-2 ring-white transition-transform hover:scale-110 active:scale-95 ${className}`}
      >
        ✏️
      </button>
      {abierto && <EditorMiembro m={m} alCerrar={() => setAbierto(false)} />}
    </>
  );
}

/** Botón para sumar un docente nuevo al equipo (solo en modo edición). */
export function BotonAgregarMiembro() {
  const { activo } = useModoEdicion();
  const router = useRouter();
  const [trabajando, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (!activo) return null;
  return (
    <div className="mt-4 flex flex-col items-center gap-1">
      <button
        type="button"
        disabled={trabajando}
        onClick={() =>
          iniciar(async () => {
            const r = await crearMiembroEquipo();
            if (r.error) setError(r.error);
            else {
              setError(null);
              router.refresh();
            }
          })
        }
        className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-extrabold text-azul-oscuro shadow-lg transition-all hover:-translate-y-0.5 active:scale-95 disabled:opacity-60"
      >
        {trabajando ? "Agregando…" : "➕ Agregar docente al equipo"}
      </button>
      <p className="text-xs text-gray-500">Se agrega al final del carrusel: pasa a la tarjeta y toca su lápiz ✏️ para completar sus datos.</p>
      {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
    </div>
  );
}
