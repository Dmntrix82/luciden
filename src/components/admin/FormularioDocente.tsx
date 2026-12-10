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

      <TarjetaSeccion icono="🪪" titulo="Datos personales" detalle="Identificación y contacto del docente.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo etiqueta="Carnet de identidad" nombre="carnet_identidad" defaultValue={valoresIniciales?.carnet_identidad ?? undefined} />
          <Campo etiqueta="Celular" nombre="celular" defaultValue={valoresIniciales?.celular ?? undefined} />
          <Campo etiqueta="Dirección" nombre="direccion" defaultValue={valoresIniciales?.direccion ?? undefined} />
        </div>
      </TarjetaSeccion>

      <TarjetaSeccion icono="📅" titulo="Contrato" detalle="Periodo en que trabaja en el instituto.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo etiqueta="Fecha de inicio" nombre="fecha_inicio" type="date" defaultValue={valoresIniciales?.fecha_inicio ?? undefined} />
          <Campo etiqueta="Fecha final" nombre="fecha_final" type="date" defaultValue={valoresIniciales?.fecha_final ?? undefined} />
        </div>
      </TarjetaSeccion>

      <TarjetaSeccion icono="📂" titulo="Documentos presentados" detalle="Toca cada documento para marcarlo como entregado.">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FichaDocumento nombre="documento_cv" icono="📄" titulo="CV" marcado={valoresIniciales?.documento_cv} />
          <FichaDocumento nombre="documento_carnet" icono="🪪" titulo="Carnet" marcado={valoresIniciales?.documento_carnet} />
          <FichaDocumento nombre="documento_contrato" icono="✍️" titulo="Contrato" marcado={valoresIniciales?.documento_contrato} />
        </div>
        <div className="mt-4">
          <CampoTextarea
            etiqueta="Observaciones (documentos faltantes, etc.)"
            nombre="observaciones"
            defaultValue={valoresIniciales?.observaciones ?? undefined}
          />
        </div>
      </TarjetaSeccion>

      <div>
        <Boton type="submit" disabled={enProgreso}>
          {enProgreso ? "Guardando..." : textoBoton}
        </Boton>
      </div>
      {modal}
    </form>
  );
}

function TarjetaSeccion({ icono, titulo, detalle, children }: { icono: string; titulo: string; detalle: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-100 bg-gradient-to-b from-white to-sky-50/40 p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-azul-brillante to-azul-medio text-lg shadow">{icono}</span>
        <div>
          <h3 className="font-extrabold text-azul-oscuro">{titulo}</h3>
          <p className="text-xs text-gray-500">{detalle}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

/** Casilla grande tipo tarjeta: se ilumina en verde al marcarla. */
function FichaDocumento({ nombre, icono, titulo, marcado }: { nombre: string; icono: string; titulo: string; marcado?: boolean }) {
  return (
    <label className="group relative cursor-pointer">
      <input type="checkbox" name={nombre} defaultChecked={marcado} className="peer sr-only" />
      <div className="flex items-center gap-3 rounded-2xl border-2 border-gray-200 bg-white px-4 py-3 transition-all hover:border-azul-brillante/50 peer-checked:border-emerald-500 peer-checked:bg-emerald-50 peer-focus-visible:ring-2 peer-focus-visible:ring-azul-brillante peer-active:scale-[0.98] peer-checked:[&_.marca]:scale-100 peer-checked:[&_.marca]:bg-emerald-500 peer-checked:[&_.marca]:text-white">
        <span className="text-2xl">{icono}</span>
        <span className="flex-1 font-bold text-azul-oscuro">{titulo}</span>
        <span className="marca grid h-7 w-7 place-items-center rounded-full bg-gray-100 text-sm font-extrabold text-transparent transition-all">✓</span>
      </div>
    </label>
  );
}
