"use client";

import Image from "next/image";
import type { CursoConHorario } from "@/lib/cursos-publico";
import { DIAS_SEMANA } from "@/lib/dias-semana";
import { formatearFecha } from "@/lib/fecha";
import { estadoCupos, etiquetaEdad, gradienteDe, lineas } from "@/lib/publico-util";
import { enlaceWhatsApp } from "@/lib/whatsapp";
import { Modal } from "@/components/publico/Modal";
import {
  IconoBirrete,
  IconoCalendario,
  IconoDinero,
  IconoReloj,
  IconoUbicacion,
  IconoUsuarios,
  IconoWhatsApp,
} from "@/components/ui/IconosEducativos";

function Dato({ Icono, titulo, valor, color }: { Icono: typeof IconoReloj; titulo: string; valor: string; color: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${color} text-white shadow-md`}>
        <Icono className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400">{titulo}</p>
        <p className="truncate text-sm font-bold text-azul-oscuro">{valor}</p>
      </div>
    </div>
  );
}

function Lista({ titulo, items, color }: { titulo: string; items: string[]; color: string }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="text-sm font-extrabold uppercase tracking-wide text-azul-oscuro">{titulo}</h3>
      <ul className="mt-2.5 flex flex-col gap-2">
        {items.map((it) => (
          <li key={it} className="flex items-start gap-2.5 text-sm text-gray-700">
            <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full text-[9px] font-extrabold text-white ${color}`}>✓</span>
            {it}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ModalCurso({
  curso,
  whatsapp,
  alCerrar,
}: {
  curso: CursoConHorario | null;
  whatsapp: string;
  alCerrar: () => void;
}) {
  return (
    <Modal abierto={!!curso} alCerrar={alCerrar} etiqueta={curso ? `Curso ${curso.nombre}` : "Curso"}>
      {curso && <Contenido curso={curso} whatsapp={whatsapp} />}
    </Modal>
  );
}

function Contenido({ curso, whatsapp }: { curso: CursoConHorario; whatsapp: string }) {
  const cupos = estadoCupos(curso);
  const edad = etiquetaEdad(curso.edad_minima, curso.edad_maxima);
  const enlace = whatsapp
    ? enlaceWhatsApp(whatsapp, `Hola, quisiera información sobre el curso "${curso.nombre}" del Instituto LUCIDEN.`)
    : null;

  return (
    <div>
      {/* Afiche completo (o un color si el curso todavía no tiene) */}
      {curso.imagen_url ? (
        <div className="bg-slate-50 p-3">
          <Image src={curso.imagen_url} alt={`Afiche de ${curso.nombre}`} width={1080} height={1350} className="mx-auto h-auto max-h-[75dvh] w-auto max-w-full rounded-2xl object-contain shadow-lg" unoptimized />
        </div>
      ) : (
        <div className={`h-32 bg-gradient-to-br ${gradienteDe(curso.nombre)}`} />
      )}
      <div className="px-5 pt-5 sm:px-7">
        <div className="mb-2 flex flex-wrap gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${cupos.estilo}`}>{cupos.texto}</span>
          {curso.turnos.map((t) => (
            <span key={t} className="rounded-full bg-amber-300 px-3 py-1 text-xs font-bold text-azul-oscuro">
              Turno {t.toLowerCase()}
            </span>
          ))}
        </div>
        <h2 className="text-2xl font-extrabold text-azul-oscuro sm:text-3xl">{curso.nombre}</h2>
      </div>

      <div className="flex flex-col gap-6 p-5 sm:p-7">
        {curso.informacion && <p className="text-base leading-relaxed text-gray-700">{curso.informacion}</p>}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {curso.docente_nombre && <Dato Icono={IconoBirrete} titulo="Docente" valor={curso.docente_nombre} color="from-violet-400 to-indigo-600" />}
          {edad && <Dato Icono={IconoUsuarios} titulo="Edad" valor={edad} color="from-sky-400 to-azul-brillante" />}
          {curso.aula && <Dato Icono={IconoUbicacion} titulo="Aula" valor={curso.aula} color="from-emerald-300 to-teal-500" />}
          {curso.duracion && <Dato Icono={IconoCalendario} titulo="Duración" valor={curso.duracion} color="from-amber-300 to-orange-500" />}
          {curso.fecha_inicio_clases && (
            <Dato Icono={IconoCalendario} titulo="Inicio" valor={formatearFecha(curso.fecha_inicio_clases)} color="from-rose-300 to-pink-500" />
          )}
          {curso.precio_mensual !== null && (
            <Dato Icono={IconoDinero} titulo="Mensualidad" valor={`Bs. ${Number(curso.precio_mensual).toFixed(2)}`} color="from-lime-300 to-emerald-500" />
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Horario */}
          <div className="rounded-2xl border border-slate-100 p-4">
            <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-azul-oscuro">
              <IconoReloj className="h-4 w-4 text-azul-brillante" /> Horario
            </h3>
            {curso.horarios.length === 0 ? (
              <p className="mt-2 text-sm text-gray-500">Por confirmar. Consúltanos.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-1.5">
                {curso.horarios.map((h) => (
                  <li key={h.dia} className="flex items-center justify-between rounded-xl bg-sky-50 px-3 py-2 text-sm">
                    <span className="font-bold text-azul-oscuro">{DIAS_SEMANA.find((d) => d.valor === h.dia)?.etiqueta}</span>
                    <span className="font-mono font-semibold text-azul-medio">
                      {h.inicio.slice(0, 5)} – {h.fin.slice(0, 5)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Cupos */}
          <div className="rounded-2xl border border-slate-100 p-4">
            <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-azul-oscuro">
              <IconoUsuarios className="h-4 w-4 text-azul-brillante" /> Cupos
            </h3>
            {cupos.porcentaje === null ? (
              <p className="mt-2 text-sm text-gray-500">Consúltanos la disponibilidad.</p>
            ) : (
              <>
                <p className="mt-2 text-3xl font-extrabold text-azul-oscuro">
                  {curso.cuposDisponibles}
                  <span className="text-base font-semibold text-gray-400"> de {curso.cupo_total} disponibles</span>
                </p>
                <div className="mt-3 h-3 overflow-hidden rounded-full bg-gray-100">
                  <div
                    className={`barra h-full rounded-full ${cupos.lleno ? "bg-red-500" : cupos.porcentaje >= 80 ? "bg-orange-500" : "bg-emerald-500"}`}
                    style={{ width: `${cupos.porcentaje}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-gray-500">
                  {cupos.lleno ? "Grupo lleno: escríbenos y te avisamos si se abre otro." : "Cupos limitados para cuidar la calidad de cada clase."}
                </p>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <Lista titulo="Qué aprenderás" items={lineas(curso.temario)} color="bg-azul-brillante" />
          <Lista titulo="Requisitos" items={lineas(curso.requisitos)} color="bg-amber-500" />
          <Lista titulo="Qué debe llevar" items={lineas(curso.materiales)} color="bg-emerald-500" />
        </div>

        <div className="flex flex-col items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-azul-oscuro to-azul-brillante p-5 text-white sm:flex-row">
          <p className="text-center font-bold sm:text-left">
            ¿Te interesa? La inscripción se hace en el instituto, sin crear cuentas.
          </p>
          {enlace && (
            <a
              href={enlace}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#25D366] px-5 py-2.5 font-bold text-white shadow-lg transition-all hover:-translate-y-0.5 hover:bg-[#1ebe5a] active:scale-95"
            >
              <IconoWhatsApp className="h-5 w-5" /> Consultar por WhatsApp
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
