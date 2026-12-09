import { RESOLUCION_LUCIDEN } from "@/lib/contenido-config";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Revelar } from "@/components/publico/Revelar";
import { ContadorAnimado } from "@/components/publico/ContadorAnimado";
import { CarruselCursos } from "@/components/publico/CarruselCursos";
import { Texto } from "@/components/publico/Texto";
import { clasesBoton } from "@/components/ui/Boton";
import {
  IconoBirrete,
  IconoEstrella,
  IconoFlecha,
  IconoLapiz,
  IconoLibro,
  IconoSello,
  IconoUsuarios,
  IconoWhatsApp,
} from "@/components/ui/IconosEducativos";
import { obtenerMapaContenido, textoDe, imagenDe, datoVisible } from "@/lib/contenido";
import { obtenerCursosPublicos } from "@/lib/cursos-publico";
import { obtenerEquipoPublico } from "@/lib/equipo-publico";
import { whatsappInstituto } from "@/lib/publico-util";

export const metadata: Metadata = { title: "Instituto LUCIDEN — Educación con Excelencia" };

const ICONOS_CONFIANZA = [IconoSello, IconoBirrete, IconoUsuarios, IconoEstrella];
const COLORES_CONFIANZA = [
  "from-amber-300 to-orange-500",
  "from-sky-400 to-azul-brillante",
  "from-emerald-300 to-teal-500",
  "from-pink-300 to-rose-500",
];

