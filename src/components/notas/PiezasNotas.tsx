import type { EstadoEstudiante, ResumenCurso } from "@/lib/notas-calculo";
import { formatoNota } from "@/lib/notas-calculo";

export const COLOR_ESTADO: Record<EstadoEstudiante, { texto: string; clase: string; barra: string }> = {
  aprobado: { texto: "Aprobado", clase: "bg-emerald-100 text-emerald-800", barra: "bg-emerald-500" },
  reprobado: { texto: "Reprobado", clase: "bg-rose-100 text-rose-800", barra: "bg-rose-500" },
  abandono: { texto: "Abandono", clase: "bg-amber-100 text-amber-800", barra: "bg-amber-400" },
  pendiente: { texto: "Pendiente", clase: "bg-gray-100 text-gray-600", barra: "bg-gray-300" },
};

export function InsigniaEstado({ estado }: { estado: EstadoEstudiante }) {
  const c = COLOR_ESTADO[estado];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${c.clase}`}>{c.texto}</span>;
}

/** Barra apilada: verde aprobados, rojo reprobados, ámbar abandono, gris pendientes. */
export function BarraEstados({ r }: { r: ResumenCurso }) {
  if (r.total === 0) return <div className="h-2.5 rounded-full bg-gray-100" />;
  const partes: [EstadoEstudiante, number][] = [
    ["aprobado", r.aprobados],
    ["reprobado", r.reprobados],
    ["abandono", r.abandonos],
    ["pendiente", r.pendientes],
  ];
  return (
    <div
      className="flex h-2.5 w-full overflow-hidden rounded-full bg-gray-100"
      role="img"
      aria-label={`${r.aprobados} aprobados, ${r.reprobados} reprobados, ${r.abandonos} abandonos, ${r.pendientes} pendientes`}
    >
      {partes.map(([e, n]) => n > 0 && <div key={e} className={COLOR_ESTADO[e].barra} style={{ width: `${(n / r.total) * 100}%` }} />)}
    </div>
  );
}

export function ChipsResumen({ r }: { r: ResumenCurso }) {
  return (
    <div className="flex flex-wrap gap-1.5 text-xs font-bold">
      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-800">✔ {r.aprobados} aprobados</span>
      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-rose-800">✘ {r.reprobados} reprobados</span>
      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-800">⚠ {r.abandonos} abandonos</span>
      <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-gray-600">⏳ {r.pendientes} pendientes</span>
    </div>
  );
}

export const textoPromedio = (p: number | null) => (p === null ? "—" : formatoNota(p));
