import type { Metadata } from "next";
import { CabeceraPagina } from "@/components/publico/CabeceraPagina";
import { RedesSociales } from "@/components/publico/RedesSociales";
import { Revelar } from "@/components/publico/Revelar";
import {
  IconoFacebook,
  IconoInstagram,
  IconoReloj,
  IconoSobre,
  IconoTelefono,
  IconoTikTok,
  IconoUbicacion,
  IconoWhatsApp,
} from "@/components/ui/IconosEducativos";
import { obtenerMapaContenido, textoDe } from "@/lib/contenido";
import { enlaceWhatsApp } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Contacto — Instituto LUCIDEN" };

export default async function PaginaContacto() {
  const mapa = await obtenerMapaContenido();
  const direccion = textoDe(mapa, "contacto", "direccion");
  const telefono = textoDe(mapa, "contacto", "telefono");
  const whatsapp = textoDe(mapa, "contacto", "whatsapp");
  const email = textoDe(mapa, "contacto", "email");
  const horario = textoDe(mapa, "contacto", "horario");
  const facebook = textoDe(mapa, "contacto", "facebook");
  const instagram = textoDe(mapa, "contacto", "instagram");
  const tiktok = textoDe(mapa, "contacto", "tiktok");

  const enlaceWa = whatsapp ? enlaceWhatsApp(whatsapp, "Hola, quisiera información sobre el Instituto LUCIDEN.") : null;
  const soloNumeros = telefono.replace(/[^\d+]/g, "");

  const botones = [
    { href: enlaceWa, Icono: IconoWhatsApp, titulo: "WhatsApp", texto: whatsapp, fondo: "from-[#25D366] to-emerald-600", sombra: "shadow-emerald-500/30" },
    { href: soloNumeros ? `tel:${soloNumeros}` : null, Icono: IconoTelefono, titulo: "Llámanos", texto: telefono, fondo: "from-sky-400 to-azul-brillante", sombra: "shadow-azul-brillante/30" },
    { href: email ? `mailto:${email}` : null, Icono: IconoSobre, titulo: "Correo", texto: email, fondo: "from-violet-400 to-indigo-600", sombra: "shadow-indigo-500/30" },
    { href: facebook || null, Icono: IconoFacebook, titulo: "Facebook", texto: "Síguenos", fondo: "from-[#1877F2] to-blue-700", sombra: "shadow-blue-600/30" },
    { href: instagram || null, Icono: IconoInstagram, titulo: "Instagram", texto: "Mira nuestras fotos", fondo: "from-fuchsia-500 via-pink-500 to-orange-400", sombra: "shadow-pink-500/30" },
    { href: tiktok || null, Icono: IconoTikTok, titulo: "TikTok", texto: "Nuestros videos", fondo: "from-slate-700 to-black", sombra: "shadow-slate-900/30" },
  ].filter((b) => b.href);

  return (
    <>
      <CabeceraPagina
        etiqueta="Estamos para ayudarte"
        titulo="Contacto"
        descripcion="No necesitas registrarte: escríbenos, llámanos o visítanos y te orientamos para elegir el curso ideal."
        icono={<IconoWhatsApp className="h-8 w-8" />}
      />

      <section className="mx-auto max-w-6xl px-4 pb-6 pt-6">
        {botones.length === 0 ? (
          <p className="rounded-2xl bg-sky-50 p-8 text-center text-gray-500">Información de contacto próximamente.</p>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {botones.map(({ href, Icono, titulo, texto, fondo, sombra }, i) => (
              <Revelar key={titulo} retraso={i * 70}>
                <a
                  href={href!}
                  target={href!.startsWith("http") ? "_blank" : undefined}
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
              </Revelar>
            ))}
          </div>
        )}
      </section>

      {/* ===== UBICACIÓN ===== */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
          <div className="flex flex-col gap-4">
            {[
              { Icono: IconoUbicacion, titulo: "Dónde estamos", valor: direccion, color: "from-sky-400 to-azul-brillante" },
              { Icono: IconoReloj, titulo: "Horario de atención", valor: horario, color: "from-amber-300 to-orange-500" },
            ]
              .filter((d) => d.valor)
              .map(({ Icono, titulo, valor, color }, i) => (
                <Revelar key={titulo} retraso={i * 100}>
                  <div className="flex items-start gap-4 rounded-2xl border border-white bg-white p-5 shadow-lg shadow-azul-medio/10">
                    <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${color} text-white shadow-lg`}>
                      <Icono className="h-6 w-6" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-gray-500">{titulo}</p>
                      <p className="font-semibold text-azul-oscuro">{valor}</p>
                    </div>
                  </div>
                </Revelar>
              ))}
            {direccion && (
              <Revelar retraso={200}>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-5 py-3 font-bold text-azul-oscuro shadow-lg shadow-amber-400/30 transition-all hover:-translate-y-0.5 active:scale-95"
                >
                  <IconoUbicacion className="h-5 w-5" /> Cómo llegar (Google Maps)
                </a>
              </Revelar>
            )}
            <Revelar retraso={250}>
              <p className="mb-2 text-sm font-bold text-gray-500">Síguenos en redes</p>
              <RedesSociales mapa={mapa} />
            </Revelar>
          </div>

          {direccion && (
            <Revelar retraso={120}>
              <div className="h-full min-h-80 overflow-hidden rounded-3xl border-4 border-white shadow-xl shadow-azul-medio/15">
                <iframe
                  title="Ubicación del instituto en Google Maps"
                  src={`https://www.google.com/maps?q=${encodeURIComponent(direccion)}&output=embed`}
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
