"use server";

import { revalidatePath } from "next/cache";
import { refrescarPublico } from "@/lib/refrescar-publico";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { hoyBolivia } from "@/lib/bolivia";
import { mensajeCursoLleno } from "@/lib/cupos";
import type { EstadoFormulario } from "@/lib/actions/auth";
import type { EstadoPago, EstadoSolicitud, Sexo } from "@/types/database";

type Cliente = Awaited<ReturnType<typeof crearClienteServidor>>;

const texto = (v: FormDataEntryValue | null) => String(v ?? "").trim();
const opcional = (v: FormDataEntryValue | null) => texto(v) || null;

function leerEstudiante(f: FormData) {
  return {
    apellido_paterno: texto(f.get("apellido_paterno")),
    apellido_materno: texto(f.get("apellido_materno")),
    nombres: texto(f.get("nombres")),
    sexo: opcional(f.get("sexo")) as Sexo | null,
    fecha_nacimiento: opcional(f.get("fecha_nacimiento")),
    cedula_identidad: opcional(f.get("cedula_identidad")),
    fecha_inscripcion: texto(f.get("fecha_inscripcion")) || hoyBolivia(),
    fecha_inicio: opcional(f.get("fecha_inicio")),
    fecha_final: opcional(f.get("fecha_final")),
    curso_id: opcional(f.get("curso_id")),
    estado_pago: (texto(f.get("estado_pago")) || "activo") as EstadoPago,
    abandono: f.get("abandono") === "on",
    observaciones: opcional(f.get("observaciones")),
    direccion: opcional(f.get("direccion")),
    correo: opcional(f.get("correo")),
    colegio: opcional(f.get("colegio")),
  };
}

function leerContactos(f: FormData) {
  const etiquetas = f.getAll("etiquetas").map((v) => String(v).trim());
  return f
    .getAll("telefonos")
    .map((v, i) => ({ numero: String(v).trim(), etiqueta: etiquetas[i] || null }))
    .filter((t) => t.numero);
}

function leerAutorizados(f: FormData) {
  const nombres = f.getAll("aut_nombre");
  const parentescos = f.getAll("aut_parentesco");
  const cis = f.getAll("aut_ci");
  const tels = f.getAll("aut_telefono");
  return nombres
    .map((n, i) => ({
      nombre: String(n).trim(),
      parentesco: String(parentescos[i] ?? "").trim() || null,
      cedula_identidad: String(cis[i] ?? "").trim() || null,
      telefono: String(tels[i] ?? "").trim() || null,
    }))
    .filter((a) => a.nombre);
}

function validar(d: ReturnType<typeof leerEstudiante>, mensualidadTexto: string): EstadoFormulario | null {
  if (!d.apellido_paterno && !d.apellido_materno) {
    return { error: "Escribe al menos un apellido.", campo: "apellido_paterno" };
  }
  if (!d.nombres) return { error: "Escribe los nombres del estudiante.", campo: "nombres" };
  if (!d.curso_id) return { error: "Elige el curso en el que se inscribe.", campo: "curso_id" };
  if (d.sexo && !["Masculino", "Femenino"].includes(d.sexo)) return { error: "El sexo no es válido.", campo: "sexo" };
  if (mensualidadTexto !== "") {
    const m = Number(mensualidadTexto);
    if (!Number.isFinite(m) || m < 0) return { error: "La mensualidad debe ser un número igual o mayor a 0.", campo: "mensualidad" };
  }
  if (d.fecha_inicio && d.fecha_final && d.fecha_final < d.fecha_inicio) {
    return { error: "La fecha final no puede ser anterior a la de inicio.", campo: "fecha_final" };
  }
  if (d.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.correo)) return { error: "El correo no parece válido.", campo: "correo" };
  return null;
}

function mensajeBD(error: { code?: string; message: string }): EstadoFormulario {
  if (error.code === "23505") {
    if (error.message.includes("cedula")) {
      return { error: "Ya existe un estudiante con esa cédula de identidad.", campo: "cedula_identidad" };
    }
    if (error.message.includes("codigo")) return { error: "Ese código de estudiante ya existe.", campo: "codigo_estudiante" };
    return { error: "Ya existe un estudiante con esos datos." };
  }
  if (error.code === "42501") return { error: "No tienes permiso para guardar. Revisa que tu contrato esté vigente." };
  return { error: "No se pudo guardar. Intenta nuevamente." };
}

