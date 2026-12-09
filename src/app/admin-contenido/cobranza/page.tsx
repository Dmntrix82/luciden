import type { Metadata } from "next";
import Link from "next/link";
import { obtenerCobranza, nombreCompleto } from "@/lib/panel-datos";
import { fechaCorta } from "@/lib/bolivia";
import type { EstadoCobro } from "@/lib/mora";
import { BotonesWhatsApp, InsigniaCobro, Seccion, TituloPagina } from "@/components/panel/Piezas";

export const metadata: Metadata = { title: "Cobranza — Dirección" };

const FILTROS: { clave: string; etiqueta: string }[] = [
  { clave: "pendientes", etiqueta: "Requieren atención" },
  { clave: "vencido", etiqueta: "Sin acceso" },
  { clave: "vence_hoy", etiqueta: "Vencen hoy" },
  { clave: "por_vencer", etiqueta: "Por vencer" },
  { clave: "al_dia", etiqueta: "Al día" },
  { clave: "todos", etiqueta: "Todos" },
];

export default async function PaginaCobranza({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string; q?: string }>;
}) {
  const { estado = "pendientes", q = "" } = await searchParams;
  const { filas, resumen } = await obtenerCobranza();

  const buscar = q.trim().toLowerCase();
  const visibles = filas.filter((f) => {
    const e: EstadoCobro = f.cobro.estado;
    if (estado === "pendientes" && !["vencido", "vence_hoy", "por_vencer"].includes(e)) return false;
    if (estado !== "pendientes" && estado !== "todos" && e !== estado) return false;
    if (buscar) {
      const texto = `${nombreCompleto(f.estudiante)} ${f.estudiante.cedula_identidad} ${f.cursoNombre ?? ""}`.toLowerCase();
      if (!texto.includes(buscar)) return false;
    }
    return true;
  });

  const cuenta: Record<string, number> = {
    pendientes: resumen.vencido + resumen.vence_hoy + resumen.por_vencer,
    vencido: resumen.vencido,
    vence_hoy: resumen.vence_hoy,
    por_vencer: resumen.por_vencer,
    al_dia: resumen.al_dia,
    todos: filas.length,
  };

  return (
    <div className="flex flex-col gap-6">
      <TituloPagina
        titulo="Cobranza"
        descripcion="Quién debe pagar, cuánto y desde cuándo. Los vencidos no deben ingresar hasta regularizar su mensualidad."
      />

      <div className="flex flex-wrap items-center gap-2">
        {FILTROS.map((f) => (
          <Link
            key={f.clave}
            href={`/admin-contenido/cobranza?estado=${f.clave}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={`rounded-full px-4 py-2 text-sm font-bold transition-all active:scale-95 ${
              estado === f.clave
                ? "bg-azul-brillante text-white shadow-lg shadow-azul-brillante/30"
                : "bg-white text-gray-600 shadow hover:-translate-y-0.5 hover:text-azul-brillante"
            }`}
          >
            {f.etiqueta} <span className="opacity-70">({cuenta[f.clave]})</span>
          </Link>
        ))}
        <form className="ml-auto" action="/admin-contenido/cobranza">
          <input type="hidden" name="estado" value={estado} />
          <input
            name="q"
            defaultValue={q}
            placeholder="Buscar estudiante o curso…"
            className="w-56 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm shadow-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30"
          />
        </form>
      </div>

      <Seccion
        titulo={`${visibles.length} estudiante(s)`}
        descripcion={
          resumen.montoVencido > 0 ? `Total vencido: Bs. ${resumen.montoVencido.toFixed(2)}` : undefined
        }
      >
        {visibles.length === 0 ? (
          <p className="py-6 text-center text-gray-500">No hay estudiantes en esta lista.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-gray-100">
            {visibles.map((f) => (
              <li key={f.estudiante.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0 flex-1 basis-64">
                  <Link href={`/secretaria/estudiantes/${f.estudiante.id}`} className="font-bold text-azul-oscuro hover:underline">
                    {nombreCompleto(f.estudiante)}
                  </Link>
                  <p className="text-xs text-gray-500">
                    {f.cursos.length ? f.cursos.join(", ") : "Sin curso"}
                    {f.docenteNombre ? ` · Docente: ${f.docenteNombre}` : ""}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-gray-600">
                    <InsigniaCobro estado={f.cobro.estado} dias={f.cobro.diasParaVencer} />
                    {f.cobro.vencimiento && <span>Vencimiento: {fechaCorta(f.cobro.vencimiento)}</span>}
                    {f.cobro.montoAdeudado > 0 && (
                      <span className="font-bold text-red-600">Debe Bs. {f.cobro.montoAdeudado.toFixed(2)}</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                {["vencido", "vence_hoy", "por_vencer"].includes(f.cobro.estado) && (
                  <BotonesWhatsApp
                    contactos={f.contactos}
                    estudiante={f.estudiante.nombres}
                    curso={f.cursoNombre}
                    mensualidad={Number(f.estudiante.mensualidad)}
                    cobro={f.cobro}
                  />
                )}
                <Link
                    href={`/secretaria/estudiantes/${f.estudiante.id}#pago`}
                    className="rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/30 transition-all hover:-translate-y-0.5 active:scale-95"
                  >
                    💵 Cobrar
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Seccion>
    </div>
  );
}
