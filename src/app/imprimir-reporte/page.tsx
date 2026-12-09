import { RESOLUCION_LUCIDEN } from "@/lib/contenido-config";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { quienRespalda } from "@/lib/respaldo-permiso";
import { obtenerCobranza, apellidosNombres } from "@/lib/panel-datos";
import { etiquetaMes, fechaCorta, hoyBolivia, horaMarca } from "@/lib/bolivia";
import { BotonImprimir } from "@/components/planificacion/BotonImprimir";

// El título es el nombre sugerido al guardar como PDF
export async function generateMetadata(): Promise<Metadata> {
  return { title: `reporte-mensual-luciden-${periodo(hoyBolivia()).clave}`, robots: { index: false } };
}

/** El mes que se reporta: el actual; en los primeros 7 días, el mes que acaba de cerrar (completo). */
function periodo(hoy: string) {
  const [a, m, d] = hoy.split("-").map(Number);
  const cerrado = d <= 7;
  const desde = new Date(Date.UTC(a, m - 1 - (cerrado ? 1 : 0), 1)).toISOString().slice(0, 10);
  const hasta = cerrado ? new Date(Date.UTC(a, m - 1, 0)).toISOString().slice(0, 10) : hoy;
  return { desde, hasta, clave: desde.slice(0, 7) };
}

/** Supabase entrega máximo 1000 filas por consulta; en un mes hay más, así que se pide por tandas. */
async function todas<T>(pedir: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null }>) {
  const filas: T[] = [];
  for (let i = 0; ; i += 1000) {
    const { data } = await pedir(i, i + 999);
    filas.push(...(data ?? []));
    if (!data || data.length < 1000) return { data: filas };
  }
}

