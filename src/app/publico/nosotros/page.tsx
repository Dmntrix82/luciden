import { RESOLUCION_LUCIDEN } from "@/lib/contenido-config";
import type { Metadata } from "next";
import Image from "next/image";
import { CabeceraPagina } from "@/components/publico/CabeceraPagina";
import { CarruselEquipo } from "@/components/publico/CarruselEquipo";
import { Texto } from "@/components/publico/Texto";
import { BotonAgregarMiembro, LapizMiembro } from "@/components/publico/EdicionEquipo";
import { Revelar } from "@/components/publico/Revelar";
import { IconoEstrella, IconoLibro, IconoUsuarios } from "@/components/ui/IconosEducativos";
import { obtenerMapaContenido, textoDe } from "@/lib/contenido";
import { iniciales, obtenerEquipoPublico, type MiembroEquipo } from "@/lib/equipo-publico";
import { gradienteDe } from "@/lib/publico-util";

export const metadata: Metadata = { title: "Nosotros — Instituto LUCIDEN" };

function TarjetaPersona({ m, etiqueta }: { m: MiembroEquipo; etiqueta: string }) {
  return (
    <div className="tarjeta-elevada relative flex h-full flex-col items-center gap-5 rounded-3xl border border-white bg-white p-7 text-center shadow-xl shadow-azul-medio/10 sm:flex-row sm:text-left">
      {m.foto_url ? (
        <Image src={m.foto_url} alt={m.nombre} width={128} height={128} className="h-32 w-32 shrink-0 rounded-full object-cover ring-4 ring-sky-100" unoptimized />
      ) : (
        <span className={`grid h-32 w-32 shrink-0 place-items-center rounded-full bg-gradient-to-br text-4xl font-extrabold text-white shadow-lg ring-4 ring-sky-100 ${gradienteDe(m.nombre)}`}>
          {iniciales(m.nombre)}
        </span>
      )}
      <LapizMiembro m={m} />
      <div>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-amber-800">{etiqueta}</span>
        <h3 className="mt-2 text-xl font-extrabold text-azul-oscuro">{m.nombre}</h3>
        {m.especialidad && <p className="text-sm font-semibold text-azul-brillante">{m.especialidad}</p>}
        {m.biografia && <p className="mt-2 text-sm leading-relaxed text-gray-600">{m.biografia}</p>}
      </div>
    </div>
  );
}

