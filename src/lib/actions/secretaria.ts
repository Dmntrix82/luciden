"use server";

import { revalidatePath } from "next/cache";
import { refrescarPublico } from "@/lib/refrescar-publico";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { hoyBolivia } from "@/lib/bolivia";
import { asegurarInscripciones, sincronizarCursosVigentes } from "@/lib/inscripciones-db";
import { fechaFinalSinDeuda } from "@/lib/cobro-cursos";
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

function validar(d: ReturnType<typeof leerEstudiante>, mensualidadTexto: string, requiereCurso = true): EstadoFormulario | null {
  if (!d.apellido_paterno && !d.apellido_materno) {
    return { error: "Escribe al menos un apellido.", campo: "apellido_paterno" };
  }
  if (!d.nombres) return { error: "Escribe los nombres del estudiante.", campo: "nombres" };
  if (requiereCurso && !d.curso_id) return { error: "Elige el curso en el que se inscribe.", campo: "curso_id" };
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
  if (error.code === "42501") return { error: "La base de datos no te deja guardar. Si eres la directora, falta ejecutar supabase/aplicar_directora.sql en Supabase; si eres secretaria, revisa que tu contrato esté vigente." };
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

async function sincronizarRelaciones(supabase: Cliente, id: string, f: FormData) {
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
}

function refrescar(id?: string) {
  revalidatePath("/secretaria", "layout");
  revalidatePath("/admin-contenido", "layout");
  if (id) revalidatePath(`/secretaria/estudiantes/${id}`);
  refrescarPublico();
}

/** Inserta al estudiante con su código (automático si no se escribió). */
async function insertarEstudiante(
  supabase: Cliente,
  datos: ReturnType<typeof leerEstudiante>,
  f: FormData,
  mensualidad: number
): Promise<{ id: string } | { error: EstadoFormulario }> {
  let ultimoError: { code?: string; message: string } | null = null;
  for (let intento = 0; intento < 4; intento++) {
    const codigo = texto(f.get("codigo_estudiante")) || (await siguienteCodigo(supabase));
    const { data, error } = await supabase
      .from("estudiantes")
      .insert({ ...datos, codigo_estudiante: codigo, mensualidad })
      .select("id")
      .single();
    if (data) return { id: data.id };
    ultimoError = error;
    // Código repetido: si lo escribió ella, avisamos; si es automático, probamos el siguiente.
    if (error?.code === "23505" && error.message.includes("codigo")) {
      if (texto(f.get("codigo_estudiante"))) return { error: { error: "Ese código de estudiante ya existe.", campo: "codigo_estudiante" } };
      continue;
    }
    break;
  }
  return { error: mensajeBD(ultimoError ?? { message: "" }) };
}

/** Paso 1: guardar a la persona una sola vez. Después pasa directo a elegir su curso. */
export async function registrarEstudiante(_prev: EstadoFormulario, f: FormData): Promise<EstadoFormulario> {
  const datos = { ...leerEstudiante(f), curso_id: null, fecha_inicio: null, fecha_final: null };
  const problema = validar(datos, "", false);
  if (problema) return problema;

  const supabase = await crearClienteServidor();

  // Si ya existe una persona con ese nombre, no se registra otra vez
  const exacto = (v: string) => v.replace(/[\\%_]/g, "\\$&");
  const { data: iguales } = await supabase
    .from("estudiantes")
    .select("id, cedula_identidad")
    .ilike("nombres", exacto(datos.nombres))
    .ilike("apellido_paterno", exacto(datos.apellido_paterno))
    .ilike("apellido_materno", exacto(datos.apellido_materno));
  const repetido = (iguales ?? []).find((e) => !datos.cedula_identidad || !e.cedula_identidad || e.cedula_identidad === datos.cedula_identidad);
  if (repetido) {
    return { error: "Esta persona ya está registrada. No la registres otra vez: usa el botón «Inscribir a un curso» y búscala por su nombre. (Si es otra persona con el mismo nombre, escribe su cédula.)", campo: "nombres" };
  }

  const creado = await insertarEstudiante(supabase, datos, f, 0);
  if ("error" in creado) return creado.error;
  await sincronizarRelaciones(supabase, creado.id, f);

  refrescar();
  return {
    exito: `${datos.nombres} ${datos.apellido_paterno} quedó registrado/a. Ahora elige su curso.`.replace(/\s+/g, " "),
    destino: `/secretaria/estudiantes/${creado.id}/inscribir?nuevo=1`,
  };
}

/** Paso 2: inscribir a alguien ya registrado en un curso (el primero o uno más). Cada curso lleva su propia cuenta. */
export async function inscribirEnCurso(estudianteId: string, _prev: EstadoFormulario, f: FormData): Promise<EstadoFormulario> {
  const cursoId = texto(f.get("curso_id"));
  if (!cursoId) return { error: "Toca el curso en el que se va a inscribir.", campo: "curso_id" };

  const supabase = await crearClienteServidor();
  const hoy = hoyBolivia();
  const [{ data: est }, { data: curso }] = await Promise.all([
    supabase.from("estudiantes").select("*").eq("id", estudianteId).single(),
    supabase.from("cursos").select("nombre, precio_mensual, activo").eq("id", cursoId).single(),
  ]);
  if (!est) return { error: "No se encontró al estudiante." };
  if (!curso?.activo) return { error: "Ese curso no está disponible.", campo: "curso_id" };

  await asegurarInscripciones(supabase, est);
  const { data: yaActiva } = await supabase.from("inscripciones").select("id").eq("estudiante_id", estudianteId).eq("curso_id", cursoId).eq("estado", "activa").maybeSingle();
  if (yaActiva) return { error: `Ya está inscrito/a en «${curso.nombre}».`, campo: "curso_id" };

  const lleno = await mensajeCursoLleno(supabase, cursoId, estudianteId);
  if (lleno) return { error: lleno, campo: "curso_id" };

  const escrito = texto(f.get("mensualidad"));
  const mensualidad = escrito !== "" ? Number(escrito) : Number(curso.precio_mensual ?? 0);
  if (!Number.isFinite(mensualidad) || mensualidad < 0) return { error: "El precio mensual debe ser un número igual o mayor a 0.", campo: "mensualidad" };
  const inicio = opcional(f.get("fecha_inicio")) ?? hoy;
  const final = opcional(f.get("fecha_final"));
  if (final && final < inicio) return { error: "La fecha final no puede ser anterior a la de inicio.", campo: "fecha_final" };

  const { error } = await supabase.from("inscripciones").insert({ estudiante_id: estudianteId, curso_id: cursoId, mensualidad, fecha_inicio: inicio, fecha_final: final });
  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") return { error: "Falta actualizar la base de datos: ejecuta supabase/aplicar_inscripciones.sql en Supabase." };
    return mensajeBD(error);
  }
  await sincronizarCursosVigentes(supabase, estudianteId);

  refrescar(estudianteId);
  return { exito: `Inscrito/a en «${curso.nombre}» (Bs. ${mensualidad.toFixed(2)} al mes). Ahora puedes cobrarle.`, destino: `/secretaria/estudiantes/${estudianteId}?nuevo=1#pago` };
}

