import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cargarLiquidacion, mesValido, mesesDisponibles, quienPaga } from "@/lib/pagos-docentes";
import { dinero, horasMinutos } from "@/lib/pagos-calculo";
import { fechaCorta } from "@/lib/bolivia";
import { TituloPagina } from "@/components/panel/Piezas";
import { CorregirRegistro, EditorTarifa, SelectorDocente, SelectorMes } from "@/components/pagos/ControlesPagos";

export const metadata: Metadata = { title: "Pagos a docentes" };
export const dynamic = "force-dynamic";

type Pestana = "resumen" | "docente";
const PESTANAS: { id: Pestana; texto: string; icono: string }[] = [
  { id: "resumen", texto: "Resumen de pagos", icono: "🧾" },
  { id: "docente", texto: "Asistencia por docente", icono: "📅" },
];

const hhmm = (h: string | null) => (h ? h.slice(0, 5) : "—");

function Tarjeta({ icono, titulo, valor, color }: { icono: string; titulo: string; valor: string; color?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-md shadow-azul-medio/10 ring-1 ring-sky-100">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sky-100 text-2xl" aria-hidden>
        {icono}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-gray-500">{titulo}</p>
        <p className={`truncate text-xl font-extrabold sm:text-2xl ${color ?? "text-azul-oscuro"}`}>{valor}</p>
      </div>
    </div>
  );
}

