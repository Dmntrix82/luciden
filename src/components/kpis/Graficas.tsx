import Link from "next/link";
import type { ReactNode } from "react";
import { Explicacion, type InfoIndicador } from "@/components/kpis/Explicacion";
import { INDICADORES, colorDe, type ClaveIndicador, type Color, type Umbral } from "@/lib/semaforo";

const SEMAFORO: Record<Color, { punto: string; fondo: string; texto: string; hex: string }> = {
  verde: { punto: "bg-emerald-500", fondo: "ring-emerald-300 bg-emerald-50", texto: "Va bien", hex: "#10b981" },
  amarillo: { punto: "bg-amber-400", fondo: "ring-amber-300 bg-amber-50", texto: "Cuidado", hex: "#fbbf24" },
  rojo: { punto: "bg-red-500", fondo: "ring-red-300 bg-red-50", texto: "Va mal", hex: "#ef4444" },
  sin_datos: { punto: "bg-slate-300", fondo: "ring-slate-200 bg-white", texto: "Sin datos", hex: "#cbd5e1" },
};

function reglaDe(clave: ClaveIndicador, umbrales: Record<string, Umbral>) {
  const def = INDICADORES[clave];
  const u = umbrales[clave] ?? def;
  const signo = def.mejor === "mayor" ? "o más" : "o menos";
  return `${def.nombre}. 🟢 ${u.verde} ${signo} · 🟡 hasta ${u.amarillo} · 🔴 lo demás.`;
}

/** Número grande con semáforo y su explicación. */
export function Indicador({ titulo, valor, mostrar, clave, umbrales, nota, href, info }: { titulo: string; valor: number | null; mostrar?: string; clave: ClaveIndicador; umbrales: Record<string, Umbral>; nota?: string; href?: string; info: InfoIndicador }) {
  const s = SEMAFORO[colorDe(clave, valor, umbrales)];
  return (
    <Explicacion info={info} regla={reglaDe(clave, umbrales)} titulo={titulo} href={href}>
      <div className={`h-full rounded-2xl p-4 pr-10 ring-2 ${s.fondo} ${href ? "transition-transform hover:-translate-y-0.5" : ""}`}>
        <p className="flex items-center gap-2 text-xs font-extrabold uppercase text-gray-600">
          <span className={`h-3.5 w-3.5 shrink-0 rounded-full ${s.punto}`} aria-hidden />
          {s.texto}
        </p>
        <p className="mt-2 text-3xl font-extrabold text-azul-oscuro">{mostrar ?? valor ?? "—"}</p>
        <p className="text-sm font-bold text-gray-700">{titulo}</p>
        {nota && <p className="mt-0.5 text-xs text-gray-500">{nota}</p>}
      </div>
    </Explicacion>
  );
}

/** Tarjeta de una gráfica: qué muestra y, abajo, qué dicen los datos. */
export function Caja({ titulo, ayuda, conclusion, children }: { titulo: string; ayuda?: string; conclusion?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col rounded-3xl bg-white p-5 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100">
      <h2 className="text-base font-extrabold text-azul-oscuro">{titulo}</h2>
      {ayuda && <p className="text-xs text-gray-500">{ayuda}</p>}
      <div className="mt-3 flex-1">{children}</div>
      {conclusion && <p className="mt-3 rounded-xl bg-sky-50 px-3 py-2 text-sm font-semibold text-azul-oscuro">💡 {conclusion}</p>}
    </section>
  );
}

const SIN_DATOS = <p className="py-4 text-center text-sm text-gray-500">Todavía no hay datos.</p>;