/** El estudiante terminó un curso o dejó de venir: ese curso deja de cobrarse. */
export async function retirarDeCurso(inscripcionId: string, _prev: EstadoFormulario, f: FormData): Promise<EstadoFormulario> {
  const motivo = texto(f.get("motivo")) === "terminada" ? "terminada" : "retirada";
  const perdonar = f.get("perdonar") === "on";
  const supabase = await crearClienteServidor();
  const hoy = hoyBolivia();

  const [{ data: insc }, { data: pagos }] = await Promise.all([
    supabase.from("inscripciones").select("*, cursos(nombre)").eq("id", inscripcionId).single(),
    supabase.from("pagos").select("monto").eq("inscripcion_id", inscripcionId),
  ]);
  if (!insc) return { error: "No se encontró esa inscripción." };
  if (insc.estado !== "activa") return { error: "Ese curso ya estaba cerrado." };
  const pagado = (pagos ?? []).reduce((s, p) => s + Number(p.monto), 0);

  // Sin perdonar, se cobra hasta hoy; perdonando, no se agrega ninguna mensualidad más
  let final = perdonar ? fechaFinalSinDeuda(insc, pagado) : hoy;
  if (insc.fecha_final && insc.fecha_final < final) final = insc.fecha_final;

  const { error } = await supabase.from("inscripciones").update({ estado: motivo, fecha_baja: hoy, fecha_final: final }).eq("id", inscripcionId);
  if (error) return mensajeBD(error);
  await sincronizarCursosVigentes(supabase, insc.estudiante_id, motivo);

  refrescar(insc.estudiante_id);
  const nombre = (insc as unknown as { cursos: { nombre: string } | null }).cursos?.nombre ?? "el curso";
  return { exito: motivo === "terminada" ? `Se marcó que terminó «${nombre}».` : `Se marcó que ya no viene a «${nombre}». Ya no se le cobra por ese curso.` };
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

  const creado = await insertarEstudiante(supabase, datos, f, mensualidad);
  if ("error" in creado) return creado.error;
  const nuevoId = creado.id;

  await sincronizarRelaciones(supabase, nuevoId, f);
  const extras = Array.from(new Set(f.getAll("cursos_extra").map(String))).filter((c) => c && c !== datos.curso_id);
  const { data: preciosExtra } = extras.length ? await supabase.from("cursos").select("id, precio_mensual").in("id", extras) : { data: [] };
  const inicio = datos.fecha_inicio ?? datos.fecha_inscripcion;
  const precioExtras = (preciosExtra ?? []).reduce((s, c) => s + Number(c.precio_mensual ?? 0), 0);
  await supabase.from("inscripciones").insert([
    { estudiante_id: nuevoId, curso_id: datos.curso_id!, mensualidad: Math.max(0, mensualidad - precioExtras), fecha_inicio: inicio, fecha_final: datos.fecha_final },
    ...(preciosExtra ?? []).map((c) => ({ estudiante_id: nuevoId, curso_id: c.id, mensualidad: Number(c.precio_mensual ?? 0), fecha_inicio: inicio, fecha_final: datos.fecha_final })),
  ]);
  await sincronizarCursosVigentes(supabase, nuevoId);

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
  const d = leerEstudiante(f);
  const problema = validar({ ...d, curso_id: null }, "", false);
  if (problema) return problema;

  const supabase = await crearClienteServidor();
  const codigo = texto(f.get("codigo_estudiante"));
  const { error } = await supabase
    .from("estudiantes")
    .update({
      apellido_paterno: d.apellido_paterno,
      apellido_materno: d.apellido_materno,
      nombres: d.nombres,
      sexo: d.sexo,
      fecha_nacimiento: d.fecha_nacimiento,
      cedula_identidad: d.cedula_identidad,
      observaciones: d.observaciones,
      direccion: d.direccion,
      correo: d.correo,
      colegio: d.colegio,
      ...(codigo ? { codigo_estudiante: codigo } : {}),
    })
    .eq("id", id);
  if (error) return mensajeBD(error);

  await sincronizarRelaciones(supabase, id, f);
  refrescar(id);
  return { exito: "Cambios guardados.", destino: `/secretaria/estudiantes/${id}` };
}

