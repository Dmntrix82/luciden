import type { ReactNode } from "react";
import { ESTILO_COBRO, ETIQUETA_COBRO, type CobroEstudiante, type EstadoCobro } from "@/lib/mora";
import { IconoWhatsApp } from "@/components/ui/IconosEducativos";
import { Ayuda } from "@/components/ui/Ayuda";
import { enlaceWhatsApp, mensajeCobro } from "@/lib/whatsapp";

export const TEMAS = {
  azul: { fondo: "from-sky-400 to-azul-brillante", sombra: "shadow-azul-brillante/30" },
  verde: { fondo: "from-emerald-300 to-teal-500", sombra: "shadow-emerald-500/30" },
  rojo: { fondo: "from-rose-400 to-red-600", sombra: "shadow-red-500/30" },
  naranja: { fondo: "from-amber-300 to-orange-500", sombra: "shadow-orange-500/30" },
  amarillo: { fondo: "from-yellow-300 to-amber-500", sombra: "shadow-amber-500/30" },
  violeta: { fondo: "from-violet-400 to-indigo-600", sombra: "shadow-indigo-500/30" },
} as const;
export type Tema = keyof typeof TEMAS;

export function TarjetaKpi({
  etiqueta,
  valor,
  detalle,
  icono,
  tema = "azul",
  indice = 0,
  href,
  ayuda,
}: {
  etiqueta: string;
  valor: ReactNode;
  detalle?: ReactNode;
  icono: ReactNode;
  tema?: Tema;
  indice?: number;
  href?: string;
  /** Explicación que aparece al quedarse sobre la tarjeta. */
  ayuda?: string;
}) {
  const t = TEMAS[tema];
  const cuerpo = (
    <div
      className="entrada tarjeta-elevada flex h-full items-start gap-4 rounded-2xl border border-white bg-white p-5 shadow-lg shadow-azul-medio/10"
      style={{ animationDelay: `${indice * 70}ms` }}
    >
      <span
        className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${t.fondo} text-white shadow-lg ${t.sombra}`}
      >
        {icono}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-gray-500">{etiqueta}</p>
        <p className="mt-0.5 truncate text-2xl font-extrabold text-azul-oscuro">{valor}</p>
        {detalle && <p className="mt-0.5 text-xs text-gray-500">{detalle}</p>}
      </div>
    </div>
  );
  const contenido = href ? (
    <a href={href} className="block h-full">
      {cuerpo}
    </a>
  ) : (
    cuerpo
  );
  return ayuda ? (
    <Ayuda bloque className="h-full" titulo={etiqueta} texto={ayuda}>
      {contenido}
    </Ayuda>
  ) : (
    contenido
  );
}

export function Seccion({
  titulo,
  descripcion,
  acciones,
  children,
  className = "",
}: {
  titulo: string;
  descripcion?: string;
  acciones?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-3xl border border-white bg-white/90 p-5 shadow-lg shadow-azul-medio/10 sm:p-6 ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-azul-oscuro">{titulo}</h2>
          {descripcion && <p className="mt-0.5 text-sm text-gray-500">{descripcion}</p>}
        </div>
        {acciones}
      </div>
      {children}
    </section>
  );
}

export function TituloPagina({
  titulo,
  descripcion,
  acciones,
}: {
  titulo: string;
  descripcion?: string;
  acciones?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold text-azul-oscuro sm:text-3xl">{titulo}</h1>
        {descripcion && <p className="mt-1 text-gray-600">{descripcion}</p>}
      </div>
      {acciones}
    </div>
  );
}

const AYUDA_COBRO: Record<EstadoCobro, string> = {
  vencido: "La mensualidad venció y no se pagó. El estudiante NO debe ingresar a clase hasta regularizar el pago.",
  vence_hoy: "Hoy vence su mensualidad. Conviene cobrarla o avisarle por WhatsApp hoy mismo.",
  por_vencer: "Su mensualidad vence en los próximos 3 días. Es un buen momento para recordárselo por WhatsApp.",
  al_dia: "Tiene pagadas todas sus mensualidades hasta hoy.",
  inactivo: "Ya no cursa (abandonó o fue desactivado). No se le cobra.",
};

export function InsigniaCobro({ estado, dias }: { estado: EstadoCobro; dias?: number | null }) {
  let texto = ETIQUETA_COBRO[estado];
  if (estado === "vencido" && dias != null) texto = `Vencido hace ${Math.abs(dias)} d · sin acceso`;
  if (estado === "por_vencer" && dias != null) texto = `Vence en ${dias} d`;
  return (
    <Ayuda titulo={ETIQUETA_COBRO[estado]} texto={AYUDA_COBRO[estado]}>
      <span
        className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${ESTILO_COBRO[estado]}`}
      >
        {estado === "vencido" && <span className="mr-1.5 h-2 w-2 animate-pulse rounded-full bg-red-500" />}
        {texto}
      </span>
    </Ayuda>
  );
}

