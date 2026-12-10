import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { crearClienteAdmin } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof crearClienteAdmin>;

const MAX_INTENTOS = 5; // fallos por IP + usuario
const MAX_INTENTOS_IP = 25; // fallos por IP (ataques que prueban muchos usuarios)
const VENTANA_MS = 15 * 60 * 1000;
const BLOQUEO_MS = 15 * 60 * 1000;

export async function ipDelCliente(): Promise<string> {
  const h = await headers();
  // Cada plataforma pone la IP real en una cabecera propia. La de Netlify solo se cree si la compilación
  // se hizo en Netlify (en otro lado cualquiera podría inventarla para saltarse el límite de intentos).
  const deNetlify = process.env.PLATAFORMA === "netlify" ? h.get("x-nf-client-connection-ip") : null;
  // En Vercel x-forwarded-for lo pone la plataforma; tomamos la primera dirección.
  return (deNetlify ?? h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "desconocida").split(",")[0].trim().slice(0, 64);
}

const hash = (texto: string) => createHash("sha256").update(texto).digest("hex");

export function clavesDeIntento(ip: string, identificador: string) {
  return { porUsuario: hash(`u|${ip}|${identificador.toLowerCase()}`), porIp: hash(`i|${ip}`) };
}

/** Devuelve los minutos de espera si la IP/usuario está bloqueado, o 0 si puede intentar. */
export async function minutosBloqueado(admin: Admin, claves: string[]): Promise<number> {
  const { data } = await admin.from("intentos_login").select("bloqueado_hasta").in("clave", claves);
  const ahora = Date.now();
  let espera = 0;
  for (const fila of data ?? []) {
    if (fila.bloqueado_hasta) {
      const resto = new Date(fila.bloqueado_hasta).getTime() - ahora;
      if (resto > 0) espera = Math.max(espera, Math.ceil(resto / 60000));
    }
  }
  return espera;
}

async function sumarFallo(admin: Admin, clave: string, limite: number) {
  const { data: fila } = await admin.from("intentos_login").select("*").eq("clave", clave).maybeSingle();
  const ahora = Date.now();
  const vigente = fila && ahora - new Date(fila.primer_intento).getTime() < VENTANA_MS;
  const intentos = vigente ? fila.intentos + 1 : 1;
  await admin.from("intentos_login").upsert({
    clave,
    intentos,
    primer_intento: vigente ? fila.primer_intento : new Date(ahora).toISOString(),
    bloqueado_hasta: intentos >= limite ? new Date(ahora + BLOQUEO_MS).toISOString() : null,
  });
}

export async function registrarFallo(admin: Admin, claves: { porUsuario: string; porIp: string }) {
  await Promise.all([sumarFallo(admin, claves.porUsuario, MAX_INTENTOS), sumarFallo(admin, claves.porIp, MAX_INTENTOS_IP)]);
}

export async function limpiarFallos(admin: Admin, claveUsuario: string) {
  await admin.from("intentos_login").delete().eq("clave", claveUsuario);
}

/* ---- Pantalla de asistencia (tablet pública) ----
 * Cualquiera puede abrirla, así que se limita cuántos códigos incorrectos puede probar una misma IP:
 * así no se pueden adivinar los códigos de 4 dígitos probándolos todos. */
const MAX_FALLOS_ASISTENCIA = 20;

export async function minutosBloqueadoAsistencia(admin: Admin, ip: string): Promise<number> {
  return minutosBloqueado(admin, [hash(`a|${ip}`)]);
}

export async function registrarFalloAsistencia(admin: Admin, ip: string) {
  await sumarFallo(admin, hash(`a|${ip}`), MAX_FALLOS_ASISTENCIA);
}

/* ---- Recuperar contraseña por correo: máximo 5 pedidos por IP cada 15 minutos ---- */
export async function minutosBloqueadoRecuperacion(admin: Admin, ip: string): Promise<number> {
  return minutosBloqueado(admin, [hash(`r|${ip}`)]);
}

export async function registrarPedidoRecuperacion(admin: Admin, ip: string) {
  await sumarFallo(admin, hash(`r|${ip}`), 5);
}
