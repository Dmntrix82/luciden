"use client";

import { cambiarContrasenaPropia } from "@/lib/actions/perfil";
import { CampoContrasena } from "@/components/ui/Campo";
import { useFormularioEstable } from "@/components/ui/useFormularioEstable";

export function FormularioCambiarContrasena() {
  const { alEnviar, enProgreso, modal } = useFormularioEstable(cambiarContrasenaPropia);

  return (
    <section className="flex h-full flex-col rounded-3xl bg-white p-6 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-xl text-white shadow-md">🔑</span>
        <div>
          <h2 className="text-lg font-extrabold text-azul-oscuro">Contraseña</h2>
          <p className="text-xs text-gray-500">Cámbiala si la compartiste o la olvidaste.</p>
        </div>
      </div>
      <form onSubmit={alEnviar} noValidate className="mt-5 flex flex-1 flex-col gap-4">
        <CampoContrasena etiqueta="Nueva contraseña" nombre="password" requerido autoComplete="new-password" />
        <ul className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <li>• Mínimo 8 caracteres.</li>
          <li>• Mezcla letras, números y símbolos.</li>
          <li>• No la compartas con nadie.</li>
        </ul>
        <button
          type="submit"
          disabled={enProgreso}
          className="mt-auto rounded-xl bg-gradient-to-b from-amber-400 to-orange-500 px-5 py-3 text-sm font-extrabold text-azul-oscuro shadow-lg shadow-orange-500/30 transition-all hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-60"
        >
          {enProgreso ? "Guardando…" : "Cambiar contraseña"}
        </button>
      </form>
      {modal}
    </section>
  );
}
