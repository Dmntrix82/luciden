"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { enviarSolicitud } from "@/lib/actions/solicitudes-docente";
import { ModalResultado } from "@/components/ui/ModalResultado";

const RAPIDOS = ["🖊 Marcadores", "📄 Hojas bond", "🧽 Borrador", "🖨 Fotocopias", "📽 Proyector", "🧹 Limpieza del aula"];

/** Pedido rápido desde el celular: se toca lo que falta, se completa y se envía. */
export function FormularioSolicitud({ cursos }: { cursos: { id: string; nombre: string }[] }) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [curso, setCurso] = useState(cursos.length === 1 ? cursos[0].id : "");
  const [resultado, setResultado] = useState<{ error?: string } | null>(null);
  const [enviando, iniciar] = useTransition();

  const agregar = (item: string) => {
    const limpio = item.replace(/^\S+\s/, "");
    setTexto((t) => (t.trim() ? `${t.trim()}, ${limpio.toLowerCase()}` : `Necesito: ${limpio.toLowerCase()}`));
  };

  function enviar() {
    iniciar(async () => {
      try {
        const r = await enviarSolicitud({ descripcion: texto, cursoId: curso || null });
        setResultado(r);
        if (!r.error) {
          setTexto("");
          router.refresh();
        }
      } catch {
        setResultado({ error: "No se pudo enviar. Revisa tu conexión e intenta otra vez." });
      }
    });
  }

  return (
    <div className="flex flex-col gap-4 rounded-3xl bg-white p-4 shadow-lg shadow-azul-medio/10 ring-1 ring-sky-100 sm:p-6">
      <div>
        <p className="mb-2 text-sm font-extrabold text-azul-oscuro">Toca lo que necesitas</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {RAPIDOS.map((r) => (
            <button key={r} type="button" onClick={() => agregar(r)} className="min-h-12 rounded-2xl bg-sky-50 px-3 py-2 text-sm font-bold text-azul-oscuro ring-1 ring-sky-100 transition-all active:scale-95 active:bg-sky-100">
              {r}
            </button>
          ))}
        </div>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-extrabold text-azul-oscuro">Detalle de tu pedido</span>
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={4}
          maxLength={500}
          placeholder="Ej. Necesito 2 marcadores (azul y negro) para el aula 2."
          className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-base shadow-sm focus:border-azul-brillante focus:outline-none focus:ring-2 focus:ring-azul-brillante/30"
        />
        <span className="self-end text-xs text-gray-400">{texto.length}/500</span>
      </label>

      {cursos.length > 0 && (
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-extrabold text-azul-oscuro">¿Para qué curso? (opcional)</span>
          <select value={curso} onChange={(e) => setCurso(e.target.value)} className="min-h-12 w-full rounded-2xl border border-gray-200 bg-white px-4 text-base shadow-sm">
            <option value="">Ninguno en particular</option>
            {cursos.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </label>
      )}

      <button
        type="button"
        onClick={enviar}
        disabled={enviando || texto.trim().length < 3}
        className="min-h-14 rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-600 text-lg font-extrabold text-white shadow-lg shadow-emerald-500/30 transition-all active:scale-[0.98] disabled:bg-none disabled:bg-gray-300 disabled:shadow-none"
      >
        {enviando ? "Enviando…" : "📨 Enviar a secretaría y dirección"}
      </button>

      <ModalResultado
        abierto={!!resultado}
        tipo={resultado?.error ? "error" : "exito"}
        titulo={resultado?.error ? "No se envió" : "¡Solicitud enviada!"}
        mensaje={resultado?.error ?? "La secretaría y la dirección ya pueden verla. Aquí abajo verás su respuesta."}
        onCerrar={() => setResultado(null)}
      />
    </div>
  );
}
