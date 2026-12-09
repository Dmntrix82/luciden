import type { Metadata } from "next";
import { CabeceraPagina } from "@/components/publico/CabeceraPagina";
import { RedesSociales } from "@/components/publico/RedesSociales";
import { Revelar } from "@/components/publico/Revelar";
import { Texto } from "@/components/publico/Texto";
import { BloqueEditable, type CampoEditor } from "@/components/publico/EdicionSitio";
import {
  IconoBolsa,
  IconoFacebook,
  IconoInstagram,
  IconoReloj,
  IconoSobre,
  IconoTelefono,
  IconoTikTok,
  IconoUbicacion,
  IconoWhatsApp,
} from "@/components/ui/IconosEducativos";
import { campoEditable } from "@/lib/contenido-config";
import { obtenerMapaContenido, textoDe, visibleDe } from "@/lib/contenido";
import { enlaceWhatsApp } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Contacto — Instituto LUCIDEN" };

/** Ficha de edición de un dato de contacto: valor actual y texto original (para «volver al original»). */
function campo(mapa: Record<string, Record<string, string>>, clave: string): CampoEditor {
  const c = campoEditable("contacto", clave)!;
  const guardado = mapa["contacto"]?.[clave] ?? "";
  return { clave, etiqueta: c.etiqueta, valor: guardado, tipo: c.tipo, multilinea: c.multilinea, original: c.porDefecto };
}