const Pastilla = ({ minutos, tipo }: { minutos: number; tipo: "tarde" | "antes" }) => (
  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${tipo === "tarde" ? (minutos > 0 ? "bg-rose-100 text-rose-700" : "bg-rose-50 text-rose-400") : minutos > 0 ? "bg-sky-100 text-sky-800" : "bg-sky-50 text-sky-400"}`}>
    {horasMinutos(minutos)}
  </span>
);

const TH = "bg-azul-oscuro px-3 py-2.5 text-center text-xs font-extrabold text-white sm:text-sm";
const TD = "px-3 py-2.5 text-center text-sm";

export default async function PaginaPagosDocentes({ searchParams }: { searchParams: Promise<{ mes?: string; pestana?: string; docente?: string }> }) {
  const quien = await quienPaga();
  if (!quien) notFound();

  const sp = await searchParams;
  const mes = mesValido(sp.mes);
  const pestana: Pestana = (PESTANAS.find((p) => p.id === sp.pestana)?.id ?? "resumen") as Pestana;
  const liq = await cargarLiquidacion(mes);
  const t = liq.totales;
  const url = (p: Pestana, extra = "") => `/secretaria/pagos-docentes?pestana=${p}&mes=${mes}${extra}`;

  const docenteSel = liq.docentes.find((d) => d.id === sp.docente) ?? liq.docentes.find((d) => d.registros > 0) ?? liq.docentes[0];

  return (
    <div className="flex flex-col gap-5">
      <TituloPagina
        titulo="Pagos a docentes"
        descripcion="Control de asistencia, horas acumuladas y liquidación mensual, calculados con las marcas reales de entrada y salida."
        acciones={
          <div className="flex flex-wrap items-center gap-2">
            <a href={`/api/pagos-docentes?mes=${mes}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-sm font-extrabold text-emerald-800 shadow-sm active:scale-95">
              📗 Descargar Excel
            </a>
            <a href={`/imprimir-pagos-docentes?mes=${mes}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 text-sm font-extrabold text-rose-800 shadow-sm active:scale-95">
              📕 Descargar PDF
            </a>
          </div>
        }
      />

      {liq.faltaSql && (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800 ring-1 ring-amber-200">
          Falta un paso: ejecuta el archivo <b>supabase/aplicar_pagos_notas.sql</b> en el SQL Editor de Supabase para poder guardar tarifas y correcciones.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/90 p-3 shadow ring-1 ring-sky-100">
        <SelectorMes mes={mes} opciones={mesesDisponibles()} />
        {pestana === "docente" && <SelectorDocente docenteId={docenteSel?.id ?? ""} docentes={liq.docentes.map((d) => ({ id: d.id, nombre: d.nombre }))} />}
        <p className="ml-auto text-xs font-semibold text-gray-500">
          {fechaCorta(liq.desde)} al {fechaCorta(liq.hasta)}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Tarjeta icono="👥" titulo="Total docentes" valor={String(t.docentes)} />
        <Tarjeta icono="🕒" titulo="Horas acumuladas" valor={horasMinutos(t.minutos)} />
        <Tarjeta icono="💵" titulo="Total a pagar" valor={dinero(t.total)} color="text-emerald-700" />
        <Tarjeta icono="📅" titulo="Registros de asistencia" valor={String(t.registros)} />
      </div>

      {t.incompletos > 0 && (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800 ring-1 ring-amber-200">
          ⚠️ Hay {t.incompletos} registro(s) incompleto(s) (sin hora de salida). No se pagan hasta que se corrijan en «Asistencia por docente».
        </p>
      )}

      <nav aria-label="Secciones" className="flex flex-wrap gap-2">
        {PESTANAS.map((p) => (
          <Link key={p.id} href={url(p.id)} aria-current={p.id === pestana ? "page" : undefined} className={`inline-flex min-h-11 items-center gap-2 rounded-t-2xl px-4 text-sm font-extrabold transition-colors sm:px-5 ${p.id === pestana ? "bg-azul-brillante text-white shadow-md" : "bg-white text-gray-600 ring-1 ring-sky-100 hover:bg-sky-50"}`}>
            <span aria-hidden>{p.icono}</span>
            {p.texto}
          </Link>
        ))}
      </nav>

      {pestana === "resumen" && (
        <section className="-mt-2 overflow-x-auto rounded-3xl rounded-tl-none bg-white p-3 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100">
          <table className="w-full min-w-[56rem] border-separate border-spacing-0 overflow-hidden rounded-2xl text-gray-800">
            <thead>
              <tr>
                {["N°", "Docente", "Curso / materia", "Tarifa (Bs/h)", "Horas acumuladas", "Tardanza (acum.)", "Anticipación (acum.)", "Total a pagar"].map((c) => (
                  <th key={c} className={TH}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {liq.docentes.map((d, i) => (
                <tr key={d.id} className="odd:bg-white even:bg-sky-50/50">
                  <td className={TD}>{i + 1}</td>
                  <td className="px-3 py-2.5 text-left text-sm font-bold">
                    <Link href={url("docente", `&docente=${d.id}`)} className="text-azul-oscuro hover:underline">
                      {d.nombre}
                    </Link>
                    {d.incompletos > 0 && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">{d.incompletos} incompleto(s)</span>}
                  </td>
                  <td className="px-3 py-2.5 text-left text-sm">{d.cursos}</td>
                  <td className={TD}>
                    <EditorTarifa docenteId={d.id} mes={mes} tarifa={d.tarifa} puedeEditar={quien.puedeEditarTarifa} />
                  </td>
                  <td className={`${TD} font-semibold`}>{horasMinutos(d.minutos)}</td>
                  <td className={TD}>
                    <Pastilla minutos={d.tardanza} tipo="tarde" />
                  </td>
                  <td className={TD}>
                    <Pastilla minutos={d.anticipacion} tipo="antes" />
                  </td>
                  <td className={`${TD} text-right font-extrabold`}>{d.tarifa === null ? <span className="text-amber-700">Sin tarifa</span> : dinero(d.total)}</td>
                </tr>
              ))}
              <tr className="bg-amber-100 font-extrabold text-azul-oscuro">
                <td colSpan={4} className="px-3 py-3 text-right text-sm">
                  TOTAL:
                </td>
                <td className={TD}>{horasMinutos(t.minutos)}</td>
                <td className={TD}>{horasMinutos(t.tardanza)}</td>
                <td className={TD}>{horasMinutos(t.anticipacion)}</td>
                <td className="px-3 py-3 text-right text-base text-emerald-800">{dinero(t.total)}</td>
              </tr>
            </tbody>
          </table>
          {liq.docentes.length === 0 && <p className="p-6 text-center text-sm text-gray-500">No hay docentes registrados.</p>}
          <p className="mt-3 px-2 text-xs text-gray-500">
            Total a pagar = horas trabajadas × tarifa por hora. Llegar antes o quedarse más tiempo no genera pago adicional. {quien.puedeEditarTarifa ? "Toca una tarifa para cambiarla desde este mes." : "Las tarifas las cambia la dirección."}
          </p>
        </section>
      )}

      {pestana === "docente" && docenteSel && (
        <section className="-mt-2 grid gap-4 rounded-3xl rounded-tl-none bg-white p-4 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100 lg:grid-cols-[1fr_18rem]">
          <div className="min-w-0">
            <h2 className="text-xl font-extrabold text-azul-oscuro">{docenteSel.nombre}</h2>
            <p className="text-sm text-gray-600">
              Curso: {docenteSel.cursos} · Tarifa: {docenteSel.tarifa === null ? "sin tarifa" : `${dinero(docenteSel.tarifa)} / hora`}
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[44rem] border-separate border-spacing-0 overflow-hidden rounded-xl">
                <thead>
                  <tr>
                    {["Fecha", "Ingreso", "Salida", "Horas trabajadas", "Tardanza", "Anticipación", "Estado", ""].map((c, i) => (
                      <th key={i} className={TH}>
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {liq.registros
                    .filter((r) => r.docenteId === docenteSel.id)
                    .map((r) => (
                      <tr key={r.id} className="odd:bg-white even:bg-sky-50/50">
                        <td className={TD}>{r.fecha.split("-").reverse().join("/")}</td>
                        <td className={TD}>{hhmm(r.ingreso)}</td>
                        <td className={TD}>{hhmm(r.salida)}</td>
                        <td className={`${TD} font-semibold`}>{r.incompleto ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">Incompleto</span> : horasMinutos(r.minutos)}</td>
                        <td className={TD}>
                          <Pastilla minutos={r.tardanza} tipo="tarde" />
                        </td>
                        <td className={TD}>
                          <Pastilla minutos={r.anticipacion} tipo="antes" />
                        </td>
                        <td className="px-3 py-2.5 text-left text-xs">
                          {r.incompleto ? <span className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800">Incompleto: sin pago</span> : <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-700">Completo</span>}
                          {r.minutosRepetidos > 0 && <p className="mt-1 text-gray-500">Se cruza con otro registro: {horasMinutos(r.minutosRepetidos)} no se cuentan dos veces.</p>}
                          {r.origen === "manual" && !r.ultimaCorreccion && <p className="mt-1 text-gray-500">Anotado a mano</p>}
                          {r.ultimaCorreccion && (
                            <p className="mt-1 text-gray-500">
                              {r.ultimaCorreccion.accion} <b>{r.ultimaCorreccion.por}</b> · {new Date(r.ultimaCorreccion.cuando).toLocaleString("es-BO", { timeZone: "America/La_Paz", dateStyle: "short", timeStyle: "short" })}
                              <br />«{r.ultimaCorreccion.motivo}»
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <CorregirRegistro id={r.id} docente={r.docente} fecha={r.fecha} ingreso={r.ingreso} salida={r.salida} />
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {docenteSel.registros === 0 && <p className="p-6 text-center text-sm text-gray-500">Este docente no tiene registros en {liq.etiqueta}.</p>}
            </div>
          </div>
          <aside className="h-fit rounded-2xl bg-sky-50 p-4 ring-1 ring-sky-100">
            <h3 className="font-extrabold text-azul-oscuro">Resumen del docente</h3>
            <dl className="mt-2 flex flex-col gap-2 text-sm">
              {[
                ["Horas acumuladas", horasMinutos(docenteSel.minutos)],
                ["Tardanza (acum.)", horasMinutos(docenteSel.tardanza)],
                ["Anticipación (acum.)", horasMinutos(docenteSel.anticipacion)],
                ["Tarifa por hora", docenteSel.tarifa === null ? "Sin tarifa" : dinero(docenteSel.tarifa)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2 border-b border-sky-100 pb-1">
                  <dt className="text-gray-600">{k}</dt>
                  <dd className="font-bold text-azul-oscuro">{v}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-2 rounded-xl bg-emerald-100 px-3 py-2">
                <dt className="font-bold text-emerald-900">Total a pagar</dt>
                <dd className="font-extrabold text-emerald-800">{dinero(docenteSel.total)}</dd>
              </div>
            </dl>
          </aside>
        </section>
      )}
    </div>
  );
}
