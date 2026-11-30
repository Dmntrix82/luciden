import type { ReactNode } from "react";

/** Banner de título para las páginas internas del sitio público. */
export function CabeceraPagina({ etiqueta, titulo, descripcion, icono }: { etiqueta: string; titulo: string; descripcion?: ReactNode; icono?: ReactNode }) {
  return (
    <section className="hero-fondo relative overflow-hidden text-white">
      <div className="mancha -left-24 -top-24 h-80 w-80 bg-sky-400" />
      <div className="mancha -right-20 top-0 h-72 w-72 bg-amber-300/60 [animation-delay:-6s]" />
      <div className="hero-puntos pointer-events-none absolute inset-0" />
      <div className="relative mx-auto max-w-4xl px-4 pb-24 pt-14 text-center">
        {icono && <div className="entrada mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur">{icono}</div>}
        <p className="entrada text-sm font-bold uppercase tracking-[0.25em] text-amber-300">{etiqueta}</p>
        <h1 className="entrada mt-2 text-4xl font-extrabold tracking-tight [animation-delay:100ms] sm:text-5xl">{titulo}</h1>
        {descripcion && <div className="entrada mx-auto mt-4 max-w-2xl text-lg text-white/85 [animation-delay:200ms]">{descripcion}</div>}
      </div>
      <svg className="absolute inset-x-0 bottom-0 block w-full text-white" viewBox="0 0 1440 70" preserveAspectRatio="none" aria-hidden="true">
        <path fill="currentColor" d="M0 40c240 40 480 40 720 15s480-40 720-5v20H0Z" />
      </svg>
    </section>
  );
}
