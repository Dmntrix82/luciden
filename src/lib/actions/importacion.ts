"use server";

import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/server";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import { crearCuentaPersonal, deshacerCuenta } from "@/lib/usuarios-personal";
import { leerTabla } from "@/lib/importacion-archivo";
import { inscritosActivos } from "@/lib/cupos";
import { todasLasFilas } from "@/lib/paginar";
import { hoyBolivia } from "@/lib/bolivia";
import { registrarActividad } from "@/lib/auditoria";
import { refrescarPublico } from "@/lib/refrescar-publico";
import type { CredencialesNuevas } from "@/lib/actions/auth";
import {
  LIMITE_FILAS,
  REGEX_CORREO,
  leerFecha,
  limpiarNumero,
  mapearColumnas,
  normalizarSexo,
  separarApellidos,
  separarCelulares,
  sinTildes,
  texto,
  type TipoImportacion,
} from "@/lib/importacion";

export interface LineaImportacion {
  fila: number;
  texto: string;
}

export interface ResultadoImportacionMasiva {
  error?: string;
  modo?: "revisar" | "subir";
  /** Filas con datos que trae el archivo. */
  total?: number;
  /** Filas correctas (en «revisar»: las que se subirían). */
  listos?: number;
  /** Quedaron guardadas (solo en «subir»). */
  creados?: number;
  errores?: LineaImportacion[];
  /** Ya estaban registrados: no se duplican. */
  omitidos?: LineaImportacion[];
  avisos?: string[];
  /** Primeras filas, para que se vea cómo las entendió el sistema. */
  vista?: LineaImportacion[];
  /** Solo docentes: usuario y contraseña de cada cuenta nueva (se muestran una sola vez). */
  credenciales?: CredencialesNuevas[];
}

async function quienImporta() {
  const u = await obtenerUsuarioActual();
  const rol = u?.perfil?.rol;
  if (!u?.perfil?.activo || (rol !== "secretaria" && rol !== "admin_contenido" && rol !== "admin_db")) return null;
  return { id: u.id, rol };
}

const MENSAJE_PERMISO = "La base de datos no te deja guardar. Si eres la directora, falta ejecutar supabase/aplicar_directora.sql en Supabase; si eres secretaria, revisa que tu contrato esté vigente.";

/** Punto de entrada: «revisar» muestra qué se entendió sin guardar nada; «subir» guarda todo lo correcto. */
export async function procesarImportacion(tipo: TipoImportacion, modo: "revisar" | "subir", formData: FormData): Promise<ResultadoImportacionMasiva> {
  if (!(await quienImporta())) return { error: "No tienes permiso para subir listas." };
  if (tipo !== "estudiantes" && tipo !== "docentes") return { error: "Tipo de lista no válido." };

  const archivo = formData.get("archivo");
  if (!(archivo instanceof File) || archivo.size === 0) return { error: "Elige primero el archivo (Excel o CSV)." };
  if (archivo.size > 5 * 1024 * 1024) return { error: "El archivo pesa demasiado (máximo 5 MB)." };

  let filas: string[][];
  try {
    filas = await leerTabla(archivo);
  } catch (e) {
    if (e instanceof Error && e.message === "XLS_VIEJO") return { error: "Los archivos .xls antiguos no se pueden leer. Ábrelo en Excel y guárdalo como «Libro de Excel (.xlsx)» o como CSV." };
    return { error: "No se pudo leer el archivo. Verifica que sea un Excel (.xlsx) o un CSV válido." };
  }
  if (filas.length < 2) return { error: "El archivo no tiene filas con datos (solo encabezados o está vacío)." };

  const [encabezados, ...datos] = filas;
  const mapa = mapearColumnas(encabezados, tipo);
  if (mapa.faltan.length > 0) {
    return { error: `Faltan estas columnas en el archivo: ${mapa.faltan.map((c) => c.etiqueta).join(", ")}. Descarga la plantilla y usa sus títulos tal cual.` };
  }
  if (datos.length > LIMITE_FILAS[tipo]) return { error: `El archivo tiene ${datos.length} filas. El máximo por vez es ${LIMITE_FILAS[tipo]}: divídelo en varios archivos.` };

  const dar = (fila: string[], clave: string) => {
    const i = mapa.indice.get(clave);
    return i === undefined ? "" : texto(fila[i]);
  };
  const avisos: string[] = [];
  if (mapa.desconocidas.length > 0) avisos.push(`Estas columnas no se reconocieron y se ignoraron: ${mapa.desconocidas.join(", ")}.`);

  const contexto = { modo, datos, dar, apellidosJuntos: mapa.apellidosJuntos, avisos };
  const resultado = tipo === "estudiantes" ? await importarEstudiantes(contexto) : await importarDocentes(contexto);
  if (modo === "subir" && resultado.creados) {
    await registrarActividad({
      accion: "importó",
      categoria: "Importaciones",
      descripcion: `Subió una lista de ${tipo} desde «${archivo.name.slice(0, 80)}»: ${resultado.creados} registrados, ${resultado.omitidos?.length ?? 0} ya existían, ${resultado.errores?.length ?? 0} con errores.`,
    });
  }
  return resultado;
}