export default async function PaginaContacto() {
  const mapa = await obtenerMapaContenido();
  const v = (clave: string) => textoDe(mapa, "contacto", clave);
  const on = (clave: string) => visibleDe(mapa, "contacto", clave);

  const direccion = v("direccion");
  const telefono = v("telefono");
  const whatsapp = v("whatsapp");
  const email = v("email");
  const horario = v("horario");
  const catalogo = v("catalogo");
  const mapaEnlace = v("mapa_enlace");
  const ubicacion = v("mapa_ubicacion") || direccion;
  const soloNumeros = telefono.replace(/[^\d+]/g, "");

  const botones = [
    {
      clave: "whatsapp",
      titulo: "WhatsApp",
      texto: whatsapp,
      href: whatsapp ? enlaceWhatsApp(whatsapp, "Hola, quisiera información sobre el Instituto LUCIDEN.") : null,
      Icono: IconoWhatsApp,
      fondo: "from-[#25D366] to-emerald-600",
      sombra: "shadow-emerald-500/30",
    },
    {
      clave: "catalogo",
      titulo: "Catálogo de cursos",
      texto: "Mira los cursos y precios en WhatsApp",
      href: catalogo || null,
      Icono: IconoBolsa,
      fondo: "from-teal-400 to-emerald-700",
      sombra: "shadow-teal-600/30",
    },
    {
      clave: "telefono",
      titulo: "Llámanos",
      texto: telefono,
      href: soloNumeros ? `tel:${soloNumeros.length === 8 ? `+591${soloNumeros}` : soloNumeros}` : null,
      Icono: IconoTelefono,
      fondo: "from-sky-400 to-azul-brillante",
      sombra: "shadow-azul-brillante/30",
    },
    {
      clave: "email",
      titulo: "Correo",
      texto: email,
      href: email ? `mailto:${email}` : null,
      Icono: IconoSobre,
      fondo: "from-violet-400 to-indigo-600",
      sombra: "shadow-indigo-500/30",
    },
    {
      clave: "facebook",
      titulo: "Facebook",
      texto: "Síguenos",
      href: v("facebook") || null,
      Icono: IconoFacebook,
      fondo: "from-[#1877F2] to-blue-700",
      sombra: "shadow-blue-600/30",
    },
    {
      clave: "instagram",
      titulo: "Instagram",
      texto: "Mira nuestras fotos",
      href: v("instagram") || null,
      Icono: IconoInstagram,
      fondo: "from-fuchsia-500 via-pink-500 to-orange-400",
      sombra: "shadow-pink-500/30",
    },
    {
      clave: "tiktok",
      titulo: "TikTok",
      texto: "Nuestros videos",
      href: v("tiktok") || null,
      Icono: IconoTikTok,
      fondo: "from-slate-700 to-black",
      sombra: "shadow-slate-900/30",
    },
  ];

  const mapaVisible = on("mapa_enlace") && !!ubicacion;

  return (
    <>
      <CabeceraPagina
        etiqueta="Estamos para ayudarte"
        titulo="Contacto"
        descripcion={<Texto mapa={mapa} seccion="contacto" clave="descripcion" />}
        icono={<IconoWhatsApp className="h-8 w-8" />}
      />

      <section className="mx-auto max-w-6xl px-4 pb-6 pt-8">
        {/* Los datos que no existen no dejan huecos y la última fila queda centrada */}
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-7 [&>*]:w-full sm:[&>*]:w-[calc(50%-0.625rem)] lg:[&>*]:w-[calc(33.333%-0.85rem)] [&>*:empty]:hidden">
          {botones.map(({ clave, titulo, texto, href, Icono, fondo, sombra }, i) => (
            <Revelar key={clave} retraso={i * 70}>
              <BloqueEditable seccion="contacto" clave={clave} titulo={titulo} campos={[campo(mapa, clave)]} visible={on(clave)} tieneDato={!!href}>
                <a
                  href={href ?? "#"}
                  target={href?.startsWith("http") ? "_blank" : undefined}
                  rel="noopener noreferrer"
                  className={`tarjeta-elevada group flex items-center gap-4 rounded-2xl bg-gradient-to-br p-5 text-white shadow-xl ${fondo} ${sombra}`}
                >
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/20 ring-1 ring-white/30 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                    <Icono className="h-7 w-7" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-lg font-extrabold">{titulo}</span>
                    <span className="block truncate text-sm text-white/90">{texto}</span>
                  </span>
                </a>
              </BloqueEditable>
            </Revelar>
          ))}
        </div>
      </section>

      {/* ===== UBICACIÓN ===== */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-7 lg:grid-cols-[1fr_1.6fr]">
          <div className="flex flex-col gap-7 [&>*:empty]:hidden">
            <Revelar>
              <BloqueEditable seccion="contacto" clave="direccion" titulo="Dirección" campos={[campo(mapa, "direccion")]} visible={on("direccion")} tieneDato={!!direccion}>
                <div className="flex items-start gap-4 rounded-2xl border border-white bg-white p-5 shadow-lg shadow-azul-medio/10">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-sky-400 to-azul-brillante text-white shadow-lg">
                    <IconoUbicacion className="h-6 w-6" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-gray-500">Dónde estamos</p>
                    <p className="font-semibold text-azul-oscuro">{direccion}</p>
                  </div>
                </div>
              </BloqueEditable>
            </Revelar>

            <Revelar retraso={100}>
              <BloqueEditable seccion="contacto" clave="horario" titulo="Horario de atención" campos={[campo(mapa, "horario")]} visible={on("horario")} tieneDato={!!horario}>
                <div className="flex items-start gap-4 rounded-2xl border border-white bg-white p-5 shadow-lg shadow-azul-medio/10">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-white shadow-lg">
                    <IconoReloj className="h-6 w-6" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-gray-500">Horario de atención</p>
                    <p className="whitespace-pre-line font-semibold text-azul-oscuro">{horario}</p>
                  </div>
                </div>
              </BloqueEditable>
            </Revelar>

            <Revelar retraso={200}>
              <BloqueEditable
                seccion="contacto"
                clave="mapa_enlace"
                titulo="Mapa y «Cómo llegar»"
                campos={[campo(mapa, "mapa_enlace"), campo(mapa, "mapa_ubicacion")]}
                visible={on("mapa_enlace")}
                tieneDato={!!(mapaEnlace || ubicacion)}
              >
                <a
                  href={mapaEnlace || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ubicacion)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-5 py-3 font-bold text-azul-oscuro shadow-lg shadow-amber-400/30 transition-all hover:-translate-y-0.5 active:scale-95"
                >
                  <IconoUbicacion className="h-5 w-5" /> Cómo llegar (Google Maps)
                </a>
              </BloqueEditable>
            </Revelar>

            <Revelar retraso={250}>
              <p className="mb-2 text-sm font-bold text-gray-500">Síguenos en redes</p>
              <RedesSociales mapa={mapa} />
            </Revelar>
          </div>

          {mapaVisible && (
            <Revelar retraso={120}>
              <div className="h-full min-h-80 overflow-hidden rounded-3xl border-4 border-white shadow-xl shadow-azul-medio/15">
                <iframe
                  title="Ubicación del instituto en Google Maps"
                  src={`https://www.google.com/maps?q=${encodeURIComponent(ubicacion)}&z=17&output=embed`}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="h-full min-h-80 w-full border-0"
                />
              </div>
            </Revelar>
          )}
        </div>
      </section>
    </>
  );
}