/** Barras horizontales ordenadas; cada fila puede llevar a su detalle. */
export function Barras({ datos, color = "bg-azul-brillante", vacio = "Todavía no hay datos." }: { datos: { nombre: string; valor: number; texto?: string; href?: string }[]; color?: string; vacio?: string }) {
  if (datos.length === 0) return <p className="py-4 text-center text-sm text-gray-500">{vacio}</p>;
  const max = Math.max(...datos.map((d) => d.valor), 1);
  return (
    <ul className="flex flex-col gap-2.5">
      {datos.map((d, i) => {
        const fila = (
          <>
            <span className="flex items-baseline justify-between gap-2 text-sm">
              <span className={`truncate font-bold ${d.href ? "text-azul-brillante underline-offset-2 group-hover:underline" : "text-gray-700"}`}>{d.nombre}</span>
              <span className="shrink-0 font-extrabold text-azul-oscuro">{d.texto ?? d.valor}</span>
            </span>
            <span className="mt-1 block h-3 overflow-hidden rounded-full bg-slate-100">
              <span className={`block h-full rounded-full ${color}`} style={{ width: `${Math.max(2, (d.valor / max) * 100)}%` }} />
            </span>
          </>
        );
        return (
          <li key={i} title={`${d.nombre}: ${d.texto ?? d.valor}`}>
            {d.href ? (
              <Link href={d.href} className="group block">
                {fila}
              </Link>
            ) : (
              fila
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Columnas por mes. Con dos series se dibujan lado a lado. */
export function Columnas({ etiquetas, series, formato = String }: { etiquetas: string[]; series: { nombre: string; color: string; valores: number[] }[]; formato?: (n: number) => string }) {
  if (series.every((s) => s.valores.every((v) => v === 0))) return SIN_DATOS;
  const max = Math.max(...series.flatMap((s) => s.valores), 1);
  return (
    <div>
      <div className="flex h-44 items-end gap-2">
        {etiquetas.map((e, i) => (
          <div key={e} className="flex h-full min-w-0 flex-1 items-end justify-center gap-1">
            {series.map((s) => (
              <div key={s.nombre} className="flex h-full w-full max-w-9 flex-col justify-end text-center" title={`${s.nombre} en ${e}: ${formato(s.valores[i])}`}>
                {series.length === 1 && <span className="truncate text-[10px] font-extrabold text-azul-oscuro">{formato(s.valores[i])}</span>}
                <span className="block rounded-t-lg" style={{ height: `${(s.valores[i] / max) * 85}%`, background: s.color, minHeight: s.valores[i] > 0 ? 4 : 0 }} />
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="flex gap-2 border-t border-slate-200 pt-1">
        {etiquetas.map((e) => (
          <span key={e} className="min-w-0 flex-1 truncate text-center text-[11px] font-bold text-gray-500">
            {e}
          </span>
        ))}
      </div>
      {series.length > 1 && <Leyenda items={series} />}
    </div>
  );
}

/** Línea de evolución mes a mes (en porcentaje u otra cantidad). Los meses sin datos se saltan. */
export function Linea({ etiquetas, valores, formato = String, color = "#0250ce", maximo }: { etiquetas: string[]; valores: (number | null)[]; formato?: (n: number) => string; color?: string; maximo?: number }) {
  const conDato = valores.flatMap((v, i) => (v === null ? [] : [{ v, i }]));
  if (conDato.length === 0) return SIN_DATOS;
  const max = maximo ?? Math.max(...conDato.map((p) => p.v), 1);
  const min = Math.min(0, ...conDato.map((p) => p.v));
  const x = (i: number) => ((i + 0.5) / etiquetas.length) * 100;
  const y = (v: number) => 88 - ((v - min) / (max - min || 1)) * 70;
  return (
    <div>
      <div className="relative h-44">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
          {[18, 53, 88].map((l) => (
            <line key={l} x1="0" x2="100" y1={l} y2={l} stroke="#e2e8f0" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          ))}
          <polyline points={conDato.map((p) => `${x(p.i)},${y(p.v)}`).join(" ")} fill="none" stroke={color} strokeWidth="3" vectorEffect="non-scaling-stroke" />
        </svg>
        {conDato.map((p) => (
          <div key={p.i} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${x(p.i)}%`, top: `${y(p.v)}%` }} title={`${etiquetas[p.i]}: ${formato(p.v)}`}>
            <span className="block h-3 w-3 rounded-full ring-2 ring-white" style={{ background: color }} />
            <span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-extrabold text-azul-oscuro">{formato(p.v)}</span>
          </div>
        ))}
      </div>
      <div className="flex border-t border-slate-200 pt-1">
        {etiquetas.map((e) => (
          <span key={e} className="flex-1 truncate text-center text-[11px] font-bold text-gray-500">
            {e}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Medidor tipo velocímetro para un porcentaje, con el color del semáforo. */
export function Medidor({ valor, clave, umbrales, texto }: { valor: number | null; clave: ClaveIndicador; umbrales: Record<string, Umbral>; texto: string }) {
  const color = SEMAFORO[colorDe(clave, valor, umbrales)].hex;
  const avance = Math.min(100, Math.max(0, valor ?? 0));
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 120 70" className="w-full max-w-52" role="img" aria-label={`${texto}: ${valor ?? "sin datos"}%`}>
        <path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke="#e2e8f0" strokeWidth="14" strokeLinecap="round" />
        {avance > 0 && <path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke={color} strokeWidth="14" strokeLinecap="round" pathLength="100" strokeDasharray={`${avance} 100`} />}
        <text x="60" y="60" textAnchor="middle" fontSize="20" fontWeight="800" fill="#041b73">
          {valor === null ? "—" : `${valor}%`}
        </text>
      </svg>
      <p className="mt-1 text-center text-sm font-bold text-gray-700">{texto}</p>
    </div>
  );
}

function Leyenda({ items }: { items: { nombre: string; color: string }[] }) {
  return (
    <ul className="mt-2 flex flex-wrap justify-center gap-3 text-xs font-bold text-gray-600">
      {items.map((i) => (
        <li key={i.nombre} className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded" style={{ background: i.color }} />
          {i.nombre}
        </li>
      ))}
    </ul>
  );
}

/** Una barra por persona o curso, partida en colores. */
export function Apiladas({ partes, filas }: { partes: { nombre: string; color: string }[]; filas: { nombre: string; valores: number[]; href?: string }[] }) {
  const conDatos = filas.filter((f) => f.valores.some((v) => v > 0));
  if (conDatos.length === 0) return SIN_DATOS;
  const max = Math.max(...conDatos.map((f) => f.valores.reduce((s, v) => s + v, 0)));
  return (
    <div>
      <ul className="flex flex-col gap-2.5">
        {conDatos.map((f, k) => {
          const detalle = partes.map((p, i) => `${p.nombre}: ${f.valores[i]}`).join(" · ");
          return (
            <li key={k} title={`${f.nombre} — ${detalle}`}>
              <span className="flex items-baseline justify-between gap-2 text-sm">
                {f.href ? (
                  <Link href={f.href} className="truncate font-bold text-azul-brillante hover:underline">
                    {f.nombre}
                  </Link>
                ) : (
                  <span className="truncate font-bold text-gray-700">{f.nombre}</span>
                )}
                <span className="shrink-0 text-xs font-extrabold text-azul-oscuro">{f.valores.join(" / ")}</span>
              </span>
              <span className="mt-1 flex h-3.5 overflow-hidden rounded-full bg-slate-100">
                {partes.map((p, i) => (
                  <span key={p.nombre} style={{ width: `${(f.valores[i] / max) * 100}%`, background: p.color }} />
                ))}
              </span>
            </li>
          );
        })}
      </ul>
      <Leyenda items={partes} />
    </div>
  );
}

/** Gráfica de pastel (dona) con su leyenda. «unidad» dice qué se está contando. */
export function Pastel({ partes, unidad }: { partes: { nombre: string; valor: number; color: string }[]; unidad: string }) {
  const total = partes.reduce((s, p) => s + p.valor, 0);
  if (total === 0) return SIN_DATOS;
  const tramos = partes.map((p, i) => {
    const antes = partes.slice(0, i).reduce((s, x) => s + x.valor, 0);
    return `${p.color} ${(antes / total) * 360}deg ${((antes + p.valor) / total) * 360}deg`;
  });
  return (
    <div className="flex flex-wrap items-center justify-center gap-5">
      <div className="grid h-40 w-40 place-items-center rounded-full" style={{ background: `conic-gradient(${tramos.join(", ")})` }} aria-hidden>
        <div className="grid h-24 w-24 place-content-center rounded-full bg-white text-center">
          <span className="text-xl font-extrabold leading-none text-azul-oscuro">{total.toLocaleString("es-BO")}</span>
          <span className="px-1 text-[10px] font-bold leading-tight text-gray-500">{unidad}</span>
        </div>
      </div>
      <ul className="flex flex-col gap-1.5 text-sm">
        {partes.map((p) => (
          <li key={p.nombre} className="flex items-center gap-2 font-bold text-gray-700">
            <span className="h-3.5 w-3.5 rounded" style={{ background: p.color }} />
            {p.nombre}: {p.valor.toLocaleString("es-BO")} ({Math.round((p.valor / total) * 100)}%)
          </li>
        ))}
      </ul>
    </div>
  );
}
