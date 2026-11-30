import { IconoBirrete, IconoEstrella, IconoLapiz, IconoLibro, IconoReloj, IconoCalendario } from "@/components/ui/IconosEducativos";

const FLOTANTES = [
  { Icono: IconoLibro, estilo: "left-[6%] top-[14%] h-14 w-14 text-sky-200/60", rot: "-12deg", delay: "0s" },
  { Icono: IconoBirrete, estilo: "right-[8%] top-[10%] h-16 w-16 text-amber-200/60", rot: "10deg", delay: "-2s" },
  { Icono: IconoLapiz, estilo: "left-[12%] bottom-[16%] h-12 w-12 text-white/40", rot: "18deg", delay: "-4s" },
  { Icono: IconoEstrella, estilo: "right-[14%] bottom-[18%] h-14 w-14 text-amber-300/60", rot: "-8deg", delay: "-1s" },
  { Icono: IconoReloj, estilo: "left-[42%] top-[4%] h-10 w-10 text-white/30 hidden sm:block", rot: "6deg", delay: "-3s" },
  { Icono: IconoCalendario, estilo: "right-[30%] bottom-[5%] h-11 w-11 text-sky-200/50 hidden sm:block", rot: "-14deg", delay: "-5s" },
];

/** Fondo azul con manchas de luz y símbolos escolares flotando (solo CSS, muy liviano). */
export function FondoAuth() {
  return (
    <div aria-hidden className="hero-fondo pointer-events-none absolute inset-0 overflow-hidden">
      <div className="hero-puntos absolute inset-0 opacity-70" />
      <div className="mancha -left-24 top-1/3 h-72 w-72 bg-sky-400" />
      <div className="mancha -right-20 -top-16 h-72 w-72 bg-amber-300" style={{ animationDelay: "-6s" }} />
      <div className="mancha bottom-[-6rem] left-1/3 h-80 w-80 bg-indigo-500" style={{ animationDelay: "-10s" }} />
      {FLOTANTES.map(({ Icono, estilo, rot, delay }, i) => (
        <span key={i} className={`flotante absolute ${estilo}`} style={{ ["--rot" as string]: rot, animationDelay: delay }}>
          <Icono className="h-full w-full" />
        </span>
      ))}
    </div>
  );
}