function Tabla({ titulo, columnas, filas, vacio }: { titulo: string; columnas: string[]; filas: (string | number)[][]; vacio: string }) {
  return (
    <section className="mt-5">
      <h2 className="mb-1.5 border-b-2 border-azul-oscuro pb-1 text-sm font-extrabold uppercase text-azul-oscuro">{titulo}</h2>
      {filas.length === 0 ? (
        <p className="text-xs text-gray-500">{vacio}</p>
      ) : (
        <table className="w-full text-left text-[11px]">
          <thead>
            <tr className="bg-sky-100">
              {columnas.map((c) => (
                <th key={c} className="px-2 py-1 font-extrabold">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((f, i) => (
              <tr key={i} className="break-inside-avoid border-b border-gray-200">
                {f.map((v, j) => (
                  <td key={j} className="px-2 py-1">{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

/** Reporte del mes, listo para guardar como PDF. */
export default async function PaginaReporteMensual() {
  const quien = await quienRespalda();
  if (!quien) notFound();
  const hoy = hoyBolivia();
  const { desde, hasta, clave } = periodo(hoy);
  const admin = crearClienteAdmin();

  const [{ filas, resumen }, { data: estudiantes }, { data: pagos }, { data: marcas }, { data: asistencias }, { data: docentes }, { data: cursos }, { data: pedidos }] = await Promise.all([
    obtenerCobranza(),
    todas((i, f) => admin.from("estudiantes").select("id, nombres, apellido_paterno, apellido_materno, fecha_inscripcion").order("id").range(i, f)),
    todas((i, f) => admin.from("pagos").select("estudiante_id, monto, fecha_pago, mes_correspondiente").gte("fecha_pago", desde).lte("fecha_pago", hasta).order("fecha_pago").order("id").range(i, f)),
    todas((i, f) => admin.from("asistencia_docentes").select("docente_id, fecha, hora_llegada, hora_salida, origen").gte("fecha", desde).lte("fecha", hasta).order("fecha").order("id").range(i, f)),
    todas((i, f) => admin.from("asistencias").select("curso_id, estado").gte("fecha", desde).lte("fecha", hasta).order("id").range(i, f)),
    admin.from("docentes").select("id, nombres"),
    admin.from("cursos").select("id, nombre"),
    admin.from("solicitudes_material").select("docente_id, descripcion, created_at").eq("estado", "pendiente").order("created_at"),
  ]);

  const est = new Map((estudiantes ?? []).map((e) => [e.id, apellidosNombres(e)]));
  const doc = new Map((docentes ?? []).map((d) => [d.id, d.nombres]));
  const cur = new Map((cursos ?? []).map((c) => [c.id, c.nombre]));
  const bs = (n: number) => `Bs. ${n.toFixed(2)}`;
  const cobrado = (pagos ?? []).reduce((s, p) => s + Number(p.monto), 0);
  const nuevos = (estudiantes ?? []).filter((e) => e.fecha_inscripcion >= desde && e.fecha_inscripcion <= hasta);
  const vencidos = filas.filter((f) => f.cobro.estado === "vencido");

  const porCurso = new Map<string, { presente: number; permiso: number; falta: number }>();
  for (const a of asistencias ?? []) {
    const c = porCurso.get(a.curso_id) ?? { presente: 0, permiso: 0, falta: 0 };
    if (a.estado === "falta") c.falta++;
    else if (a.estado === "permiso") c.permiso++;
    else c.presente++;
    porCurso.set(a.curso_id, c);
  }

  return (
    <div className="hoja">
      <style>{`
        @page { size: A4; margin: 12mm; }
        html, body { background: #fff; }
        .hoja * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        @media screen { .papel { max-width: 800px; margin: 12px auto; padding: 28px; box-shadow: 0 4px 24px rgba(0,0,0,.15); } }
        @media print { .no-imprimir { display: none !important; } }
      `}</style>
      <div className="no-imprimir sticky top-0 flex flex-wrap items-center justify-center gap-3 bg-azul-oscuro px-4 py-3 text-white">
        <span className="text-sm font-bold">Toca el botón y elige «Guardar como PDF».</span>
        <BotonImprimir />
      </div>
      <div className="papel text-gray-900">
        <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Instituto LUCIDEN · {RESOLUCION_LUCIDEN}</p>
        <h1 className="text-xl font-extrabold text-azul-oscuro">
          Reporte mensual: {etiquetaMes(clave)} ({fechaCorta(desde)} al {fechaCorta(hasta)})
        </h1>
        <p className="text-[11px] text-gray-500">Generado por {quien.nombre}</p>

        <div className="mt-3 grid grid-cols-4 gap-2 text-center">
          {[
            ["Cobrado en el mes", bs(cobrado)],
            ["Inscripciones nuevas", nuevos.length],
            ["Con deuda vencida", resumen.vencido],
            ["Estudiantes registrados", filas.length],
          ].map(([t, v]) => (
            <div key={t} className="rounded-lg bg-sky-50 px-2 py-2">
              <p className="text-base font-extrabold text-azul-oscuro">{v}</p>
              <p className="text-[9px] font-bold uppercase text-gray-500">{t}</p>
            </div>
          ))}
        </div>

        <Tabla titulo="Pagos del mes" columnas={["Fecha", "Estudiante", "Mes", "Monto"]} vacio="No se registraron pagos." filas={(pagos ?? []).map((p) => [fechaCorta(p.fecha_pago), est.get(p.estudiante_id) ?? "—", p.mes_correspondiente ?? "—", bs(Number(p.monto))])} />
        <Tabla titulo="Inscripciones nuevas" columnas={["Fecha", "Estudiante"]} vacio="No hubo inscripciones." filas={nuevos.map((e) => [fechaCorta(e.fecha_inscripcion), apellidosNombres(e)])} />
        <Tabla titulo="Deben pagar (vencidos)" columnas={["Estudiante", "Curso", "Mensualidad"]} vacio="Nadie tiene deuda vencida." filas={vencidos.map((f) => [apellidosNombres(f.estudiante), f.cursoNombre ?? "—", bs(Number(f.estudiante.mensualidad))])} />
        <Tabla titulo="Asistencia de estudiantes por curso" columnas={["Curso", "Asistencias", "Permisos", "Faltas"]} vacio="No se llamó lista en el mes." filas={[...porCurso].map(([id, c]) => [cur.get(id) ?? "—", c.presente, c.permiso, c.falta])} />
        <Tabla titulo="Asistencia de docentes" columnas={["Fecha", "Docente", "Entrada", "Salida"]} vacio="No hay marcas." filas={(marcas ?? []).map((m) => [fechaCorta(m.fecha), doc.get(m.docente_id) ?? "—", horaMarca(m.hora_llegada, m.origen), m.hora_salida ? horaMarca(m.hora_salida, m.origen) : "—"])} />
        <Tabla titulo="Pedidos de docentes sin atender" columnas={["Docente", "Pedido"]} vacio="No hay pedidos pendientes." filas={(pedidos ?? []).map((p) => [doc.get(p.docente_id) ?? "—", p.descripcion])} />
      </div>
    </div>
  );
}
