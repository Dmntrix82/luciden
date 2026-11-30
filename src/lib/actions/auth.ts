"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { clavesDeIntento, ipDelCliente, limpiarFallos, minutosBloqueado, registrarFallo } from "@/lib/seguridad-login";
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
      return { error: MENSAJE_CREDENCIALES };
    }
    email = correoResuelto;
  }

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    await registrarFallo(admin, claves);
    return { error: MENSAJE_CREDENCIALES };
  }

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("rol, activo")
    .eq("id", data.user.id)
    .single();

  // Solo el personal entra por aquí: cuentas sin perfil o desactivadas se cierran.
  if (!perfil || !perfil.activo) {
    await supabase.auth.signOut();
    return { error: "Tu cuenta no está activa. Contacta al instituto." };
  }

  await limpiarFallos(admin, claves.porUsuario);
  return { exito: "ok", destino: panelDeInicio(perfil.rol) };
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
  const email = String(formData.get("email") ?? "").trim();
  if (!email || !REGEX_EMAIL.test(email)) {
    return { error: "Ingresa un correo electrónico válido." };
  }

  const supabase = await crearClienteServidor();
  const origen = await obtenerOrigen();

  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origen}/actualizar-contrasena`,
  });

  // Se responde igual exista o no la cuenta, para no revelar qué correos están registrados.
  return {
    exito: "Si ese correo está registrado, te enviamos un enlace para restablecer tu contraseña.",
  };
}