/** Un botón verde de WhatsApp por cada contacto registrado, con el mensaje ya redactado. */
export function BotonesWhatsApp({
  contactos,
  estudiante,
  curso,
  mensualidad,
  cobro,
  grande = false,
}: {
  contactos: { numero: string; etiqueta: string | null }[];
  estudiante: string;
  curso: string | null;
  mensualidad: number;
  cobro: CobroEstudiante;
  grande?: boolean;
}) {
  if (contactos.length === 0) {
    return <span className="text-xs text-gray-400">Sin números registrados</span>;
  }
  const mensaje = mensajeCobro({ estudiante, curso, mensualidad, cobro });
  return (
    <div className="flex flex-wrap gap-1.5">
      {contactos.map((c, i) => {
        const url = enlaceWhatsApp(c.numero, mensaje);
        const texto = `${c.etiqueta ?? "Contacto"} · ${c.numero}`;
        return url ? (
          <a
            key={i}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            title={`Enviar WhatsApp a ${texto}`}
            className={`inline-flex items-center gap-1.5 rounded-full bg-[#25D366] font-semibold text-white shadow-md shadow-emerald-500/30 transition-all hover:-translate-y-0.5 hover:bg-[#1ebe5a] hover:shadow-lg active:scale-95 ${
              grande ? "px-4 py-2 text-sm" : "px-2.5 py-1 text-xs"
            }`}
          >
            <IconoWhatsApp className={grande ? "h-5 w-5" : "h-3.5 w-3.5"} />
            {texto}
          </a>
        ) : (
          <span key={i} className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-500" title="Número no válido">
            {texto} (no válido)
          </span>
        );
      })}
    </div>
  );
}

export function BarraPorcentaje({ valor, color = "bg-azul-brillante" }: { valor: number | null; color?: string }) {
  if (valor === null) return <span className="text-xs text-gray-400">Sin datos</span>;
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-24 overflow-hidden rounded-full bg-gray-100">
        <div className={`barra h-full rounded-full ${color}`} style={{ width: `${valor}%` }} />
      </div>
      <span className="w-9 text-xs font-semibold text-gray-600">{valor}%</span>
    </div>
  );
}

/** Gráfico de barras verticales en CSS (sin librerías). */
export function GraficoBarras({
  datos,
  prefijo = "",
  color = "from-sky-400 to-azul-brillante",
}: {
  datos: { etiqueta: string; valor: number }[];
  prefijo?: string;
  color?: string;
}) {
  const max = Math.max(...datos.map((d) => d.valor), 1);
  return (
    <div className="flex h-44 items-end gap-3">
      {datos.map((d, i) => (
        <div key={d.etiqueta} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
          <span className="text-[11px] font-bold text-azul-oscuro">
            {prefijo}
            {Math.round(d.valor)}
          </span>
          <div
            className={`barra-v w-full max-w-12 rounded-t-xl bg-gradient-to-t ${color}`}
            style={{ height: `${Math.max((d.valor / max) * 100, 3)}%`, animationDelay: `${i * 80}ms` }}
          />
          <span className="text-[11px] text-gray-500">{d.etiqueta}</span>
        </div>
      ))}
    </div>
  );
}

/** Tarjetas grandes de WhatsApp: una por contacto, con el ícono bien visible y el mensaje ya redactado. */
export function ContactosWhatsApp({
  contactos,
  mensaje,
}: {
  contactos: { numero: string; etiqueta: string | null }[];
  mensaje: string;
}) {
  if (contactos.length === 0) {
    return <p className="rounded-2xl bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">Sin números registrados.</p>;
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {contactos.map((c, i) => {
        const url = enlaceWhatsApp(c.numero, mensaje);
        const etiqueta = c.etiqueta ?? "Contacto";
        return url ? (
          <a
            key={i}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            title={`Enviar WhatsApp a ${etiqueta} (${c.numero})`}
            className="tarjeta-elevada group flex items-center gap-3 rounded-2xl bg-gradient-to-br from-[#25D366] to-emerald-600 p-3.5 text-white shadow-lg shadow-emerald-500/30"
          >
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white text-[#25D366] shadow-md transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
              <IconoWhatsApp className="h-9 w-9" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-extrabold leading-tight">{etiqueta}</span>
              <span className="block truncate font-mono text-sm font-semibold text-white/90">{c.numero}</span>
              <span className="mt-0.5 block text-[11px] font-bold uppercase tracking-wide text-white/80">Enviar mensaje →</span>
            </span>
          </a>
        ) : (
          <div key={i} className="flex items-center gap-3 rounded-2xl bg-gray-100 p-3.5 text-gray-500">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white text-gray-300">
              <IconoWhatsApp className="h-9 w-9" />
            </span>
            <span>
              <span className="block text-lg font-extrabold leading-tight">{etiqueta}</span>
              <span className="block font-mono text-sm">{c.numero}</span>
              <span className="block text-[11px] font-bold uppercase">Número no válido</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}
