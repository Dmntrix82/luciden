import { randomInt } from "node:crypto";
import { registrarActividad } from "@/lib/auditoria";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";
import type { CredencialesNuevas, EstadoFormulario } from "@/lib/actions/auth";
import type { Rol } from "@/types/database";

type Admin = ReturnType<typeof crearClienteAdmin>;

export type RolPersonal = "admin_contenido" | "secretaria" | "docente";

/** Etiqueta corta de cada rol dentro del nombre de usuario y en pantalla. */
export const SLUG_ROL: Record<string, string> = {
  admin_contenido: "director",
  secretaria: "secretaria",
  docente: "docente",
  admin_db: "bd",
};

export const NOMBRE_ROL: Record<string, string> = {
  admin_contenido: "Director/a",
  secretaria: "Secretaria",
  docente: "Docente",
  admin_db: "Base de datos",
  cliente: "Sin rol",
};

/** Quién puede crear cada tipo de cuenta. */
export const PUEDE_CREAR: Record<Rol, RolPersonal[]> = {
  admin_db: ["admin_contenido", "secretaria", "docente"],
  admin_contenido: ["secretaria", "docente"],
  secretaria: ["docente"],
  docente: [],
  cliente: [],
};

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const quitarAcentos = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

const soloLetras = (t: string) => quitarAcentos(t).replace(/[^a-z0-9]/g, "");

/**
 * Estándar de usuario: primernombre.rol
 *  - si ya existe: primernombre.inicialdelsegundonombre.rol
 *  - si también existe: primernombre.rol2, primernombre.rol3, …
 */
export async function generarNombreUsuario(admin: Admin, nombres: string, rol: RolPersonal): Promise<string> {
  const partes = quitarAcentos(nombres)
    .split(/\s+/)
    .map((p) => p.replace(/[^a-z0-9]/g, ""))
    .filter(Boolean);
  const primero = partes[0] ?? "usuario";
  const segundo = partes[1];
  const slug = SLUG_ROL[rol];

  const candidatos = [`${primero}.${slug}`];
  if (segundo) candidatos.push(`${primero}.${segundo[0]}.${slug}`);
  for (let n = 2; n <= 99; n++) candidatos.push(`${primero}.${slug}${n}`);

  for (const c of candidatos) {
    const { data, error } = await admin.from("perfiles").select("id").ilike("nombre_usuario", c).limit(1);
    // Si no se puede leer, NO se asume que el usuario está libre (podría repetirse)
    if (error) throw new Error(`No se pudo comprobar el nombre de usuario: ${error.message}`);
    if (data.length === 0) return c;
  }
  return `${primero}.${slug}${Date.now() % 100000}`;
}

const MINUSCULAS = "abcdefghijkmnpqrstuvwxyz";
const MAYUSCULAS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const NUMEROS = "23456789";
const SIMBOLOS = "!@#$%&*?";

const elegir = (juego: string) => juego[randomInt(juego.length)];

/**
 * Contraseña aleatoria legible (sin 0/O, 1/l/I) que SIEMPRE trae minúscula, mayúscula,
 * número y símbolo, para cumplir cualquier regla de seguridad que se active en Supabase.
 */
export function generarContrasena(largo = 14): string {
  const todos = MINUSCULAS + MAYUSCULAS + NUMEROS + SIMBOLOS;
  const letras = [elegir(MINUSCULAS), elegir(MAYUSCULAS), elegir(NUMEROS), elegir(SIMBOLOS)];
  while (letras.length < largo) letras.push(elegir(todos));
  // Mezcla (Fisher-Yates con aleatoriedad criptográfica)
  for (let i = letras.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [letras[i], letras[j]] = [letras[j], letras[i]];
  }
  return letras.join("");
}

export interface DatosCuenta {
  rol: RolPersonal;
  nombres: string;
  apellidos: string;
  email: string;
  passwordOpcional?: string;
}

export type ResultadoCuenta =
  | { ok: true; id: string; credenciales: CredencialesNuevas; nombreCompleto: string }
  | { ok: false; error: EstadoFormulario };

/**
 * Crea la cuenta de acceso (usuario automático + contraseña) comprobando que quien la pide
 * tenga permiso. El rol se asigna con la clave de servicio, nunca por el propio usuario.
 */
