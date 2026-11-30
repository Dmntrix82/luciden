"use client";

import { Campo, CampoContrasena, CampoTextarea } from "@/components/ui/Campo";
import { Boton } from "@/components/ui/Boton";
import { useFormularioEstable } from "@/components/ui/useFormularioEstable";
import type { EstadoFormulario } from "@/lib/actions/auth";
import type { Docente } from "@/types/database";

type AccionFormulario = (prevState: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;

export function FormularioDocente({
  accion,
  valoresIniciales,
  ocultarNombre,
  ocultarCuenta,
  textoBoton,
  volver,
}: {
  accion: AccionFormulario;
  valoresIniciales?: Docente;
  ocultarNombre?: boolean;
  ocultarCuenta?: boolean;
  textoBoton: string;
  /** Ruta a la que regresar tras crear (el servidor valida que sea permitida). */
  volver?: string;
}) {
  const { alEnviar, enProgreso, modal } = useFormularioEstable(accion);
  const esNuevo = !valoresIniciales && !ocultarCuenta;

  return (
    <form onSubmit={alEnviar} noValidate className="flex flex-col gap-6">
      {volver && <input type="hidden" name="volver" value={volver} />}

      {esNuevo ? (
        <fieldset className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4">
          <legend className="px-2 text-sm font-bold text-azul-oscuro">Cuenta de acceso a la plataforma</legend>
          <p className="mb-3 text-sm text-gray-600">
            El <b>usuario</b> (por ejemplo <code className="rounded bg-white px-1">maria.docente</code>) y la{" "}
            <b>contraseña</b> se crean solos. Al guardar te los mostraremos para que los copies.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombres" nombre="nombres" requerido placeholder="Ej. María Elena" autoComplete="off" />
            <Campo etiqueta="Apellidos" nombre="apellidos" placeholder="Ej. Fernández Quispe" autoComplete="off" />
            <Campo etiqueta="Correo electrónico" nombre="email" type="email" requerido autoComplete="off" />
            <CampoContrasena
              etiqueta="Contraseña (opcional: si la dejas vacía se crea una)"
              nombre="password"
              autoComplete="new-password"
            />
          </div>
        </fieldset>
      ) : (
        !ocultarNombre && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre completo" nombre="nombres" requerido defaultValue={valoresIniciales?.nombres} />
          </div>
        )
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Campo
          etiqueta="Carnet de identidad"
          nombre="carnet_identidad"
          defaultValue={valoresIniciales?.carnet_identidad ?? undefined}
        />
        <Campo etiqueta="Celular" nombre="celular" defaultValue={valoresIniciales?.celular ?? undefined} />
        <Campo etiqueta="Dirección" nombre="direccion" defaultValue={valoresIniciales?.direccion ?? undefined} />
        <Campo
          etiqueta="Fecha de inicio"
          nombre="fecha_inicio"
          type="date"
          defaultValue={valoresIniciales?.fecha_inicio ?? undefined}
        />
        <Campo
          etiqueta="Fecha final"
          nombre="fecha_final"
          type="date"
          defaultValue={valoresIniciales?.fecha_final ?? undefined}
        />
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-gray-700">Documentos presentados</p>
        <div className="flex flex-wrap gap-4 text-sm text-gray-700">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="documento_cv" defaultChecked={valoresIniciales?.documento_cv} className="h-4 w-4" />
            CV
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="documento_carnet" defaultChecked={valoresIniciales?.documento_carnet} className="h-4 w-4" />
            Carnet
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="documento_contrato" defaultChecked={valoresIniciales?.documento_contrato} className="h-4 w-4" />
            Contrato
          </label>
        </div>
      </div>

      <CampoTextarea
        etiqueta="Observaciones (documentos faltantes, etc.)"
        nombre="observaciones"
        defaultValue={valoresIniciales?.observaciones ?? undefined}
      />

      <div>
        <Boton type="submit" disabled={enProgreso}>
          {enProgreso ? "Guardando..." : textoBoton}
        </Boton>
      </div>
      {modal}
    </form>
  );
}
