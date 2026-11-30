"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { iniciarSesion, type EstadoLogin } from "@/lib/actions/auth";
import { OsoPolar, type EstadoOso } from "@/components/auth/OsoPolar";

const inicial: EstadoLogin = {};

const claseInput =
  "peer h-12 w-full rounded-xl border-2 border-transparent bg-sky-50 pl-11 pr-11 text-[15px] text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-azul-brillante focus:bg-white focus:shadow-[0_0_0_4px_rgba(2,80,206,0.12)]";

export function FormularioLogin() {
  const router = useRouter();
  const [estado, accion, enProgreso] = useActionState(iniciarSesion, inicial);
  const [foco, setFoco] = useState<"usuario" | "password" | null>(null);
  const [visible, setVisible] = useState(false);
  const [largo, setLargo] = useState(0);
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

  // Tras el éxito, el oso sonríe un momento y luego se abre el panel.
  useEffect(() => {
    if (!estado.destino) return;
    const t = setTimeout(() => router.replace(estado.destino!), 1100);
    return () => clearTimeout(t);
  }, [estado.destino, router]);

  const tocarCampo = () => setErrorVisto(estado);

  return (
    <div
      className="grid w-full max-w-md grid-cols-1 items-center justify-items-center gap-3 [--oso:clamp(96px,24dvh,190px)] lg:max-w-5xl lg:grid-cols-[1fr_26rem] lg:gap-16 lg:[--oso:clamp(200px,46dvh,380px)]"
    >
      {/* Mascota: va dentro de un medallón, así nunca se sale de su caja ni toca la tarjeta */}
      <div className="flex flex-col items-center gap-4 lg:gap-6">
        <div
          className="relative shrink-0 overflow-hidden rounded-full bg-gradient-to-b from-sky-200 via-sky-100 to-white shadow-2xl shadow-azul-oscuro/50 ring-[6px] ring-white/90"
          style={{ width: "var(--oso)", height: "var(--oso)" }}
        >
          <OsoPolar estado={oso} mirar={Math.min(largo / 26, 1)} className="h-full w-full" />
        </div>
        <div className="hidden text-center text-white lg:block [@media(max-height:620px)]:!hidden">
          <p className="text-3xl font-extrabold drop-shadow">¡Hola de nuevo!</p>
          <p className="mx-auto mt-2 max-w-xs text-base text-white/85">
            Estudiantes, cobros y asistencia en un solo lugar. Ingresa para empezar tu día.
          </p>
        </div>
      </div>

      <div className="entrada relative w-full rounded-3xl bg-white/95 px-5 pb-5 pt-6 shadow-2xl shadow-azul-oscuro/40 ring-1 ring-white/60 backdrop-blur sm:px-8 sm:pt-8">
        <h1 className="text-center text-2xl font-extrabold text-azul-oscuro">Iniciar sesión</h1>
        <p className="mt-0.5 text-center text-sm text-gray-500 [@media(max-height:500px)]:hidden">Acceso del personal del instituto</p>

        <form action={accion} className="mt-3 flex flex-col gap-3">
          <div className="relative">
            <input
              name="identificador"
              type="text"
              required
              autoComplete="username"
              placeholder="Usuario o correo electrónico"
              className={claseInput}
              onFocus={() => {
                setFoco("usuario");
                tocarCampo();
              }}
              onBlur={() => setFoco((f) => (f === "usuario" ? null : f))}
              onChange={(e) => {
                setLargo(e.target.value.length);
                tocarCampo();
              }}
            />
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400 transition-colors peer-focus:text-azul-brillante" fill="currentColor" aria-hidden>
              <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5Z" />
            </svg>
          </div>

          <div className="relative">
            <input
              name="password"
              type={visible ? "text" : "password"}
              required
              autoComplete="current-password"
              placeholder="Contraseña"
              className={claseInput}
              onFocus={() => {
                setFoco("password");
                tocarCampo();
              }}
              onBlur={() => setFoco((f) => (f === "password" ? null : f))}
              onChange={tocarCampo}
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
