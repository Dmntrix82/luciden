"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CredencialesNuevas } from "@/lib/actions/auth";

async function copiar(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

const COLORES_CONFETI = ["#fbbf24", "#34d399", "#38bdf8", "#f472b6", "#a78bfa", "#fb7185"];

/** Confeti con valores fijos por posición (sin aleatoriedad en el render). */
const CONFETI = Array.from({ length: 22 }, (_, i) => ({
  izquierda: `${4 + ((i * 37) % 92)}%`,
  dx: `${((i * 53) % 90) - 45}px`,
  giro: `${360 + ((i * 97) % 540)}deg`,
  retraso: `${(i % 7) * 0.09}s`,
  color: COLORES_CONFETI[i % COLORES_CONFETI.length],
}));

function FilaCopiable({ etiqueta, valor, icono, mono = true }: { etiqueta: string; valor: string; icono: string; mono?: boolean }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white px-3 py-2.5 shadow-sm ring-1 ring-emerald-100">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-lg" aria-hidden>
        {icono}
      </span>
      <div className="min-w-0 flex-1 text-left">
        <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400">{etiqueta}</p>
        <p className={`select-all truncate text-[15px] font-extrabold text-azul-oscuro ${mono ? "font-mono" : ""}`}>{valor}</p>
      </div>
      <button
        type="button"
        onClick={async () => {
          if (await copiar(valor)) {
            setCopiado(true);
            setTimeout(() => setCopiado(false), 1600);
          }
        }}
        className={`shrink-0 rounded-xl px-3 py-2 text-xs font-extrabold transition-all active:scale-90 ${
          copiado ? "bg-emerald-500 text-white" : "bg-sky-100 text-azul-brillante hover:bg-sky-200"
        }`}
      >
        {copiado ? "✓ Copiado" : "Copiar"}
      </button>
    </div>
  );
}

/**
 * Ventana emergente centrada para avisar el resultado de un formulario.
 * Éxito: encabezado verde con confeti y, si hay, los datos de acceso para copiar.
 * Error: encabezado rojo; el campo con problema se ilumina detrás.
 */
export function ModalResultado({
  abierto,
  tipo,
  titulo,
  mensaje,
  credenciales,
  textoBoton,
  onCerrar,
}: {
  abierto: boolean;
  tipo: "exito" | "error";
  titulo?: string;
  mensaje: string;
  credenciales?: CredencialesNuevas;
  textoBoton?: string;
  onCerrar: () => void;
}) {
  const boton = useRef<HTMLButtonElement>(null);
  const [copiadoTodo, setCopiadoTodo] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    boton.current?.focus();
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [abierto, onCerrar]);

  if (!abierto || typeof document === "undefined") return null;
  const exito = tipo === "exito";

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-azul-oscuro/60 p-4 backdrop-blur-sm" role="presentation">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={exito ? "Operación exitosa" : "Hay un problema"}
        className="popup-entrar relative my-auto w-full max-w-md overflow-hidden rounded-[1.75rem] bg-white shadow-2xl shadow-black/40"
      >
        {/* Encabezado de color */}
        <div className="relative h-36">
          <div className={`absolute inset-0 overflow-hidden ${exito ? "bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600" : "bg-gradient-to-br from-rose-400 via-red-500 to-rose-700"}`}>
            <div className="hero-puntos pointer-events-none absolute inset-0 opacity-40" />
            <span className="absolute -left-8 -top-8 h-32 w-32 rounded-full bg-white/15" />
            <span className="absolute -bottom-10 -right-6 h-36 w-36 rounded-full bg-white/10" />
            {exito &&
              CONFETI.map((c, i) => (
                <span
                  key={i}
                  className="popup-confeti"
                  style={{ left: c.izquierda, background: c.color, ["--dx" as string]: c.dx, ["--giro" as string]: c.giro, ["--retraso" as string]: c.retraso }}
                />
              ))}
          </div>
          <div className="absolute inset-x-0 bottom-0 flex translate-y-1/2 justify-center">
            <div className="relative">
              <span className={`popup-anillo absolute inset-0 rounded-full ${exito ? "bg-emerald-300" : "bg-rose-300"}`} />
              <div
                className={`${exito ? "popup-icono" : "popup-sacudir"} relative grid h-20 w-20 place-items-center rounded-full bg-white shadow-xl ring-4 ${
                  exito ? "text-emerald-500 ring-emerald-200" : "text-rose-500 ring-rose-200"
                }`}
              >
                <svg viewBox="0 0 24 24" className="h-11 w-11" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  {exito ? <path className="popup-trazo" d="M5 13l4 4L19 7" /> : <path d="M12 7v6M12 17h.01" />}
                </svg>
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 pb-6 pt-14 text-center">
          <h2 className="text-2xl font-extrabold text-azul-oscuro">{titulo ?? (exito ? "¡Todo listo!" : "Revisa este dato")}</h2>
          <p className="mt-1.5 text-[15px] leading-relaxed text-gray-600">{mensaje}</p>

          {exito && credenciales && (
            <div className="mt-5 rounded-3xl bg-gradient-to-b from-emerald-50 to-teal-50 p-4 text-left ring-1 ring-emerald-100">
              <p className="text-sm font-extrabold text-emerald-800">
                🔐 Copia y guarda estos datos
              </p>
              <p className="mb-3 text-xs text-emerald-700">
                {credenciales.nombre} ({credenciales.rol}) los necesitará para iniciar sesión.
              </p>
              <div className="flex flex-col gap-2">
                <FilaCopiable etiqueta="Usuario" valor={credenciales.usuario} icono="👤" />
                <FilaCopiable etiqueta="Contraseña" valor={credenciales.password} icono="🔑" />
                <FilaCopiable etiqueta="Correo" valor={credenciales.correo} icono="✉️" mono={false} />
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (await copiar(`Usuario: ${credenciales.usuario}\nContraseña: ${credenciales.password}\nCorreo: ${credenciales.correo}`)) {
                    setCopiadoTodo(true);
                    setTimeout(() => setCopiadoTodo(false), 1800);
                  }
                }}
                className={`mt-3 w-full rounded-xl py-2.5 text-sm font-extrabold transition-all active:scale-95 ${
                  copiadoTodo ? "bg-emerald-500 text-white" : "bg-white text-azul-brillante ring-1 ring-sky-200 hover:bg-sky-50"
                }`}
              >
                {copiadoTodo ? "✓ ¡Todo copiado!" : "📋 Copiar todo"}
              </button>
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 ring-1 ring-amber-100">
                ⚠️ Por seguridad la contraseña no se vuelve a mostrar. Si se pierde, se restablece desde Gestión de usuarios.
              </p>
            </div>
          )}

          <button
            ref={boton}
            type="button"
            onClick={onCerrar}
            className={`popup-brillo mt-6 w-full rounded-2xl py-3.5 outline-none focus-visible:ring-4 focus-visible:ring-sky-300/70 text-base font-extrabold text-white shadow-lg transition-all hover:-translate-y-0.5 active:scale-[0.98] ${
              exito
                ? "bg-gradient-to-r from-emerald-500 via-emerald-400 to-emerald-500 shadow-emerald-500/40"
                : "bg-gradient-to-r from-azul-medio via-azul-brillante to-azul-medio shadow-azul-brillante/40"
            }`}
          >
            {textoBoton ?? (exito ? "Entendido" : "Corregir")}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
