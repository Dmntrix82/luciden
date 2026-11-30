import { NextResponse } from "next/server";
import { obtenerUsuarioActual } from "@/lib/supabase/perfil";

/**
 * Dice si quien mira la página pública es personal del instituto con sesión iniciada
 * (secretaría, dirección o administración). Solo entonces se muestran los lápices de edición.
 * No devuelve datos personales.
 */
export async function GET() {
  const usuario = await obtenerUsuarioActual();
  const rol = usuario?.perfil?.rol;
  const puede = !!usuario?.perfil?.activo && !!rol && ["secretaria", "admin_contenido", "admin_db"].includes(rol);
  return NextResponse.json({ puede }, { headers: { "Cache-Control": "no-store" } });
}
