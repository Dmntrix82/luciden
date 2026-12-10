"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { registrarActividad } from "@/lib/auditoria";
import { clavesDeIntento, ipDelCliente, limpiarFallos, minutosBloqueado, minutosBloqueadoRecuperacion, registrarFallo, registrarPedidoRecuperacion } from "@/lib/seguridad-login";
import type { Rol } from "@/types/database";

/** Datos de acceso recién creados: se muestran UNA vez para que se copien y guarden. */
export interface CredencialesNuevas {
  nombre: string;
  rol: string;
  usuario: string;
  correo: string;
  password: string;
}

export interface EstadoFormulario {
  error?: string;
  exito?: string;
  /** Nombre (atributo name) del campo con el problema: se ilumina y recibe el foco. */
  campo?: string;
  /** Página a la que ir al cerrar la ventana de éxito. */
  destino?: string;
  credenciales?: CredencialesNuevas;
}

export interface EstadoLogin extends EstadoFormulario {
  /** Panel al que enviar tras un ingreso correcto (el cliente lo abre tras la animación). */
  destino?: string;
}

async function obtenerOrigen() {
  const encabezados = await headers();
  const protocolo = encabezados.get("x-forwarded-proto") ?? "https";
  const host = encabezados.get("host");
  return `${protocolo}://${host}`;
}

function panelDeInicio(rol: Rol | undefined) {
  if (rol === "admin_db") return "/admin-db";
  if (rol === "admin_contenido") return "/admin-contenido";
  if (rol === "docente") return "/docente";
  if (rol === "secretaria") return "/secretaria";
  return "/cliente";
}

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MENSAJE_CREDENCIALES = "Usuario o contraseña incorrectos.";

export async function iniciarSesion(
  _prevState: EstadoLogin,
  formData: FormData
): Promise<EstadoLogin> {
  const identificador = String(formData.get("identificador") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!identificador || !password) {
    return { error: "Ingresa tu usuario o correo y tu contraseña." };
  }
  // Límites de tamaño: evita cargas enormes y entradas absurdas.
  if (identificador.length > 254 || password.length > 128) {
    return { error: MENSAJE_CREDENCIALES };
  }

  let admin;
  try {
    admin = crearClienteAdmin();
  } catch {
    return { error: "El sistema no está configurado correctamente. Avisa al administrador." };
  }

  const ip = await ipDelCliente();
  const claves = clavesDeIntento(ip, identificador);

  const espera = await minutosBloqueado(admin, [claves.porUsuario, claves.porIp]);
  if (espera > 0) {
    return { error: `Demasiados intentos fallidos. Espera ${espera} minuto${espera === 1 ? "" : "s"} e inténtalo de nuevo.` };
  }

  // Usuario -> correo se resuelve SOLO en el servidor (la función no es pública) y con parámetros.
  let email = identificador;
  if (!REGEX_EMAIL.test(identificador)) {
    const { data: correoResuelto } = await admin.rpc("correo_por_usuario", { p_usuario: identificador });
    if (!correoResuelto) {
      await registrarFallo(admin, claves);
      await anotarFallo(identificador, ip);
      return { error: MENSAJE_CREDENCIALES };
    }
    email = correoResuelto;
  }

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    await registrarFallo(admin, claves);
    await anotarFallo(identificador, ip);
    return { error: MENSAJE_CREDENCIALES };
  }

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("rol, activo, nombre_completo, nombre_usuario")
    .eq("id", data.user.id)
    .single();

  // Solo el personal entra por aquí: cuentas sin perfil o desactivadas se cierran.
  if (!perfil || !perfil.activo) {
    await supabase.auth.signOut();
    return { error: "Tu cuenta no está activa. Contacta al instituto." };
  }

  await limpiarFallos(admin, claves.porUsuario);
  const nombre = perfil.nombre_completo ?? perfil.nombre_usuario ?? identificador;
  await registrarActividad({ accion: "inició sesión", categoria: "Inicios de sesión", descripcion: `${nombre} inició sesión.`, actor: { id: data.user.id, nombre, rol: perfil.rol } });
  return { exito: "ok", destino: panelDeInicio(perfil.rol) };
}

/** Un intento fallido queda anotado (sin la contraseña), para detectar a quien prueba claves ajenas. */
async function anotarFallo(identificador: string, ip: string) {
  await registrarActividad({
    accion: "falló el ingreso",
    categoria: "Inicios de sesión",
    descripcion: `Intento fallido de ingreso con «${identificador.slice(0, 60)}» (IP ${ip}).`,
    actor: { id: null, nombre: "Sin sesión", rol: "visitante" },
  });
}

export async function cerrarSesion() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function solicitarRecuperacion(
  _prevState: EstadoFormulario,
  formData: FormData
): Promise<EstadoFormulario> {
  const dato = String(formData.get("email") ?? "").trim();
  if (!dato || dato.length > 254) return { error: "Escribe tu usuario o tu correo electrónico." };

  const ip = await ipDelCliente();
  let admin;
  try {
    admin = crearClienteAdmin();
  } catch {
    return { error: "El sistema no está configurado correctamente. Avisa al administrador." };
  }

  // Máximo 5 pedidos por IP cada 15 minutos (evita llenar de correos la bandeja de otra persona)
  if ((await minutosBloqueadoRecuperacion(admin, ip)) > 0) return { error: "Hiciste muchos pedidos seguidos. Espera unos minutos e inténtalo de nuevo." };
  await registrarPedidoRecuperacion(admin, ip);

  // Se acepta el usuario (ej. maria.docente) o el correo; el correo se busca solo en el servidor
  let email = dato;
  if (!REGEX_EMAIL.test(dato)) {
    const { data: resuelto } = await admin.rpc("correo_por_usuario", { p_usuario: dato });
    email = resuelto ?? "";
  }

  if (email) {
    const supabase = await crearClienteServidor();
    const origen = await obtenerOrigen();
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origen}/actualizar-contrasena` });
    await registrarActividad({
      accion: "envió correo",
      categoria: "Cuentas y contraseñas",
      descripcion: error ? `Se pidió recuperar la contraseña de «${dato.slice(0, 60)}», pero el correo no se pudo enviar (${error.message}).` : `Se pidió recuperar la contraseña de «${dato.slice(0, 60)}»: se envió el enlace al correo.`,
      actor: { id: null, nombre: "Sin sesión", rol: "visitante" },
    });
  }

  // Se responde igual exista o no la cuenta, para no revelar qué usuarios o correos están registrados.
  return {
    exito: "Si la cuenta existe, te enviamos un enlace al correo con el que fue creada. Si no llega en unos minutos (revisa también «Spam»), pídele a la secretaría o a la dirección que te genere una contraseña nueva.",
  };
}

/** La persona acaba de cambiar su contraseña con el enlace del correo: queda anotado. */
export async function anotarCambioContrasenaPropio(): Promise<void> {
  await registrarActividad({ accion: "cambió contraseña", categoria: "Cuentas y contraseñas", descripcion: "Cambió su propia contraseña con el enlace de recuperación." });
}