async function resolverMensualidad(supabase: Cliente, cursoId: string, texto_: string): Promise<number> {
  if (texto_ !== "") return Number(texto_);
  const { data } = await supabase.from("cursos").select("precio_mensual").eq("id", cursoId).single();
  return Number(data?.precio_mensual ?? 0);
}

async function siguienteCodigo(supabase: Cliente): Promise<string> {
  const { data } = await supabase
    .from("estudiantes")
    .select("codigo_estudiante")
    .like("codigo_estudiante", "LUC-%")
    .order("codigo_estudiante", { ascending: false })
    .limit(1);
  const ultimo = data?.[0]?.codigo_estudiante ?? "LUC-00000";
  const n = parseInt(ultimo.replace(/\D/g, ""), 10) || 0;
  return `LUC-${String(n + 1).padStart(5, "0")}`;
}

async function sincronizarRelaciones(supabase: Cliente, id: string, f: FormData, cursoPrincipal: string | null) {
  await supabase.from("estudiante_telefonos").delete().eq("estudiante_id", id);
  const contactos = leerContactos(f);
  if (contactos.length > 0) {
    await supabase
      .from("estudiante_telefonos")
      .insert(contactos.map((t) => ({ estudiante_id: id, numero: t.numero, etiqueta: t.etiqueta })));
  }

  await supabase.from("estudiante_autorizados").delete().eq("estudiante_id", id);
  const autorizados = leerAutorizados(f);
  if (autorizados.length > 0) {
    await supabase.from("estudiante_autorizados").insert(autorizados.map((a) => ({ estudiante_id: id, ...a })));
  }

  await supabase.from("estudiante_cursos").delete().eq("estudiante_id", id);
  const extras = Array.from(new Set(f.getAll("cursos_extra").map(String))).filter((c) => c && c !== cursoPrincipal);
  if (extras.length > 0) {
    await supabase.from("estudiante_cursos").insert(extras.map((curso_id) => ({ estudiante_id: id, curso_id })));
  }
}

function refrescar(id?: string) {
  revalidatePath("/secretaria", "layout");
  revalidatePath("/admin-contenido", "layout");
  if (id) revalidatePath(`/secretaria/estudiantes/${id}`);
  refrescarPublico();
}

export async function inscribirEstudiante(_prev: EstadoFormulario, f: FormData): Promise<EstadoFormulario> {
  const datos = leerEstudiante(f);
  const mensualidadTexto = texto(f.get("mensualidad"));
  const problema = validar(datos, mensualidadTexto);
  if (problema) return problema;

  const supabase = await crearClienteServidor();

  // No se inscribe en un curso lleno (así no pasa de 11/10)
  const idsCursos = [datos.curso_id!, ...f.getAll("cursos_extra").map(String).filter((c) => c && c !== datos.curso_id)];
  for (const cid of idsCursos) {
    const lleno = await mensajeCursoLleno(supabase, cid);
    if (lleno) return { error: lleno, campo: cid === datos.curso_id ? "curso_id" : undefined };
  }

  const mensualidad = await resolverMensualidad(supabase, datos.curso_id!, mensualidadTexto);

  let nuevoId: string | null = null;
  let ultimoError: { code?: string; message: string } | null = null;
  for (let intento = 0; intento < 4 && !nuevoId; intento++) {
    const codigo = texto(f.get("codigo_estudiante")) || (await siguienteCodigo(supabase));
    const { data, error: errorInsert } = await supabase
      .from("estudiantes")
      .insert({ ...datos, apellido_materno: datos.apellido_materno, codigo_estudiante: codigo, mensualidad })
      .select("id")
      .single();
    if (data) nuevoId = data.id;
    else {
      ultimoError = errorInsert;
      // Código repetido: si lo escribió ella, avisamos; si es automático, probamos el siguiente.
      if (errorInsert?.code === "23505" && errorInsert.message.includes("codigo")) {
        if (texto(f.get("codigo_estudiante"))) return { error: "Ese código de estudiante ya existe.", campo: "codigo_estudiante" };
        continue;
      }
      break;
    }
  }
  if (!nuevoId) return mensajeBD(ultimoError ?? { message: "" });

  await sincronizarRelaciones(supabase, nuevoId, f, datos.curso_id);

  refrescar();
  const usuario = await obtenerUsuarioActual();
  const esAdmin = usuario?.perfil?.rol === "admin_db";
  return {
    exito: `${datos.nombres} ${datos.apellido_paterno} quedó inscrito/a correctamente.`.replace(/\s+/g, " "),
    destino: esAdmin ? "/admin-db/estudiantes" : `/secretaria/estudiantes/${nuevoId}?nuevo=1`,
  };
}

