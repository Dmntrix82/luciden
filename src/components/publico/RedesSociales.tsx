import type { MapaContenido } from "@/lib/contenido";
import { datoVisible } from "@/lib/contenido";
import { IconoFacebook, IconoInstagram, IconoTikTok, IconoWhatsApp } from "@/components/ui/IconosEducativos";
import { enlaceWhatsApp } from "@/lib/whatsapp";

/** Botones circulares a las redes del instituto. Solo aparecen las que tienen enlace. */
export function RedesSociales({ mapa, oscuro = false }: { mapa: MapaContenido; oscuro?: boolean }) {
  const wa = datoVisible(mapa, "contacto", "whatsapp");
  const redes = [
    { nombre: "WhatsApp", href: wa ? enlaceWhatsApp(wa, "Hola, quisiera información sobre el Instituto LUCIDEN.") : null, Icono: IconoWhatsApp, color: "hover:bg-[#25D366]" },
    { nombre: "Facebook", href: datoVisible(mapa, "contacto", "facebook"), Icono: IconoFacebook, color: "hover:bg-[#1877F2]" },
    { nombre: "Instagram", href: datoVisible(mapa, "contacto", "instagram"), Icono: IconoInstagram, color: "hover:bg-gradient-to-br hover:from-fuchsia-500 hover:to-orange-400" },
    { nombre: "TikTok", href: datoVisible(mapa, "contacto", "tiktok"), Icono: IconoTikTok, color: "hover:bg-black" },
  ].filter((r) => r.href);

  return (
    <div className="flex gap-3">
      {redes.map(({ nombre, href, Icono, color }) => (
        <a
          key={nombre}
          href={href!}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={nombre}
          title={nombre}
          className={`grid h-11 w-11 place-items-center rounded-full transition-all duration-200 hover:-translate-y-1 hover:text-white hover:shadow-lg active:scale-95 ${color} ${
            oscuro ? "bg-white/15 text-white" : "bg-azul-medio/10 text-azul-medio"
          }`}
        >
          <Icono className="h-5 w-5" />
        </a>
      ))}
    </div>
  );
}
