"use client";

import { Campo, CampoContrasena } from "@/components/ui/Campo";
import { Boton } from "@/components/ui/Boton";
import { useFormularioEstable } from "@/components/ui/useFormularioEstable";
import { crearDirector } from "@/lib/actions/usuarios";

export function FormularioDirector() {
  const { alEnviar, enProgreso, modal } = useFormularioEstable(crearDirector);

  return (
    <form onSubmit={alEnviar} noValidate className="flex flex-col gap-6">
      <fieldset className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4">
        <legend className="px-2 text-sm font-bold text-azul-oscuro">Cuenta del director o directora</legend>
        <p className="mb-3 text-sm text-gray-600">
          El <b>usuario</b> (por ejemplo <code className="rounded bg-white px-1">monica.director</code>) y la{" "}
          <b>contraseña</b> se crean solos. Al guardar te los mostraremos para que los copies.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombres" nombre="nombres" requerido placeholder="Ej. Mónica Patricia" autoComplete="off" />
          <Campo etiqueta="Apellidos" nombre="apellidos" placeholder="Ej. Salazar Aguirre" autoComplete="off" />
          <Campo etiqueta="Correo electrónico" nombre="email" type="email" requerido autoComplete="off" />
          <CampoContrasena
            etiqueta="Contraseña (opcional: si la dejas vacía se crea una)"
            nombre="password"
            autoComplete="new-password"
          />
        </div>
      </fieldset>
      <div>
        <Boton type="submit" disabled={enProgreso}>
          {enProgreso ? "Creando..." : "Crear director/a"}
        </Boton>
      </div>
      {modal}
    </form>
  );
}
