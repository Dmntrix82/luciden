"use client";

import { actualizarPerfilPropio } from "@/lib/actions/perfil";
import { Campo } from "@/components/ui/Campo";
import { useFormularioEstable } from "@/components/ui/useFormularioEstable";

export function FormularioDatosPerfil({ nombreCompleto, nombreUsuario }: { nombreCompleto: string | null; nombreUsuario: string | null }) {
  const { alEnviar, enProgreso, modal } = useFormularioEstable(actualizarPerfilPropio);

  return (
    <section className="flex h-full flex-col rounded-3xl bg-white p-6 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-sky-400 to-azul-brillante text-xl text-white shadow-md">👤</span>
        <div>
          <h2 className="text-lg font-extrabold text-azul-oscuro">Datos básicos</h2>
          <p className="text-xs text-gray-500">Tu nombre y el usuario con el que ingresas.</p>
        </div>
      </div>
      <form onSubmit={alEnviar} noValidate className="mt-5 flex flex-1 flex-col gap-4">
        <Campo etiqueta="Nombre completo" nombre="nombre_completo" defaultValue={nombreCompleto ?? ""} requerido />
        <Campo etiqueta="Nombre de usuario" nombre="nombre_usuario" defaultValue={nombreUsuario ?? ""} requerido />
        <button
          type="submit"
          disabled={enProgreso}
          className="mt-auto rounded-xl bg-gradient-to-b from-azul-brillante to-azul-medio px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-azul-brillante/30 transition-all hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-60"
        >
          {enProgreso ? "Guardando…" : "Guardar cambios"}
        </button>
      </form>
      {modal}
    </section>
  );
}
