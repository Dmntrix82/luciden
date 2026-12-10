import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Rol } from "@/types/database";

const RUTAS_POR_ROL: Record<string, Rol | Rol[]> = {
  "/admin-db": "admin_db",
  "/admin-contenido": "admin_contenido",
  "/docente": "docente",
  // La dirección usa las mismas pantallas que la secretaria
  "/secretaria": ["secretaria", "admin_contenido"],
};

const RUTAS_AUTENTICADAS = ["/cliente", "/mi-perfil", "/imprimir-horario", "/imprimir-reporte", "/imprimir-pagos-docentes", "/imprimir-notas"];
const RUTAS_SOLO_INVITADOS = ["/login", "/registro"];

function panelDeInicio(rol: Rol | undefined) {
  if (rol === "admin_db") return "/admin-db";
  if (rol === "admin_contenido") return "/admin-contenido";
  if (rol === "docente") return "/docente";
  if (rol === "secretaria") return "/secretaria";
  return "/cliente";
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  let rol: Rol | undefined;
  if (user) {
    const { data: perfil, error: errorPerfil } = await supabase
      .from("perfiles")
      .select("rol, activo")
      .eq("id", user.id)
      .single();
    if (errorPerfil) {
      console.error("[proxy] error al leer perfil:", user.id, errorPerfil);
    }
    rol = perfil?.rol;
    // Cuenta suspendida: se cierra la sesión y se le manda al inicio de sesión
    if (perfil && perfil.activo === false && (pathname.startsWith("/docente") || pathname.startsWith("/secretaria") || pathname.startsWith("/admin") || pathname.startsWith("/mi-perfil"))) {
      await supabase.auth.signOut();
      const salida = NextResponse.redirect(new URL("/login", request.url));
      response.cookies.getAll().forEach((c) => salida.cookies.set(c));
      return salida;
    }
  }

  const rolRequerido = Object.entries(RUTAS_POR_ROL).find(([ruta]) =>
    pathname.startsWith(ruta)
  )?.[1];

  if (rolRequerido) {
    if (!user) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (!rol || ![rolRequerido].flat().includes(rol)) {
      return NextResponse.redirect(new URL(panelDeInicio(rol), request.url));
    }
  }

  if (RUTAS_AUTENTICADAS.some((ruta) => pathname.startsWith(ruta)) && !user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (RUTAS_SOLO_INVITADOS.some((ruta) => pathname.startsWith(ruta)) && user) {
    return NextResponse.redirect(new URL(panelDeInicio(rol), request.url));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