interface Contexto {
  modo: "revisar" | "subir";
  datos: string[][];
  dar: (fila: string[], clave: string) => string;
  apellidosJuntos: number;
  avisos: string[];
}

const filaVacia = (f: string[]) => f.every((c) => texto(c) === "");

/* ============================ ESTUDIANTES ============================ */

interface EstudianteListo {
  fila: number;
  apellido_paterno: string;
  apellido_materno: string;
  nombres: string;
  sexo: "Masculino" | "Femenino" | null;
  fecha_nacimiento: string | null;
  cedula_identidad: string | null;
  telefonos: string[];
  direccion: string | null;
  correo: string | null;
  colegio: string | null;
  cursoId: string | null;
  cursoNombre: string | null;
  mensualidad: number;
  fecha_inscripcion: string;
  observaciones: string | null;
}

const nombreCompleto = (e: { apellido_paterno: string; apellido_materno: string; nombres: string }) => `${e.apellido_paterno} ${e.apellido_materno} ${e.nombres}`.replace(/\s+/g, " ").trim();

async function importarEstudiantes({ modo, datos, dar, apellidosJuntos, avisos }: Contexto): Promise<ResultadoImportacionMasiva> {
  const supabase = await crearClienteServidor();
  const hoy = hoyBolivia();

  const [{ data: cursos }, existentesR] = await Promise.all([
    supabase.from("cursos").select("id, nombre, precio_mensual, activo, cupo_total"),
    todasLasFilas((a, b) => supabase.from("estudiantes").select("id, nombres, apellido_paterno, apellido_materno, cedula_identidad").range(a, b)),
  ]);
  const cursoPor = new Map((cursos ?? []).filter((c) => c.activo).map((c) => [sinTildes(c.nombre), c]));

  const cedulas = new Set<string>();
  const nombresVistos = new Map<string, (string | null)[]>();
  const clave = (e: { apellido_paterno: string; apellido_materno: string; nombres: string }) => sinTildes(nombreCompleto(e));
  for (const e of existentesR.data) {
    if (e.cedula_identidad) cedulas.add(e.cedula_identidad.toLowerCase());
    nombresVistos.set(clave(e), [...(nombresVistos.get(clave(e)) ?? []), e.cedula_identidad]);
  }

  // Cupos que quedan en cada curso nombrado en el archivo
  const cuposLibres = new Map<string, number>();
  const nombrados = new Set(datos.map((f) => sinTildes(dar(f, "curso"))).filter(Boolean));
  for (const c of cursoPor.values()) {
    if (c.cupo_total !== null && nombrados.has(sinTildes(c.nombre))) cuposLibres.set(c.id, c.cupo_total - (await inscritosActivos(supabase, c.id)));
  }

  const errores: LineaImportacion[] = [];
  const omitidos: LineaImportacion[] = [];
  const listos: EstudianteListo[] = [];
  let total = 0;

  datos.forEach((f, i) => {
    if (filaVacia(f)) return;
    total++;
    const fila = i + 2; // la 1 es el encabezado
    const mal = (t: string) => errores.push({ fila, texto: t });

    let ap = dar(f, "apellido_paterno");
    let am = dar(f, "apellido_materno");
    if (apellidosJuntos >= 0) [ap, am] = separarApellidos(texto(f[apellidosJuntos]));
    const nombres = dar(f, "nombres");
    if (!nombres) return mal("Falta el nombre.");
    if (!ap && !am) return mal("Falta al menos un apellido.");

    const sexo = normalizarSexo(dar(f, "sexo"));
    if (sexo === "invalido") return mal(`Sexo no válido: «${dar(f, "sexo")}» (usa Masculino o Femenino).`);
    const nacimiento = leerFecha(dar(f, "fecha_nacimiento"));
    if (nacimiento === "invalida") return mal(`Fecha de nacimiento no válida: «${dar(f, "fecha_nacimiento")}» (usa día/mes/año, ej. 14/03/2005).`);
    const inscripcion = leerFecha(dar(f, "fecha_inscripcion"));
    if (inscripcion === "invalida") return mal(`Fecha de inscripción no válida: «${dar(f, "fecha_inscripcion")}» (usa día/mes/año).`);
    const correo = dar(f, "correo");
    if (correo && !REGEX_CORREO.test(correo)) return mal(`El correo «${correo}» no parece válido.`);

    const cedula = limpiarNumero(dar(f, "cedula_identidad")) || null;
    const telefonos = [...separarCelulares(dar(f, "celular")), ...separarCelulares(dar(f, "celular_2"))].filter((t, k, a) => a.indexOf(t) === k);

    const cursoTexto = dar(f, "curso");
    const curso = cursoTexto ? cursoPor.get(sinTildes(cursoTexto)) : undefined;
    if (cursoTexto && !curso) return mal(`El curso «${cursoTexto}» no existe o no está activo. Escríbelo igual que en el sistema (usa la lista de la plantilla).`);

    const mensTexto = dar(f, "mensualidad").replace(",", ".");
    let mensualidad = Number(curso?.precio_mensual ?? 0);
    if (mensTexto !== "") {
      mensualidad = Number(mensTexto);
      if (!Number.isFinite(mensualidad) || mensualidad < 0) return mal(`La mensualidad «${dar(f, "mensualidad")}» no es un número válido.`);
    }

    const e = { apellido_paterno: ap, apellido_materno: am, nombres };
    const nombre = nombreCompleto(e);
    if (cedula && cedulas.has(cedula.toLowerCase())) {
      omitidos.push({ fila, texto: `${nombre}: ya está registrado/a (misma cédula).` });
      return;
    }
    const parecidos = nombresVistos.get(clave(e)) ?? [];
    if (parecidos.some((c) => !cedula || !c || c === cedula)) {
      omitidos.push({ fila, texto: `${nombre}: ya está registrado/a con ese nombre.` });
      return;
    }

    if (curso && cuposLibres.has(curso.id)) {
      const libres = cuposLibres.get(curso.id)!;
      if (libres <= 0) return mal(`El curso «${curso.nombre}» ya está lleno (sin cupos). Aumenta el cupo en Cursos.`);
      cuposLibres.set(curso.id, libres - 1);
    }

    if (cedula) cedulas.add(cedula.toLowerCase());
    nombresVistos.set(clave(e), [...parecidos, cedula]);
    listos.push({
      fila,
      ...e,
      sexo,
      fecha_nacimiento: nacimiento,
      cedula_identidad: cedula,
      telefonos,
      direccion: dar(f, "direccion") || null,
      correo: correo || null,
      colegio: dar(f, "colegio") || null,
      cursoId: curso?.id ?? null,
      cursoNombre: curso?.nombre ?? null,
      mensualidad,
      fecha_inscripcion: inscripcion ?? hoy,
      observaciones: dar(f, "observaciones") || null,
    });
  });

  const resumen = { total, listos: listos.length, errores, omitidos, avisos };
  const vista = listos.slice(0, 6).map((e) => ({ fila: e.fila, texto: `${nombreCompleto(e)}${e.cursoNombre ? ` → ${e.cursoNombre} (Bs ${e.mensualidad})` : " → solo registro (sin curso)"}` }));
  if (modo === "revisar" || listos.length === 0) return { modo, ...resumen, vista };

  /* ---- Subir ---- */
  type Cliente = typeof supabase;
  const siguienteNumero = async (cliente: Cliente) => {
    const { data } = await cliente.from("estudiantes").select("codigo_estudiante").like("codigo_estudiante", "LUC-%").order("codigo_estudiante", { ascending: false }).limit(1);
    return parseInt((data?.[0]?.codigo_estudiante ?? "LUC-00000").replace(/\D/g, ""), 10) || 0;
  };
  let numero = await siguienteNumero(supabase);
  const codigo = (n: number) => `LUC-${String(n).padStart(5, "0")}`;

  const registro = (e: EstudianteListo, cod: string) => ({
    codigo_estudiante: cod,
    apellido_paterno: e.apellido_paterno,
    apellido_materno: e.apellido_materno,
    nombres: e.nombres,
    sexo: e.sexo,
    fecha_nacimiento: e.fecha_nacimiento,
    cedula_identidad: e.cedula_identidad,
    fecha_inscripcion: e.fecha_inscripcion,
    fecha_inicio: e.cursoId ? e.fecha_inscripcion : null,
    fecha_final: null,
    curso_id: e.cursoId,
    mensualidad: e.cursoId ? e.mensualidad : 0,
    estado_pago: "activo" as const,
    abandono: false,
    observaciones: e.observaciones,
    direccion: e.direccion,
    correo: e.correo,
    colegio: e.colegio,
  });

  const guardados: { e: EstudianteListo; id: string }[] = [];
  const fallos: LineaImportacion[] = [];
  const explicar = (error: { code?: string; message: string }) =>
    error.code === "23505" ? "Ya existe alguien con esa cédula o ese código." : error.code === "42501" ? MENSAJE_PERMISO : "No se pudo guardar esta fila.";

  for (let ini = 0; ini < listos.length; ini += 100) {
    const grupo = listos.slice(ini, ini + 100);
    const conCodigo = grupo.map((e, k) => ({ e, cod: codigo(numero + k + 1) }));
    const { data, error } = await supabase.from("estudiantes").insert(conCodigo.map((x) => registro(x.e, x.cod))).select("id, codigo_estudiante");
    if (!error && data) {
      numero += grupo.length;
      const idPor = new Map(data.map((d) => [d.codigo_estudiante, d.id]));
      for (const x of conCodigo) {
        const id = idPor.get(x.cod);
        if (id) guardados.push({ e: x.e, id });
        else fallos.push({ fila: x.e.fila, texto: `${nombreCompleto(x.e)}: no se pudo guardar.` });
      }
      continue;
    }
    // Una fila mala no debe tumbar a las demás: se prueba una por una
    numero = await siguienteNumero(supabase);
    for (const e of grupo) {
      let hecho = false;
      let ultimo: { code?: string; message: string } = { message: "" };
      for (let intento = 0; intento < 3 && !hecho; intento++) {
        numero = Math.max(numero, await siguienteNumero(supabase));
        const cod = codigo(numero + 1);
        const r = await supabase.from("estudiantes").insert(registro(e, cod)).select("id").single();
        if (r.data) {
          numero += 1;
          guardados.push({ e, id: r.data.id });
          hecho = true;
        } else {
          ultimo = r.error ?? ultimo;
          if (!(r.error?.code === "23505" && r.error.message.includes("codigo"))) break;
        }
      }
      if (!hecho) fallos.push({ fila: e.fila, texto: `${nombreCompleto(e)}: ${explicar(ultimo)}` });
    }
  }

  // Teléfonos e inscripciones de los que sí se guardaron
  const telefonos = guardados.flatMap(({ e, id }) => e.telefonos.map((numero_, k) => ({ estudiante_id: id, numero: numero_, etiqueta: k === 0 ? "Celular" : "Otro celular" })));
  for (let i = 0; i < telefonos.length; i += 200) {
    const { error } = await supabase.from("estudiante_telefonos").insert(telefonos.slice(i, i + 200));
    if (error) avisos.push("Algunos números de celular no se pudieron guardar. Revísalos en la ficha de cada estudiante.");
  }
  const inscripciones = guardados.filter(({ e }) => e.cursoId).map(({ e, id }) => ({ estudiante_id: id, curso_id: e.cursoId!, mensualidad: e.mensualidad, fecha_inicio: e.fecha_inscripcion, fecha_final: null }));
  for (let i = 0; i < inscripciones.length; i += 200) {
    const { error } = await supabase.from("inscripciones").insert(inscripciones.slice(i, i + 200));
    if (error) {
      avisos.push(error.code === "42P01" || error.code === "PGRST205" ? "Falta ejecutar supabase/aplicar_inscripciones.sql en Supabase: los estudiantes se guardaron pero sin su cuenta por curso." : "Algunos estudiantes se guardaron, pero no se pudo crear su cuenta por curso.");
    }
  }

  revalidatePath("/secretaria", "layout");
  revalidatePath("/admin-contenido", "layout");
  refrescarPublico();
  return { modo, ...resumen, listos: listos.length - fallos.length, creados: guardados.length, errores: [...errores, ...fallos].sort((a, b) => a.fila - b.fila), vista };
}

