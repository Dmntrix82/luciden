"use client";

import { useActionState, useCallback, useEffect, useRef, useState, type FocusEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { iniciarSesion, type EstadoLogin } from "@/lib/actions/auth";
import { OsoPolar, type EstadoOso, type Mirada } from "@/components/auth/OsoPolar";

const inicial: EstadoLogin = {};
const CLAVE_USUARIO = "luciden-usuario";

const claseInput =
  "peer h-12 w-full rounded-xl border-2 border-transparent bg-sky-50 pl-11 pr-11 text-[15px] text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-azul-brillante focus:bg-white focus:shadow-[0_0_0_4px_rgba(2,80,206,0.12)]";

export function FormularioLogin() {
  const router = useRouter();
  const [estado, accion, enProgreso] = useActionState(iniciarSesion, inicial);
  const [foco, setFoco] = useState<"usuario" | "password" | null>(null);
  const [visible, setVisible] = useState(false);
  const [mirada, setMirada] = useState<Mirada>({ x: 0, y: 0, inclina: 0 });
  const medallon = useRef<HTMLDivElement>(null);
  const tarjeta = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement | null>(null);
  const usuarioRef = useRef<HTMLInputElement>(null);
  const claveRef = useRef<HTMLInputElement>(null);
  const [recordar, setRecordar] = useState(true);
  const lienzo = useRef<HTMLCanvasElement | null>(null);
  // Cuando el usuario vuelve a tocar un campo, el oso deja de estar triste.
  const [errorVisto, setErrorVisto] = useState<EstadoLogin | null>(null);

  const exito = !!estado.destino;
  const hayError = !!estado.error && errorVisto !== estado;

  let oso: EstadoOso = "idle";
  if (exito) oso = "success";
  else if (enProgreso) oso = "loading";
  else if (hayError) oso = "error";
  else if (foco === "password") oso = visible ? "peek" : "password";
  else if (foco === "usuario") oso = "email";

  // Se recuerda el usuario en este dispositivo: al volver solo falta la contraseña
  useEffect(() => {
    try {
      const guardado = window.localStorage.getItem(CLAVE_USUARIO);
      if (guardado && usuarioRef.current) {
        usuarioRef.current.value = guardado;
        claveRef.current?.focus();
      }
    } catch {
      /* sin almacenamiento */
    }
  }, []);

  // Tras el éxito, el oso sonríe un momento y luego se abre el panel.
  useEffect(() => {
    if (!estado.destino) return;
    try {
      const escrito = usuarioRef.current?.value.trim();
      if (recordar && escrito) window.localStorage.setItem(CLAVE_USUARIO, escrito);
      else window.localStorage.removeItem(CLAVE_USUARIO);
    } catch {
      /* sin almacenamiento */
    }
    const t = setTimeout(() => router.replace(estado.destino!), 1100);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado.destino, router]);

  const tocarCampo = () => setErrorVisto(estado);

  /**
   * Calcula hacia dónde debe mirar el oso: al punto del campo donde está el cursor de escritura
   * o, si no hay ninguno enfocado, al centro de la tarjeta. Usa posiciones reales en pantalla,
   * así funciona igual en escritorio (tarjeta a la derecha), tablet y celular (tarjeta abajo).
   */
  const apuntar = useCallback(() => {
    const m = medallon.current;
    const t = tarjeta.current;
    if (!m || !t) return;
    const rm = m.getBoundingClientRect();
    const ox = rm.left + rm.width / 2;
    const oy = rm.top + rm.height * 0.4; // altura de los ojos dentro del medallón

    let tx: number;
    let ty: number;
    const input = campo.current;
    if (input) {
      const ri = input.getBoundingClientRect();
      const cs = getComputedStyle(input);
      if (!lienzo.current) lienzo.current = document.createElement("canvas");
      const ctx = lienzo.current.getContext("2d");
      let ancho = 0;
      if (ctx) {
        ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const posicion = input.selectionStart ?? input.value.length;
        const texto = input.type === "password" ? "•".repeat(posicion) : input.value.slice(0, posicion);
        ancho = ctx.measureText(texto).width;
      }
      const izquierda = ri.left + (parseFloat(cs.paddingLeft) || 44);
      tx = Math.min(izquierda + ancho, ri.right - 48);
      ty = ri.top + ri.height / 2;
    } else {
      const rt = t.getBoundingClientRect();
      tx = rt.left + rt.width / 2;
      ty = rt.top + rt.height * 0.45;
    }

    const dx = tx - ox;
    const dy = ty - oy;
    const d = Math.hypot(dx, dy) || 1;
    const fuerza = Math.min(1, d / 110);
    setMirada({
      x: (dx / d) * fuerza * 8,
      y: (dy / d) * fuerza * 6,
      inclina: (dx / d) * fuerza * 6,
    });
  }, []);

  // Recalcula al cargar, al terminar la animación de entrada y al cambiar el tamaño de pantalla
  // (girar el celular, abrir el teclado, etc.).
  useEffect(() => {
    const raf = requestAnimationFrame(apuntar);
    const tarde = setTimeout(apuntar, 900);
    window.addEventListener("resize", apuntar);
    window.visualViewport?.addEventListener("resize", apuntar);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(tarde);
      window.removeEventListener("resize", apuntar);
      window.visualViewport?.removeEventListener("resize", apuntar);
    };
  }, [apuntar]);

  const alEnfocar = (e: FocusEvent<HTMLInputElement>, cual: "usuario" | "password") => {
    campo.current = e.currentTarget;
    setFoco(cual);
    tocarCampo();
    apuntar();
  };
  const alSoltar = (cual: "usuario" | "password") => {
    campo.current = null;
    setFoco((f) => (f === cual ? null : f));
    apuntar();
  };
  const alMoverCursor = () => apuntar();

  return (
    <div
      className="grid w-full max-w-md grid-cols-1 items-center justify-items-center gap-3 [--oso:clamp(96px,24dvh,190px)] lg:max-w-5xl lg:grid-cols-[1fr_26rem] lg:gap-16 lg:[--oso:clamp(200px,46dvh,380px)]"
    >
      {/* Mascota: va dentro de un medallón, así nunca se sale de su caja ni toca la tarjeta */}
      <div className="flex flex-col items-center gap-4 lg:gap-6">
        <div
          ref={medallon}
          className="relative shrink-0 overflow-hidden rounded-full bg-gradient-to-b from-sky-200 via-sky-100 to-white shadow-2xl shadow-azul-oscuro/50 ring-[6px] ring-white/90"
          style={{ width: "var(--oso)", height: "var(--oso)" }}
        >
          <OsoPolar estado={oso} mirada={mirada} className="h-full w-full" />
        </div>
        <div className="hidden text-center text-white lg:block [@media(max-height:620px)]:!hidden">
          <p className="text-3xl font-extrabold drop-shadow">¡Hola de nuevo!</p>
          <p className="mx-auto mt-2 max-w-xs text-base text-white/85">
            Estudiantes, cobros y asistencia en un solo lugar. Ingresa para empezar tu día.
          </p>
        </div>
      </div>

      <div ref={tarjeta} className="entrada relative w-full rounded-3xl bg-white/95 px-5 pb-5 pt-6 shadow-2xl shadow-azul-oscuro/40 ring-1 ring-white/60 backdrop-blur sm:px-8 sm:pt-8">
        <h1 className="text-center text-2xl font-extrabold text-azul-oscuro">Iniciar sesión</h1>
        <p className="mt-0.5 text-center text-sm text-gray-500 [@media(max-height:500px)]:hidden">Acceso del personal del instituto</p>

        <form action={accion} className="mt-3 flex flex-col gap-3">
          <div className="relative">
            <input
              ref={usuarioRef}
              name="identificador"
              type="text"
              required
              autoComplete="username"
              placeholder="Usuario o correo electrónico"
              className={claseInput}
              onFocus={(e) => alEnfocar(e, "usuario")}
              onBlur={() => alSoltar("usuario")}
              onChange={() => {
                tocarCampo();
                alMoverCursor();
              }}
              onKeyUp={alMoverCursor}
              onClick={alMoverCursor}
              onSelect={alMoverCursor}
            />
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400 transition-colors peer-focus:text-azul-brillante" fill="currentColor" aria-hidden>
              <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5Z" />
            </svg>
          </div>

          <div className="relative">
            <input
              ref={claveRef}
              name="password"
              type={visible ? "text" : "password"}
              required
              autoComplete="current-password"
              placeholder="Contraseña"
              className={claseInput}
              onFocus={(e) => alEnfocar(e, "password")}
              onBlur={() => alSoltar("password")}
              onChange={() => {
                tocarCampo();
                alMoverCursor();
              }}
              onKeyUp={alMoverCursor}
              onClick={alMoverCursor}
              onSelect={alMoverCursor}
            />
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400 transition-colors peer-focus:text-azul-brillante" fill="currentColor" aria-hidden>
              <path d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2Zm-7-2a2 2 0 0 1 4 0v2h-4V7Z" />
            </svg>
            <button
              type="button"
              // Evita que el campo pierda el foco: así el oso reacciona al ojito sin taparse y destaparse.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setVisible((v) => !v)}
              aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
              aria-pressed={visible}
              className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-gray-400 transition-all hover:bg-sky-100 hover:text-azul-brillante active:scale-90"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
                {visible && <path d="M3 3l18 18" />}
              </svg>
            </button>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-gray-600">
            <input type="checkbox" checked={recordar} onChange={(e) => setRecordar(e.target.checked)} className="h-4 w-4 accent-azul-brillante" />
            Recordar mi usuario en este celular o computadora
          </label>

          <div className="flex min-h-5 items-center justify-between gap-2 text-sm">
            <span className={`font-semibold text-red-600 transition-opacity ${hayError ? "opacity-100" : "opacity-0"}`} role="alert">
              {estado.error ?? ""}
            </span>
            <Link href="/recuperar-contrasena" className="shrink-0 text-gray-500 transition-colors hover:text-azul-brillante">
              ¿Olvidaste tu contraseña?
            </Link>
          </div>

          <button
            type="submit"
            disabled={enProgreso || exito}
            className="login-boton-brillo relative h-12 w-full overflow-hidden rounded-xl bg-gradient-to-r from-azul-medio via-azul-brillante to-azul-medio text-base font-extrabold text-white shadow-lg shadow-azul-brillante/40 transition-all hover:-translate-y-0.5 hover:shadow-xl active:scale-[0.98] disabled:cursor-wait disabled:opacity-90"
          >
            {exito ? (
              "¡Bienvenido!"
            ) : enProgreso ? (
              <span className="inline-flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                Ingresando…
              </span>
            ) : (
              "Ingresar"
            )}
          </button>
        </form>

        <p className="mt-3 text-center text-xs text-gray-400 [@media(max-height:560px)]:hidden">¿No tienes acceso? Pídelo en secretaría o dirección.</p>
      </div>
    </div>
  );
}