export async function crearCuentaPersonal(datos: DatosCuenta): Promise<ResultadoCuenta> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario?.perfil?.activo || !PUEDE_CREAR[usuario.perfil.rol]?.includes(datos.rol)) {
    return { ok: false, error: { error: `No tienes permiso para crear cuentas de ${NOMBRE_ROL[datos.rol].toLowerCase()}.` } };
  }

  const nombres = datos.nombres.trim().replace(/\s+/g, " ");
  const apellidos = datos.apellidos.trim().replace(/\s+/g, " ");
  const email = datos.email.trim().toLowerCase();

  if (!nombres) return { ok: false, error: { error: "Escribe los nombres.", campo: "nombres" } };
  if (!soloLetras(nombres)) return { ok: false, error: { error: "Los nombres no son válidos.", campo: "nombres" } };
  if (!email || !REGEX_EMAIL.test(email) || email.length > 254) {
    return { ok: false, error: { error: "El correo electrónico no es válido.", campo: "email" } };
  }
  const passwordElegida = (datos.passwordOpcional ?? "").trim();
  if (passwordElegida && (passwordElegida.length < 8 || passwordElegida.length > 72)) {
    return { ok: false, error: { error: "La contraseña debe tener entre 8 y 72 caracteres.", campo: "password" } };
  }

  let admin: Admin;
  try {
    admin = crearClienteAdmin();
  } catch {
    return { ok: false, error: { error: "Falta configurar la clave de servicio en el servidor." } };
  }

  let nombreUsuario: string;
  try {
    nombreUsuario = await generarNombreUsuario(admin, nombres, datos.rol);
  } catch (e) {
    console.error("[crearCuentaPersonal]", e);
    const detalle = process.env.NODE_ENV !== "production" && e instanceof Error ? ` (Detalle técnico: ${e.message})` : "";
    return { ok: false, error: { error: `No se pudo preparar el usuario. Intenta nuevamente.${detalle}` } };
  }
  const password = passwordElegida || generarContrasena();
  const nombreCompleto = `${nombres} ${apellidos}`.trim();

  const { data: creado, error: errorCreacion } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { nombre_usuario: nombreUsuario, nombre_completo: nombreCompleto },
  });

  if (errorCreacion || !creado.user) {
    const msg = (errorCreacion?.message ?? "").toLowerCase();
    if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
      return { ok: false, error: { error: "Ya existe una cuenta con ese correo. Usa otro correo.", campo: "email" } };
    }
    if (msg.includes("password")) {
      return { ok: false, error: { error: "La contraseña no cumple las reglas de seguridad (longitud mínima o tipos de caracteres). Prueba con otra, o déjala vacía para crear una segura.", campo: "password" } };
    }
    console.error("[crearCuentaPersonal] no se pudo crear la cuenta:", errorCreacion);
    const detalle = process.env.NODE_ENV !== "production" ? ` (Detalle técnico: ${errorCreacion?.message})` : "";
    return { ok: false, error: { error: `No se pudo crear la cuenta. Intenta nuevamente.${detalle}` } };
  }

  const { error: errorRol } = await admin.from("perfiles").update({ rol: datos.rol }).eq("id", creado.user.id);
  if (errorRol) {
    console.error("[crearCuentaPersonal] no se pudo asignar el rol:", errorRol);
    await admin.auth.admin.deleteUser(creado.user.id);
    const detalle = process.env.NODE_ENV !== "production" ? ` (Detalle técnico: ${errorRol.message})` : "";
    return { ok: false, error: { error: `No se pudo asignar el rol. Intenta nuevamente.${detalle}` } };
  }

  await registrarActividad({
    accion: "creó",
    categoria: "Cuentas y contraseñas",
    tabla: "perfiles",
    registroId: creado.user.id,
    descripcion: `${usuario.perfil.nombre_completo ?? usuario.perfil.nombre_usuario ?? "Alguien"} creó la cuenta de ${NOMBRE_ROL[datos.rol].toLowerCase()} de ${nombreCompleto} (usuario ${nombreUsuario}).`,
  });

  return {
    ok: true,
    id: creado.user.id,
    nombreCompleto,
    credenciales: { nombre: nombreCompleto, rol: NOMBRE_ROL[datos.rol], usuario: nombreUsuario, correo: email, password },
  };
}

/** Si falla un paso posterior, se elimina la cuenta recién creada para no dejar basura. */
export async function deshacerCuenta(id: string) {
  try {
    await crearClienteAdmin().auth.admin.deleteUser(id);
  } catch {
    /* sin acción */
  }
}
