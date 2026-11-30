import type { CSSProperties } from "react";

export type EstadoOso = "idle" | "email" | "password" | "peek" | "loading" | "error" | "success";

const TINTA = "#0b1f5c";

/**
 * Oso polar animado hecho solo con SVG + CSS (ver globals.css, sección "Oso polar").
 * No descarga imágenes ni librerías: pesa unos 3 KB y funciona igual con internet lento.
 * `mirada` es hacia dónde mira (en unidades del dibujo): el formulario la calcula a partir de
 * la posición real del campo donde se escribe, así el oso siempre mira ahí.
 */
export interface Mirada {
  x: number;
  y: number;
  inclina: number;
}

export function OsoPolar({
  estado,
  mirada = { x: 0, y: 0, inclina: 0 },
  className = "",
  style,
}: {
  estado: EstadoOso;
  mirada?: Mirada;
  className?: string;
  style?: CSSProperties;
}) {
  const estilo = {
    "--mx": `${mirada.x.toFixed(2)}px`,
    "--my": `${mirada.y.toFixed(2)}px`,
    "--inclina": `${mirada.inclina.toFixed(2)}deg`,
  } as CSSProperties;

  const trazo = { stroke: TINTA, strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" } as const;

  return (
    <svg
      viewBox="0 0 200 200"
      className={`oso ${className}`}
      data-estado={estado}
      style={{ ...estilo, ...style }}
      role="img"
      aria-label="Oso polar mascota de LUCIDEN"
    >
      {/* Cuerpo */}
      <g className="oso-cuerpo">
        <ellipse cx="100" cy="188" rx="72" ry="46" fill="#fff" {...trazo} />

        {/* Cabeza */}
        <g className="oso-cabeza">
          <circle cx="48" cy="44" r="19" fill="#fff" {...trazo} />
          <circle cx="48" cy="46" r="9" fill="#bcd9f5" />
          <circle cx="152" cy="44" r="19" fill="#fff" {...trazo} />
          <circle cx="152" cy="46" r="9" fill="#bcd9f5" />
          <ellipse cx="100" cy="88" rx="72" ry="62" fill="#fff" {...trazo} />

          <g className="oso-mejillas">
            <circle cx="46" cy="102" r="9" fill="#ffb3c1" />
            <circle cx="154" cy="102" r="9" fill="#ffb3c1" />
          </g>

          {/* Hocico */}
          <ellipse cx="100" cy="105" rx="30" ry="22" fill="#f1f7ff" {...trazo} />
          <ellipse cx="100" cy="94" rx="10" ry="6.5" fill={TINTA} />
          <path d="M100 100 V107" fill="none" {...trazo} strokeWidth={2.5} />
          <g className="oso-boca">
            <path className="boca-normal" d="M89 108 Q100 118 111 108" fill="none" {...trazo} strokeWidth={2.5} />
            <path className="boca-triste" d="M91 117 Q100 107 109 117" fill="none" {...trazo} strokeWidth={2.5} />
            <g className="boca-feliz">
              <path d="M86 107 Q100 134 114 107 Z" fill="#c1121f" {...trazo} strokeWidth={2.5} />
              <ellipse cx="100" cy="121" rx="7" ry="4" fill="#ff8fa3" />
            </g>
          </g>

          {/* Ojos */}
          <g className="oso-ojos">
            <g className="oso-ojo izq">
              <circle cx="68" cy="80" r="7.5" fill={TINTA} />
              <circle cx="66" cy="77.5" r="2.4" fill="#fff" />
            </g>
            <g className="oso-ojo der">
              <circle cx="132" cy="80" r="7.5" fill={TINTA} />
              <circle cx="130" cy="77.5" r="2.4" fill="#fff" />
            </g>
          </g>
          <g className="oso-felices" fill="none" {...trazo} strokeWidth={4}>
            <path d="M58 84 Q68 70 78 84" />
            <path d="M122 84 Q132 70 142 84" />
          </g>

          {/* Cejas */}
          <path className="oso-ceja izq" d="M56 63 L80 63" fill="none" {...trazo} strokeWidth={4} />
          <path className="oso-ceja der" d="M120 63 L144 63" fill="none" {...trazo} strokeWidth={4} />
        </g>

        {/* Bufanda roja */}
        <path d="M112 152 H140 V182 a10 10 0 0 1 -10 10 h-8 a10 10 0 0 1 -10 -10 Z" fill="#c1121f" {...trazo} />
        <rect x="42" y="140" width="116" height="24" rx="12" fill="#e63946" {...trazo} />
        <path d="M60 148 H140 M60 156 H140" stroke="#ffb3b9" strokeWidth="2" strokeLinecap="round" opacity="0.8" />

        {/* Patas */}
        <g className="oso-pata izq">
          <ellipse cx="64" cy="172" rx="21" ry="26" fill="#fff" {...trazo} />
          <path d="M57 152 v8 M71 152 v8" fill="none" {...trazo} strokeWidth={2} />
        </g>
        <g className="oso-pata der">
          <ellipse cx="136" cy="172" rx="21" ry="26" fill="#fff" {...trazo} />
          <path d="M129 152 v8 M143 152 v8" fill="none" {...trazo} strokeWidth={2} />
        </g>
      </g>
    </svg>
  );
}
