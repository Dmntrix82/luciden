"use client";

import { cambiarCorreoPropio } from "@/lib/actions/perfil";
import { Campo } from "@/components/ui/Campo";
import { useFormularioEstable } from "@/components/ui/useFormularioEstable";

export function FormularioCambiarCorreo({ correoActual }: { correoActual: string }) {
  const { alEnviar, enProgreso, modal } = useFormularioEstable(cambiarCorreoPropio);

  return (
    <section className="flex h-full flex-col rounded-3xl bg-white p-6 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-violet-400 to-indigo-600 text-xl text-white shadow-md">✉️</span>
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold text-azul-oscuro">Correo electrónico</h2>
          <p className="truncate text-xs text-gray-500">Actual: {correoActual}</p>
        </div>
      </div>
      <form onSubmit={alEnviar} noValidate className="mt-5 flex flex-1 flex-col gap-4">
        <Campo etiqueta="Nuevo correo electrónico" nombre="email" type="email" requerido autoComplete="off" />
        <p className="rounded-xl bg-sky-50 px-3 py-2 text-xs text-azul-oscuro">
          Te enviaremos un enlace a tu nuevo correo: el cambio se completa cuando lo confirmes.
        </p>
        <button
          type="submit"
          disabled={enProgreso}
          className="mt-auto rounded-xl bg-gradient-to-b from-violet-500 to-indigo-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-indigo-500/30 transition-all hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-60"
        >
          {enProgreso ? "Enviando…" : "Cambiar correo"}
        </button>
      </form>
      {modal}
    </section>
  );
}