export default async function PaginaInicio() {
  const [mapa, cursos, equipo] = await Promise.all([obtenerMapaContenido(), obtenerCursosPublicos(), obtenerEquipoPublico()]);

  const imagenHero = imagenDe(mapa, "hero", "imagen_fondo");
  const whatsapp = datoVisible(mapa, "contacto", "whatsapp");
  const enlaceWa = whatsappInstituto(whatsapp, "Hola, quisiera información sobre los cursos del Instituto LUCIDEN.");
  const numDocentes = equipo.filter((m) => m.tipo === "docente").length;

  const numero = (clave: string, auto: number) => {
    const guardado = textoDe(mapa, "inicio", clave);
    return guardado !== "" && Number.isFinite(Number(guardado)) ? Number(guardado) : auto;
  };
  const cifras = [
    { clave: "cifra_anos", valor: numero("cifra_anos", 12), sufijo: "+", color: "text-amber-300" },
    { clave: "cifra_cursos", valor: numero("cifra_cursos", cursos.length), sufijo: "", color: "text-sky-300" },
    { clave: "cifra_certificados", valor: numero("cifra_certificados", 1500), sufijo: "+", color: "text-emerald-300" },
    { clave: "cifra_docentes", valor: numero("cifra_docentes", numDocentes), sufijo: "", color: "text-pink-300" },
  ];
  const confianza = [1, 2, 3, 4];

  return (
    <>
      {/* ===== HERO ===== */}
      <section
        className="hero-fondo relative overflow-hidden text-white"
        style={imagenHero ? { backgroundImage: `url(${imagenHero})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
      >
        {imagenHero && <div className="absolute inset-0 bg-azul-oscuro/75" />}
        <div className="mancha -left-24 -top-24 h-96 w-96 bg-sky-400" />
        <div className="mancha -right-20 top-10 h-80 w-80 bg-amber-300/70 [animation-delay:-5s]" />
        <div className="mancha bottom-0 left-1/3 h-72 w-72 bg-indigo-500 [animation-delay:-9s]" />
        <div className="hero-puntos pointer-events-none absolute inset-0" />

        <div className="pointer-events-none absolute inset-0 hidden sm:block" aria-hidden="true">
          <IconoLibro className="flotante absolute left-[8%] top-[24%] h-12 w-12 text-white/35 [--rot:-10deg]" />
          <IconoBirrete className="flotante absolute right-[10%] top-[18%] h-14 w-14 text-amber-300/70 [--rot:8deg] [animation-delay:-2s]" />
          <IconoLapiz className="flotante absolute bottom-[26%] left-[14%] h-10 w-10 text-amber-200/60 [--rot:12deg] [animation-delay:-4s]" />
          <IconoEstrella className="flotante absolute bottom-[30%] right-[14%] h-10 w-10 text-white/40 [--rot:-6deg] [animation-delay:-1s]" />
        </div>

        <div className="relative mx-auto max-w-3xl px-4 pb-32 pt-16 text-center sm:pt-20">
          <div className="entrada relative mx-auto mb-6 h-28 w-28">
            <span className="absolute inset-0 rounded-full bg-white/25 blur-xl" />
            <Image src="/logo-luciden-web.webp" alt="Instituto LUCIDEN" width={112} height={112} className="relative rounded-full shadow-2xl ring-4 ring-white/30" unoptimized priority />
          </div>
          <h1 className="entrada text-4xl font-extrabold tracking-tight [animation-delay:120ms] sm:text-6xl">
            <Texto mapa={mapa} seccion="hero" clave="titulo" className="texto-brillo" />
          </h1>
          <Texto mapa={mapa} seccion="hero" clave="subtitulo" as="p" className="entrada mt-4 text-lg text-white/90 [animation-delay:240ms] sm:text-2xl" />
          <p className="entrada mt-3 inline-block rounded-full bg-white/15 px-4 py-1.5 text-sm font-bold text-amber-200 ring-1 ring-white/30 [animation-delay:300ms] sm:text-base">{RESOLUCION_LUCIDEN}</p>
          <div className="entrada mt-9 flex flex-col items-center justify-center gap-3 [animation-delay:360ms] sm:flex-row">
            <Link href="/publico/cursos" className={clasesBoton("acento", "px-7 py-3.5 text-base")}>
              Ver cursos <IconoFlecha />
            </Link>
            {enlaceWa ? (
              <a href={enlaceWa} target="_blank" rel="noopener noreferrer" className={clasesBoton("claro", "px-7 py-3.5 text-base")}>
                <IconoWhatsApp className="h-5 w-5" /> Consultar por WhatsApp
              </a>
            ) : (
              <Link href="/publico/contacto" className={clasesBoton("claro", "px-7 py-3.5 text-base")}>
                Contáctanos
              </Link>
            )}
          </div>
        </div>

        <svg className="absolute inset-x-0 bottom-0 block w-full text-white" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true">
          <path fill="currentColor" d="M0 50c240 50 480 50 720 20s480-50 720-10v30H0Z" />
        </svg>
      </section>

      {/* ===== CIFRAS ===== */}
      <section className="mx-auto -mt-2 max-w-6xl px-4 pb-4">
        <div className="hero-fondo relative overflow-hidden rounded-3xl p-6 shadow-2xl shadow-azul-medio/30 sm:p-8">
          <div className="hero-puntos pointer-events-none absolute inset-0" />
          <div className="relative grid grid-cols-2 gap-6 text-center text-white lg:grid-cols-4">
            {cifras.map((c) => (
              <div key={c.clave}>
                <Texto mapa={mapa} seccion="inicio" clave={c.clave} as="p" className={`text-4xl font-extrabold sm:text-5xl ${c.color}`}>
                  <ContadorAnimado valor={c.valor} sufijo={c.sufijo} />
                </Texto>
                <Texto mapa={mapa} seccion="inicio" clave={`${c.clave}_texto`} as="p" className="mt-1 text-sm font-semibold text-white/80" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== CONFIANZA ===== */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <Revelar className="text-center">
          <Texto mapa={mapa} seccion="inicio" clave="confianza_etiqueta" as="p" className="text-sm font-bold uppercase tracking-widest text-azul-brillante" />
          <Texto mapa={mapa} seccion="inicio" clave="confianza_titulo" as="h2" className="mt-1 text-3xl font-extrabold text-azul-oscuro sm:text-4xl" />
          <Texto mapa={mapa} seccion="inicio" clave="confianza_subtitulo" as="p" className="mx-auto mt-3 max-w-2xl text-gray-600" />
        </Revelar>
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {confianza.map((n, i) => {
            const Icono = ICONOS_CONFIANZA[i % ICONOS_CONFIANZA.length];
            return (
              <Revelar key={n} retraso={i * 90}>
                <div className="tarjeta-elevada h-full rounded-2xl border border-azul-medio/10 bg-white p-6 shadow-lg shadow-azul-medio/10">
                  <span className={`grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br ${COLORES_CONFIANZA[i % 4]} text-white shadow-lg`}>
                    <Icono className="h-7 w-7" />
                  </span>
                  <Texto mapa={mapa} seccion="inicio" clave={`confianza_${n}_titulo`} as="h3" className="mt-4 block font-bold text-azul-oscuro" />
                  <Texto mapa={mapa} seccion="inicio" clave={`confianza_${n}_texto`} as="p" className="mt-1.5 text-sm leading-relaxed text-gray-600" />
                </div>
              </Revelar>
            );
          })}
        </div>
      </section>

      {/* ===== CERTIFICADO ===== */}
      <section className="px-4 pb-16">
        <Revelar>
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 overflow-hidden rounded-3xl bg-gradient-to-r from-amber-100 via-amber-50 to-white p-8 shadow-xl shadow-amber-500/15 ring-1 ring-amber-200 sm:flex-row">
            <span className="grid h-24 w-24 shrink-0 place-items-center rounded-full bg-gradient-to-br from-amber-300 to-orange-500 text-white shadow-xl shadow-orange-500/40">
              <IconoSello className="h-12 w-12" />
            </span>
            <div className="text-center sm:text-left">
              <Texto mapa={mapa} seccion="inicio" clave="certificado_etiqueta" as="p" className="text-sm font-bold uppercase tracking-widest text-amber-700" />
              <Texto mapa={mapa} seccion="inicio" clave="certificado_titulo" as="h2" className="mt-1 block text-2xl font-extrabold text-azul-oscuro sm:text-3xl" />
              <Texto mapa={mapa} seccion="inicio" clave="certificado_texto" as="p" className="mt-2 max-w-2xl text-gray-700" />
            </div>
          </div>
        </Revelar>
      </section>

      {/* ===== CURSOS DESTACADOS ===== */}
      <section className="bg-gradient-to-b from-sky-50 to-white py-16">
        <div className="mx-auto max-w-6xl px-4">
          <Revelar className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Texto mapa={mapa} seccion="inicio" clave="destacados_etiqueta" as="p" className="text-sm font-bold uppercase tracking-widest text-azul-brillante" />
              <Texto mapa={mapa} seccion="inicio" clave="destacados_titulo" as="h2" className="mt-1 block text-3xl font-extrabold text-azul-oscuro sm:text-4xl" />
            </div>
            <Link href="/publico/cursos" className="inline-flex items-center gap-1.5 font-bold text-azul-brillante hover:underline">
              Ver todos los cursos <IconoFlecha />
            </Link>
          </Revelar>
        </div>
        <div className="mt-4">
          <CarruselCursos cursos={cursos} whatsapp={whatsapp} />
        </div>
      </section>

      {/* ===== LLAMADA FINAL ===== */}
      <section className="px-4 py-16">
        <Revelar>
          <div className="hero-fondo relative mx-auto max-w-6xl overflow-hidden rounded-3xl px-6 py-14 text-center text-white shadow-2xl shadow-azul-medio/30">
            <div className="mancha -right-10 -top-16 h-64 w-64 bg-amber-300/60" />
            <div className="hero-puntos pointer-events-none absolute inset-0" />
            <div className="relative">
              <Texto mapa={mapa} seccion="inicio" clave="cta_titulo" as="h2" className="block text-3xl font-extrabold sm:text-4xl" />
              <Texto mapa={mapa} seccion="inicio" clave="cta_texto" as="p" className="mx-auto mt-3 block max-w-xl text-white/85" />
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link href="/publico/contacto" className={clasesBoton("acento", "px-7 py-3.5 text-base")}>
                  Cómo contactarnos <IconoFlecha />
                </Link>
                <Link href="/publico/nosotros" className={clasesBoton("claro", "px-7 py-3.5 text-base")}>
                  Conocer al equipo
                </Link>
              </div>
            </div>
          </div>
        </Revelar>
      </section>
    </>
  );
}