/** Cobra uno o varios cursos del estudiante; cada monto se guarda en la cuenta de su curso. */
export async function registrarPagos(estudianteId: string, _prev: EstadoFormulario, f: FormData): Promise<EstadoFormulario> {
  const fechaPago = texto(f.get("fecha_pago")) || hoyBolivia();
  let pedidos: { id: string; monto: number; periodo: string }[] = [];
  try {
    pedidos = JSON.parse(texto(f.get("pagos")) || "[]");
  } catch {
    return { error: "No se entendió el pago. Recarga la página." };
  }
  if (!Array.isArray(pedidos) || pedidos.length === 0) return { error: "Elige al menos un curso para cobrar.", campo: "pagos" };
  for (const p of pedidos) {
    if (!Number.isFinite(Number(p.monto)) || Number(p.monto) <= 0) return { error: "Escribe un monto mayor a 0 en cada curso que cobras.", campo: "pagos" };
  }

  const supabase = await crearClienteServidor();
  const { data: est } = await supabase.from("estudiantes").select("*").eq("id", estudianteId).single();
  if (!est) return { error: "No se encontró al estudiante." };
  await asegurarInscripciones(supabase, est);
  const { data: cuentas } = await supabase.from("inscripciones").select("id, curso_id").eq("estudiante_id", estudianteId);

  const filas = [];
  for (const p of pedidos) {
    // Los estudiantes anteriores a las cuentas por curso llegan con un identificador provisional
    const cuenta = p.id.startsWith("heredada-") ? (cuentas ?? []).find((c) => c.curso_id === est.curso_id) : (cuentas ?? []).find((c) => c.id === p.id);
    if (!cuenta) return { error: "Uno de los cursos ya no es de este estudiante. Recarga la página." };
    filas.push({
      estudiante_id: estudianteId,
      inscripcion_id: cuenta.id,
      monto: Number(p.monto),
      fecha_pago: fechaPago,
      mes_correspondiente: String(p.periodo ?? "").slice(0, 80) || null,
      observaciones: opcional(f.get("observaciones")),
    });
  }
  const { error } = await supabase.from("pagos").insert(filas);
  if (error) return mensajeBD(error);

  refrescar(estudianteId);
  const total = filas.reduce((s, x) => s + x.monto, 0);
  return { exito: `Pago de Bs. ${total.toFixed(2)} registrado. El acceso se actualizó.` };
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
