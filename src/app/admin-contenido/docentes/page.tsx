import type { Metadata } from "next";
import Link from "next/link";
import { crearClienteServidor } from "@/lib/supabase/server";
import { horaMarca, hoyBolivia, minutosAhoraBolivia } from "@/lib/bolivia";
import { BotonAsistenciaManual } from "@/components/panel/BotonAsistenciaManual";
import { obtenerIndicadores } from "@/lib/indicadores";
import { BarraPorcentaje, Seccion, TituloPagina } from "@/components/panel/Piezas";
import { EditorCodigo, EditorSueldo } from "@/components/panel/EditoresDocente";
import { IconoTeclado } from "@/components/ui/IconosEducativos";

export const metadata: Metadata = { title: "Docentes — Dirección" };

export default async function PaginaDocentesDirectora() {
  const supabase = await crearClienteServidor();
  const hoy = hoyBolivia();
  const minutosAhora = minutosAhoraBolivia();
  const [{ data: docentes }, { data: marcas }, ind] = await Promise.all([
    supabase.from("docentes").select("id, nombres, celular, codigo_asistencia, fecha_final").order("nombres"),
    supabase.from("asistencia_docentes").select("docente_id, hora_llegada, hora_salida, origen").eq("fecha", hoy),
    obtenerIndicadores(),
  ]);

  const marcaPor = new Map((marcas ?? []).map((m) => [m.docente_id, m]));
  const indPor = new Map(ind.porDocente.map((d) => [d.id, d]));

  return (
    <div className="flex flex-col gap-6">
      <TituloPagina
        titulo="Docentes"
        descripcion="Lista, código de asistencia, sueldo y desempeño de cada docente."
        acciones={
          <Link
            href="/asistencia"
            target="_blank"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-4 py-2.5 text-sm font-bold text-azul-oscuro shadow-lg shadow-amber-400/30 transition-all hover:-translate-y-0.5 active:scale-95"
          >
            <IconoTeclado className="h-5 w-5" /> Abrir pantalla de asistencia (tablet)
          </Link>
        }
      />

      <Seccion
        titulo={`${(docentes ?? []).length} docente(s)`}
        descripcion="El código de 4 dígitos es único por docente: no se puede repetir. Solo dirección y secretaría pueden cambiarlo."
      >
        <ul className="flex flex-col divide-y divide-gray-100">
          {(docentes ?? []).map((d) => {
            const m = marcaPor.get(d.id);
            const i = indPor.get(d.id);
            return (
              <li key={d.id} className="grid grid-cols-1 gap-4 py-5 lg:grid-cols-[1.2fr_1fr_1fr_1.2fr]">
                <div>
                  <p className="font-bold text-azul-oscuro">{d.nombres}</p>
                  <p className="text-xs text-gray-500">
                    {d.celular ?? "Sin celular"} · {i?.cursos ?? 0} curso(s) · {i?.estudiantes ?? 0} estudiantes
                  </p>
                  <p
                    className={`mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-bold ${
                      m ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {m
                      ? `Entrada ${horaMarca(m.hora_llegada, m.origen)}${m.hora_salida ? ` · Salida ${horaMarca(m.hora_salida, m.origen)}` : ""}${m.origen === "manual" ? " · cuaderno" : ""}`
                      : "Hoy aún no marcó"}
                  </p>
                  <div className="mt-2">
                    <BotonAsistenciaManual docenteId={d.id} nombre={d.nombres} hoy={hoy} minutosAhora={minutosAhora} yaMarcado={!!m} />
                  </div>
                </div>
                <div>
                  <p className="mb-1 text-xs font-bold uppercase text-gray-400">Código de asistencia</p>
                  <EditorCodigo docenteId={d.id} codigo={d.codigo_asistencia} />
                </div>
                <div>
                  <p className="mb-1 text-xs font-bold uppercase text-gray-400">Sueldo mensual</p>
                  <EditorSueldo docenteId={d.id} sueldo={i?.sueldo ?? 0} />
                </div>
                <div className="flex flex-col gap-1.5 text-xs text-gray-600">
                  <p className="font-bold uppercase text-gray-400">
                    Efectividad{" "}
                    <span className="ml-1 rounded-full bg-azul-brillante px-2 py-0.5 text-white">
                      {i?.puntaje ?? "—"}
                      {i?.puntaje != null ? "/100" : ""}
                    </span>
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    Asistencia <BarraPorcentaje valor={i?.asistenciaPct ?? null} color="bg-sky-500" />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    Aprobación <BarraPorcentaje valor={i?.aprobacionPct ?? null} color="bg-emerald-500" />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    Retención <BarraPorcentaje valor={i?.retencionPct ?? null} color="bg-violet-500" />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        {(docentes ?? []).length === 0 && <p className="text-gray-500">No hay docentes registrados.</p>}
      </Seccion>
    </div>
  );
}