export default async function PaginaNosotros() {
  const [mapa, equipo] = await Promise.all([obtenerMapaContenido(), obtenerEquipoPublico()]);
  const directora = equipo.find((m) => m.tipo === "directora");
  const secretaria = equipo.find((m) => m.tipo === "secretaria");
  const docentes = equipo.filter((m) => m.tipo === "docente");
  const logo = "/logo-luciden-web.webp";
  const valores = textoDe(mapa, "nosotros", "valores")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);

  return (
    <>
      <CabeceraPagina
        etiqueta="Quiénes somos"
        titulo="Nosotros"
        descripcion={<Texto mapa={mapa} seccion="nosotros" clave="descripcion" />}
        icono={<IconoUsuarios className="h-8 w-8" />}
      />

      {/* ===== LOGO + TEXTO ===== */}
      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid items-center gap-10 md:grid-cols-[minmax(0,320px)_1fr]">
          <Revelar>
            <div className="relative mx-auto h-64 w-64 sm:h-72 sm:w-72">
              <span className="absolute inset-0 rounded-full bg-gradient-to-br from-sky-300 to-amber-200 opacity-60 blur-2xl" />
              <Image src={logo} alt="Logo del Instituto LUCIDEN" fill className="relative rounded-full object-contain shadow-2xl ring-8 ring-white" unoptimized priority />
            </div>
          </Revelar>
          <Revelar retraso={120}>
            <p className="text-sm font-bold uppercase tracking-widest text-azul-brillante">Instituto LUCIDEN</p>
            <p className="text-sm font-semibold text-gray-600">{RESOLUCION_LUCIDEN}</p>
            <h2 className="mt-1 text-3xl font-extrabold text-azul-oscuro sm:text-4xl">¿Quiénes somos?</h2>
            <div className="mt-3 h-1.5 w-20 rounded-full bg-gradient-to-r from-amber-400 to-azul-brillante" />
            <Texto mapa={mapa} seccion="nosotros" clave="quienes_somos" as="p" className="mt-5 block text-base leading-relaxed text-gray-700" />
            <Texto mapa={mapa} seccion="nosotros" clave="texto" as="p" className="mt-3 block text-base leading-relaxed text-gray-700" />
            <Texto mapa={mapa} seccion="nosotros" clave="valores" as="div" className="mt-5">
              <ul className="flex flex-wrap gap-2">
                {valores.map((v) => (
                  <li key={v} className="rounded-full bg-sky-100 px-4 py-1.5 text-sm font-bold text-azul-medio">
                    {v}
                  </li>
                ))}
              </ul>
            </Texto>
          </Revelar>
        </div>
      </section>

      {/* ===== MISIÓN Y VISIÓN ===== */}
      <section className="mx-auto max-w-6xl px-4 pb-14">
        <div className="grid gap-6 md:grid-cols-2">
          <Revelar>
            <div className="tarjeta-elevada h-full rounded-3xl bg-gradient-to-br from-azul-brillante to-azul-oscuro p-8 text-white shadow-xl shadow-azul-medio/25">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/30">
                <IconoLibro className="h-7 w-7" />
              </span>
              <h2 className="mt-4 text-2xl font-extrabold">Misión</h2>
              <Texto mapa={mapa} seccion="nosotros" clave="mision" as="p" className="mt-2 block leading-relaxed text-white/90" />
            </div>
          </Revelar>
          <Revelar retraso={120}>
            <div className="tarjeta-elevada h-full rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 p-8 text-white shadow-xl shadow-orange-500/25">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/20 ring-1 ring-white/40">
                <IconoEstrella className="h-7 w-7" />
              </span>
              <h2 className="mt-4 text-2xl font-extrabold">Visión</h2>
              <Texto mapa={mapa} seccion="nosotros" clave="vision" as="p" className="mt-2 block leading-relaxed text-white/95" />
            </div>
          </Revelar>
        </div>
      </section>

      {/* ===== DIRECTORA Y SECRETARIA ===== */}
      {(directora || secretaria) && (
        <section className="bg-gradient-to-b from-sky-50 to-white py-14">
          <div className="mx-auto max-w-6xl px-4">
            <Revelar className="text-center">
              <p className="text-sm font-bold uppercase tracking-widest text-azul-brillante">Quienes te reciben</p>
              <h2 className="mt-1 text-3xl font-extrabold text-azul-oscuro sm:text-4xl">Dirección y secretaría</h2>
            </Revelar>
            <div className="mt-8 grid gap-6 lg:grid-cols-2">
              {directora && (
                <Revelar>
                  <TarjetaPersona m={directora} etiqueta="Directora" />
                </Revelar>
              )}
              {secretaria && (
                <Revelar retraso={120}>
                  <TarjetaPersona m={secretaria} etiqueta="Secretaria" />
                </Revelar>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ===== CARRUSEL DE DOCENTES ===== */}
      {docentes.length > 0 && (
        <section className="overflow-hidden pb-20 pt-14">
          <Revelar className="mx-auto max-w-6xl px-4 text-center">
            <p className="text-sm font-bold uppercase tracking-widest text-azul-brillante">Nuestro equipo</p>
            <h2 className="mt-1 text-3xl font-extrabold text-azul-oscuro sm:text-4xl">Docentes</h2>
            <p className="mx-auto mt-3 max-w-xl text-gray-600">
              Pasa el cursor sobre un docente para detener el carrusel y toca su ficha para conocerlo.
            </p>
          </Revelar>
          <div className="mt-4">
            <CarruselEquipo docentes={docentes} />
          </div>
          <BotonAgregarMiembro />
        </section>
      )}
    </>
  );
}