/* ============================ DOCENTES ============================ */

interface DocenteListo {
  fila: number;
  nombres: string;
  apellidos: string;
  email: string;
  celular: string | null;
  carnet_identidad: string | null;
  direccion: string | null;
  cursoId: string | null;
  cursoNombre: string | null;
  fecha_inicio: string | null;
  fecha_final: string | null;
  observaciones: string | null;
}

async function importarDocentes({ modo, datos, dar, avisos }: Contexto): Promise<ResultadoImportacionMasiva> {
  const admin = crearClienteAdmin();
  const [{ data: existentes }, { data: cursos }] = await Promise.all([admin.from("docentes").select("nombres"), admin.from("cursos").select("id, nombre, docente_id, activo")]);
  const nombresExistentes = new Set((existentes ?? []).map((d) => sinTildes(d.nombres)));
  const cursoPor = new Map((cursos ?? []).filter((c) => c.activo).map((c) => [sinTildes(c.nombre), c]));

  const errores: LineaImportacion[] = [];
  const omitidos: LineaImportacion[] = [];
  const listos: DocenteListo[] = [];
  const correos = new Set<string>();
  let total = 0;

  datos.forEach((f, i) => {
    if (filaVacia(f)) return;
    total++;
    const fila = i + 2;
    const mal = (t: string) => errores.push({ fila, texto: t });

    const nombres = dar(f, "nombres");
    const apellidos = dar(f, "apellidos");
    const email = dar(f, "email").toLowerCase();
    if (!nombres) return mal("Falta el nombre.");
    if (!apellidos) return mal("Faltan los apellidos.");
    if (!email || !REGEX_CORREO.test(email)) return mal(`El correo «${email || "vacío"}» no es válido: lo necesita para su cuenta.`);

    const inicio = leerFecha(dar(f, "fecha_inicio"));
    const final = leerFecha(dar(f, "fecha_final"));
    if (inicio === "invalida") return mal(`Fecha de inicio no válida: «${dar(f, "fecha_inicio")}» (usa día/mes/año).`);
    if (final === "invalida") return mal(`Fecha final no válida: «${dar(f, "fecha_final")}» (usa día/mes/año).`);
    if (inicio && final && final < inicio) return mal("La fecha final es anterior a la de inicio.");

    const cursoTexto = dar(f, "curso");
    const curso = cursoTexto ? cursoPor.get(sinTildes(cursoTexto)) : undefined;
    if (cursoTexto && !curso) return mal(`El curso «${cursoTexto}» no existe o no está activo.`);

    const completo = `${nombres} ${apellidos}`.replace(/\s+/g, " ");
    if (nombresExistentes.has(sinTildes(completo))) {
      omitidos.push({ fila, texto: `${completo}: ya está registrado/a como docente.` });
      return;
    }
    if (correos.has(email)) return mal(`El correo ${email} está repetido en el archivo.`);
    correos.add(email);
    nombresExistentes.add(sinTildes(completo));

    listos.push({
      fila,
      nombres,
      apellidos,
      email,
      celular: limpiarNumero(dar(f, "celular")) || null,
      carnet_identidad: limpiarNumero(dar(f, "carnet_identidad")) || null,
      direccion: dar(f, "direccion") || null,
      cursoId: curso?.id ?? null,
      cursoNombre: curso?.nombre ?? null,
      fecha_inicio: inicio,
      fecha_final: final,
      observaciones: dar(f, "observaciones") || null,
    });
  });

  const resumen = { total, listos: listos.length, errores, omitidos, avisos };
  const vista = listos.slice(0, 6).map((d) => ({ fila: d.fila, texto: `${d.nombres} ${d.apellidos} · ${d.email}${d.cursoNombre ? ` → ${d.cursoNombre}` : ""}` }));
  if (modo === "revisar" || listos.length === 0) return { modo, ...resumen, vista };

  /* ---- Subir: cada docente recibe su cuenta de acceso (usuario y contraseña automáticos) ---- */
  const credenciales: CredencialesNuevas[] = [];
  const fallos: LineaImportacion[] = [];
  const asignados = new Set<string>();
  for (const d of listos) {
    const cuenta = await crearCuentaPersonal({ rol: "docente", nombres: d.nombres, apellidos: d.apellidos, email: d.email });
    if (!cuenta.ok) {
      fallos.push({ fila: d.fila, texto: `${d.nombres} ${d.apellidos}: ${cuenta.error.error ?? "no se pudo crear la cuenta."}` });
      continue;
    }
    const { error } = await admin.from("docentes").insert({
      nombres: cuenta.nombreCompleto,
      perfil_id: cuenta.id,
      direccion: d.direccion,
      carnet_identidad: d.carnet_identidad,
      celular: d.celular,
      fecha_inicio: d.fecha_inicio,
      fecha_final: d.fecha_final,
      observaciones: d.observaciones,
      documento_cv: false,
      documento_carnet: false,
      documento_contrato: false,
    });
    if (error) {
      await deshacerCuenta(cuenta.id);
      fallos.push({ fila: d.fila, texto: `${d.nombres} ${d.apellidos}: no se pudo registrar.` });
      continue;
    }
    credenciales.push(cuenta.credenciales);

    if (d.cursoId) {
      const { data: docente } = await admin.from("docentes").select("id").eq("perfil_id", cuenta.id).single();
      const curso = (cursos ?? []).find((c) => c.id === d.cursoId);
      if (curso && !curso.docente_id && !asignados.has(d.cursoId) && docente) {
        await admin.from("cursos").update({ docente_id: docente.id }).eq("id", d.cursoId);
        asignados.add(d.cursoId);
      } else {
        avisos.push(`${d.nombres} ${d.apellidos}: el curso «${d.cursoNombre}» ya tiene docente, no se cambió. Asígnalo desde Cursos.`);
      }
    }
  }

  revalidatePath("/admin-db", "layout");
  revalidatePath("/secretaria", "layout");
  revalidatePath("/admin-contenido", "layout");
  refrescarPublico();
  return { modo, ...resumen, listos: listos.length - fallos.length, creados: credenciales.length, errores: [...errores, ...fallos].sort((a, b) => a.fila - b.fila), vista, credenciales };
}