export async function actualizarEstudianteSecretaria(
  id: string,
  _prev: EstadoFormulario,
  f: FormData
): Promise<EstadoFormulario> {
  const datos = leerEstudiante(f);
  const mensualidadTexto = texto(f.get("mensualidad"));
  const problema = validar(datos, mensualidadTexto);
  if (problema) return problema;

  const supabase = await crearClienteServidor();

  const [{ data: actual }, { data: extrasActuales }] = await Promise.all([
    supabase.from("estudiantes").select("curso_id").eq("id", id).single(),
    supabase.from("estudiante_cursos").select("curso_id").eq("estudiante_id", id),
  ]);
  const yaEstaba = new Set([actual?.curso_id, ...(extrasActuales ?? []).map((x) => x.curso_id)]);
  const idsNuevos = [datos.curso_id!, ...f.getAll("cursos_extra").map(String).filter((c) => c && c !== datos.curso_id)].filter((c) => !yaEstaba.has(c));
  for (const cid of idsNuevos) {
    const lleno = await mensajeCursoLleno(supabase, cid, id);
    if (lleno) return { error: lleno, campo: cid === datos.curso_id ? "curso_id" : undefined };
  }

  const mensualidad = await resolverMensualidad(supabase, datos.curso_id!, mensualidadTexto);
  const codigo = texto(f.get("codigo_estudiante"));

  const { error: errorUpdate } = await supabase
    .from("estudiantes")
    .update({ ...datos, mensualidad, ...(codigo ? { codigo_estudiante: codigo } : {}) })
    .eq("id", id);
  if (errorUpdate) return mensajeBD(errorUpdate);

  await sincronizarRelaciones(supabase, id, f, datos.curso_id);
  refrescar(id);
  return { exito: "Cambios guardados." };
}

export async function registrarPagoSecretaria(
  estudianteId: string,
  _prev: EstadoFormulario,
  f: FormData
): Promise<EstadoFormulario> {
  const monto = Number(f.get("monto"));
  const fechaPago = texto(f.get("fecha_pago")) || hoyBolivia();
  if (!Number.isFinite(monto) || monto <= 0) return { error: "Escribe un monto mayor a 0.", campo: "monto" };

  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("pagos").insert({
    estudiante_id: estudianteId,
    monto,
    fecha_pago: fechaPago,
    mes_correspondiente: opcional(f.get("mes_correspondiente")),
    observaciones: opcional(f.get("observaciones")),
  });
  if (error) return mensajeBD(error);

  refrescar(estudianteId);
  return { exito: `Pago de Bs. ${monto.toFixed(2)} registrado. El acceso se actualizó.` };
}

export async function resolverSolicitud(
  id: string,
  estado: Exclude<EstadoSolicitud, "pendiente">,
  respuesta: string
): Promise<{ error?: string }> {
  const supabase = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { error } = await supabase
    .from("solicitudes_material")
    .update({
      estado,
      respuesta: respuesta.trim() || null,
      atendida_en: new Date().toISOString(),
      atendida_por: user?.id ?? null,
    })
    .eq("id", id);
  if (error) return { error: "No se pudo actualizar la solicitud." };
  revalidatePath("/secretaria", "layout");
  revalidatePath("/admin-contenido", "layout");
  revalidatePath("/docente", "layout");
  return {};
}

export async function reabrirSolicitud(id: string): Promise<{ error?: string }> {
  const supabase = await crearClienteServidor();
  const { error } = await supabase
    .from("solicitudes_material")
    .update({ estado: "pendiente", atendida_en: null, atendida_por: null })
    .eq("id", id);
  if (error) return { error: "No se pudo reabrir la solicitud." };
  revalidatePath("/secretaria", "layout");
  return {};
}
