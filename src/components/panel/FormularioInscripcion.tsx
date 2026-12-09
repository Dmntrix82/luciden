"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useFormularioEstable } from "@/components/ui/useFormularioEstable";
import type { EstadoFormulario } from "@/lib/actions/auth";
import { ETIQUETAS_CONTACTO } from "@/lib/whatsapp";
import type { Estudiante, EstudianteAutorizado } from "@/types/database";

type Accion = (prev: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;

export interface CursoOpcion {
  id: string;
  nombre: string;
  precio_mensual: number | null;
}

const input =
  "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 shadow-sm transition focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30";

function Etiqueta({ texto, requerido, ayuda, children }: { texto: string; requerido?: boolean; ayuda?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="flex items-center gap-2 text-sm font-bold text-gray-700">
        {texto}
        {requerido ? (
          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold uppercase text-rose-700">Obligatorio</span>
        ) : (
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase text-gray-400">Opcional</span>
        )}
      </span>
      {children}
      {ayuda && <span className="text-xs text-gray-500">{ayuda}</span>}
    </label>
  );
}

function Bloque({ numero, titulo, descripcion, children }: { numero: number; titulo: string; descripcion?: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-white bg-white/90 p-5 shadow-lg shadow-azul-medio/10 sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sky-400 to-azul-brillante text-base font-extrabold text-white shadow-md">
          {numero}
        </span>
        <div>
          <h2 className="text-lg font-extrabold text-azul-oscuro">{titulo}</h2>
          {descripcion && <p className="text-sm text-gray-500">{descripcion}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function edadDe(fecha: string, hoy: string): number | null {
  if (!fecha) return null;
  const [a, m, d] = fecha.split("-").map(Number);
  const [ha, hm, hd] = hoy.split("-").map(Number);
  if (!a) return null;
  let edad = ha - a;
  if (hm < m || (hm === m && hd < d)) edad--;
  return edad >= 0 ? edad : null;
}

type Contacto = { numero: string; etiqueta: string };
type Autorizado = { nombre: string; parentesco: string; ci: string; telefono: string };

export function FormularioInscripcion({
  accion,
  cursos,
  hoy,
  valores,
  contactosIniciales = [],
  autorizadosIniciales = [],
  cursosExtraIniciales = [],
  textoBoton,
  esEdicion = false,
  soloDatos = false,
  volver = "/secretaria/estudiantes",
}: {
  accion: Accion;
  cursos: CursoOpcion[];
  hoy: string;
  valores?: Estudiante;
  contactosIniciales?: Contacto[];
  autorizadosIniciales?: Pick<EstudianteAutorizado, "nombre" | "parentesco" | "cedula_identidad" | "telefono">[];
  cursosExtraIniciales?: string[];
  textoBoton: string;
  esEdicion?: boolean;
  /** Registrar a la persona sin elegir curso todavía. */
  soloDatos?: boolean;
  volver?: string;
}) {
  const { alEnviar, enProgreso, modal } = useFormularioEstable(accion);
  const [nacimiento, setNacimiento] = useState(valores?.fecha_nacimiento ?? "");
  const [cursoId, setCursoId] = useState(valores?.curso_id ?? "");
  const [inscripcion, setInscripcion] = useState(valores?.fecha_inscripcion ?? hoy);
  const [inicio, setInicio] = useState(valores?.fecha_inicio ?? (valores ? "" : hoy));
  const [extras, setExtras] = useState<string[]>(cursosExtraIniciales);
  const [contactos, setContactos] = useState<Contacto[]>(
    contactosIniciales.length > 0 ? contactosIniciales : [{ numero: "", etiqueta: "Madre" }]
  );
  const [autorizados, setAutorizados] = useState<Autorizado[]>(
    autorizadosIniciales.map((a) => ({
      nombre: a.nombre,
      parentesco: a.parentesco ?? "",
      ci: a.cedula_identidad ?? "",
      telefono: a.telefono ?? "",
    }))
  );

  const edad = useMemo(() => edadDe(nacimiento, hoy), [nacimiento, hoy]);
  const esMenor = edad !== null && edad < 18;
  const cursoElegido = cursos.find((c) => c.id === cursoId);
  const diaVence = (inicio || inscripcion).split("-")[2];

  return (
    <form onSubmit={alEnviar} noValidate className="flex flex-col gap-5">
      <p className="rounded-2xl bg-sky-50 px-4 py-3 text-sm text-azul-oscuro">
        Solo necesitas llenar lo <b className="text-rose-700">obligatorio</b>: un apellido{soloDatos ? " y los nombres" : ", los nombres y el curso"}. Lo
        demás es <b>opcional</b>: complétalo ahora o más tarde.{soloDatos && " Al guardar pasarás a elegir su curso."}
      </p>

      <Bloque numero={1} titulo="Datos del estudiante" descripcion="Así aparecerá en la lista: APELLIDOS, Nombres.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Etiqueta texto="Apellido paterno" requerido>
            <input name="apellido_paterno" defaultValue={valores?.apellido_paterno} className={input} autoComplete="off" />
          </Etiqueta>
          <Etiqueta texto="Apellido materno">
            <input name="apellido_materno" defaultValue={valores?.apellido_materno} className={input} autoComplete="off" />
          </Etiqueta>
          <Etiqueta texto="Nombres" requerido>
            <input name="nombres" defaultValue={valores?.nombres} className={input} autoComplete="off" />
          </Etiqueta>
          <Etiqueta texto="Cédula de identidad">
            <input name="cedula_identidad" defaultValue={valores?.cedula_identidad ?? ""} className={input} inputMode="numeric" autoComplete="off" />
          </Etiqueta>
          <Etiqueta texto="Fecha de nacimiento" ayuda={edad !== null ? `Edad: ${edad} años${esMenor ? " (menor de edad)" : ""}` : undefined}>
            <input name="fecha_nacimiento" type="date" value={nacimiento} onChange={(e) => setNacimiento(e.target.value)} max={hoy} className={input} />
          </Etiqueta>
          <Etiqueta texto="Sexo">
            <select name="sexo" defaultValue={valores?.sexo ?? ""} className={input}>
              <option value="">Sin indicar</option>
              <option value="Femenino">Femenino</option>
              <option value="Masculino">Masculino</option>
            </select>
          </Etiqueta>
          <Etiqueta texto="Dirección">
            <input name="direccion" defaultValue={valores?.direccion ?? ""} className={input} />
          </Etiqueta>
          <Etiqueta texto="Colegio o institución">
            <input name="colegio" defaultValue={valores?.colegio ?? ""} className={input} />
          </Etiqueta>
          <Etiqueta texto="Correo electrónico">
            <input name="correo" type="email" defaultValue={valores?.correo ?? ""} className={input} />
          </Etiqueta>
        </div>
      </Bloque>

      {!soloDatos && (
      <Bloque numero={2} titulo="Curso y mensualidad" descripcion="El día de inicio define qué día de cada mes vence su mensualidad.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Etiqueta texto="Curso principal" requerido={!esEdicion || !!valores?.curso_id}>
            <select name="curso_id" value={cursoId} onChange={(e) => setCursoId(e.target.value)} className={input}>
              <option value="">Elige un curso…</option>
              {cursos.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                  {c.precio_mensual ? ` — Bs. ${Number(c.precio_mensual).toFixed(0)}/mes` : ""}
                </option>
              ))}
            </select>
          </Etiqueta>
          <Etiqueta
            texto="Mensualidad total (Bs.)"
            ayuda={
              cursoElegido?.precio_mensual
                ? `Si lo dejas vacío se usa Bs. ${Number(cursoElegido.precio_mensual).toFixed(2)} (precio del curso).`
                : "Si lo dejas vacío se usa el precio del curso."
            }
          >
            <input name="mensualidad" type="number" min="0" step="0.01" defaultValue={valores?.mensualidad ?? ""} className={input} />
          </Etiqueta>
          <Etiqueta texto="Código de estudiante" ayuda={esEdicion ? undefined : "Se genera solo (LUC-00001…)."}>
            <input name="codigo_estudiante" defaultValue={valores?.codigo_estudiante ?? ""} className={input} placeholder={esEdicion ? "" : "Automático"} />
          </Etiqueta>
          <Etiqueta texto="Fecha de inscripción" requerido>
            <input name="fecha_inscripcion" type="date" value={inscripcion} onChange={(e) => setInscripcion(e.target.value)} className={input} />
          </Etiqueta>
          <Etiqueta texto="Fecha de inicio" ayuda={diaVence ? `Su mensualidad vencerá el día ${Number(diaVence)} de cada mes.` : undefined}>
            <input name="fecha_inicio" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} className={input} />
          </Etiqueta>
          <Etiqueta texto="Fecha final del curso">
            <input name="fecha_final" type="date" defaultValue={valores?.fecha_final ?? ""} className={input} />
          </Etiqueta>
        </div>

        {cursos.length > 1 && (
          <div className="mt-5">
            <p className="mb-2 flex items-center gap-2 text-sm font-bold text-gray-700">
              ¿Se inscribe también en otros cursos?
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase text-gray-400">Opcional</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {cursos
                .filter((c) => c.id !== cursoId)
                .map((c) => {
                  const activo = extras.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className={`cursor-pointer select-none rounded-full px-3.5 py-1.5 text-sm font-bold ring-1 transition-all active:scale-95 ${
                        activo ? "bg-azul-brillante text-white ring-azul-brillante shadow-md" : "bg-white text-gray-600 ring-gray-200 hover:ring-azul-brillante"
                      }`}
                    >
                      <input
                        type="checkbox"
                        name="cursos_extra"
                        value={c.id}
                        checked={activo}
                        onChange={() => setExtras((a) => (a.includes(c.id) ? a.filter((x) => x !== c.id) : [...a, c.id]))}
                        className="sr-only"
                      />
                      {activo ? "✓ " : "+ "}
                      {c.nombre}
                    </label>
                  );
                })}
            </div>
            <p className="mt-2 text-xs text-gray-500">Si paga una mensualidad distinta por varios cursos, escribe el total arriba.</p>
          </div>
        )}
      </Bloque>
      )}

      <Bloque numero={soloDatos ? 2 : 3} titulo="Contactos de la familia" descripcion="Indica de quién es cada número: así el aviso de pago por WhatsApp llega a la persona correcta.">
        <div className="flex flex-col gap-2">
          {contactos.map((c, i) => (
            <div key={i} className="flex flex-wrap gap-2">
              <select
                name="etiquetas"
                value={c.etiqueta}
                onChange={(e) => setContactos((l) => l.map((x, j) => (j === i ? { ...x, etiqueta: e.target.value } : x)))}
                className={`${input} !w-40`}
              >
                {ETIQUETAS_CONTACTO.map((et) => (
                  <option key={et}>{et}</option>
                ))}
              </select>
              <input
                name="telefonos"
                type="tel"
                value={c.numero}
                onChange={(e) => setContactos((l) => l.map((x, j) => (j === i ? { ...x, numero: e.target.value } : x)))}
                placeholder="Ej. 7000 0000"
                className={`${input} !w-52`}
              />
              {contactos.length > 1 && (
                <button type="button" onClick={() => setContactos((l) => l.filter((_, j) => j !== i))} className="rounded-xl px-3 text-sm font-bold text-rose-600 hover:bg-rose-50">
                  Quitar
                </button>
              )}
            </div>
          ))}
          <div>
            <button type="button" onClick={() => setContactos((l) => [...l, { numero: "", etiqueta: "Padre" }])} className="rounded-xl bg-sky-50 px-4 py-2 text-sm font-bold text-azul-brillante transition-all hover:bg-sky-100 active:scale-95">
              + Agregar otro número
            </button>
          </div>
        </div>
      </Bloque>

      <Bloque
        numero={soloDatos ? 3 : 4}
        titulo={esMenor ? "Personas autorizadas a recoger al menor" : "Personas autorizadas a recoger"}
        descripcion={esMenor ? "Es menor de edad: registra quién puede retirarlo del instituto." : "Opcional si es mayor de edad. Útil para niños y adolescentes."}
      >
        <div className="flex flex-col gap-3">
          {autorizados.map((a, i) => (
            <div key={i} className="grid grid-cols-1 gap-2 rounded-2xl bg-slate-50 p-3 sm:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
              <input name="aut_nombre" value={a.nombre} onChange={(e) => setAutorizados((l) => l.map((x, j) => (j === i ? { ...x, nombre: e.target.value } : x)))} placeholder="Nombre completo" className={input} />
              <input name="aut_parentesco" value={a.parentesco} onChange={(e) => setAutorizados((l) => l.map((x, j) => (j === i ? { ...x, parentesco: e.target.value } : x)))} placeholder="Parentesco (tío, vecina…)" className={input} />
              <input name="aut_ci" value={a.ci} onChange={(e) => setAutorizados((l) => l.map((x, j) => (j === i ? { ...x, ci: e.target.value } : x)))} placeholder="Carnet" className={input} />
              <input name="aut_telefono" value={a.telefono} onChange={(e) => setAutorizados((l) => l.map((x, j) => (j === i ? { ...x, telefono: e.target.value } : x)))} placeholder="Celular" className={input} />
              <button type="button" onClick={() => setAutorizados((l) => l.filter((_, j) => j !== i))} className="rounded-xl px-3 text-sm font-bold text-rose-600 hover:bg-rose-100">
                Quitar
              </button>
            </div>
          ))}
          <div>
            <button type="button" onClick={() => setAutorizados((l) => [...l, { nombre: "", parentesco: "", ci: "", telefono: "" }])} className="rounded-xl bg-sky-50 px-4 py-2 text-sm font-bold text-azul-brillante transition-all hover:bg-sky-100 active:scale-95">
              + Agregar persona autorizada
            </button>
          </div>
        </div>
      </Bloque>

      <Bloque numero={soloDatos ? 4 : 5} titulo="Observaciones">
        <Etiqueta texto="Notas, alergias, acuerdos de pago, etc.">
          <textarea name="observaciones" rows={3} defaultValue={valores?.observaciones ?? ""} className={input} />
        </Etiqueta>
        {esEdicion && (
          <div className="mt-4 flex flex-wrap items-center gap-6">
            <Etiqueta texto="Estado del estudiante">
              <select name="estado_pago" defaultValue={valores?.estado_pago ?? "activo"} className={`${input} !w-56`}>
                <option value="activo">Activo</option>
                <option value="pago_pendiente">Pago pendiente</option>
                <option value="desactivado">Desactivado</option>
              </select>
            </Etiqueta>
            <label className="flex items-center gap-2 text-sm font-bold text-gray-700">
              <input type="checkbox" name="abandono" defaultChecked={valores?.abandono} className="h-4 w-4" />
              Abandonó el curso
            </label>
          </div>
        )}
      </Bloque>

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-2xl bg-white/95 p-3 shadow-2xl shadow-azul-oscuro/20 ring-1 ring-black/5 backdrop-blur">
        <button
          type="submit"
          disabled={enProgreso}
          className="rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-8 py-3 text-base font-extrabold text-white shadow-lg shadow-emerald-500/30 transition-all hover:-translate-y-0.5 active:scale-95 disabled:bg-none disabled:bg-gray-300 disabled:shadow-none"
        >
          {enProgreso ? "Guardando…" : textoBoton}
        </button>
        <Link href={volver} className="rounded-xl px-4 py-3 text-sm font-bold text-gray-500 hover:bg-gray-100">
          Cancelar
        </Link>
      </div>
      {modal}
    </form>
  );
}
