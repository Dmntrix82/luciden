import type { Metadata } from "next";
import Link from "next/link";
import { TituloPagina } from "@/components/panel/Piezas";
import { IconoGlobo, IconoLapiz, IconoLibro, IconoEstrella } from "@/components/ui/IconosEducativos";

export const metadata: Metadata = { title: "Sitio web — Dirección" };

const TARJETAS = [
  { href: "/admin-contenido/textos", titulo: "Textos", desc: "Títulos y descripciones de la página", Icono: IconoLapiz, color: "from-sky-400 to-azul-brillante" },
  { href: "/admin-contenido/imagenes", titulo: "Imágenes", desc: "Logo y portada", Icono: IconoGlobo, color: "from-emerald-300 to-teal-500" },
  { href: "/admin-contenido/tipografia", titulo: "Colores y letra", desc: "Paleta y fuentes", Icono: IconoEstrella, color: "from-amber-300 to-orange-500" },
  { href: "/admin-contenido/cursos", titulo: "Afiches de cursos", desc: "Imagen de cada curso", Icono: IconoLibro, color: "from-violet-400 to-indigo-600" },
];

export default function PaginaSitio() {
  return (
    <div>
      <TituloPagina titulo="Sitio web" descripcion="Cambia lo que ven los visitantes en la página pública." />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {TARJETAS.map(({ href, titulo, desc, Icono, color }, i) => (
          <Link
            key={href}
            href={href}
            className="entrada tarjeta-elevada flex items-center gap-4 rounded-2xl border border-white bg-white p-6 shadow-lg shadow-azul-medio/10"
            style={{ animationDelay: `${i * 70}ms` }}
          >
            <span className={`grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br ${color} text-white shadow-lg`}>
              <Icono className="h-7 w-7" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-azul-oscuro">{titulo}</h2>
              <p className="text-sm text-gray-500">{desc}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
