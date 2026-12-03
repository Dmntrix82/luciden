"use client";

import { useState, useSyncExternalStore } from "react";

const CLAVE = "luciden-ultimo-respaldo";
const AVISO = "luciden-respaldo-cambio";

const suscribir = (f: () => void) => {
  window.addEventListener(AVISO, f);
  return () => window.removeEventListener(AVISO, f);
};
const leer = () => {
  const v = Number(localStorage.getItem(CLAVE) ?? 0);
  return v ? Math.floor((Date.now() - v) / 86_400_000) : -1;
};

/** Respaldo mensual: copia completa en Excel y reporte del mes en PDF. */
export function BotonRespaldo() {
  // -2 = aún no se sabe (servidor); -1 = nunca en este equipo
  const dias = useSyncExternalStore(suscribir, leer, () => -2);
  const [excel, setExcel] = useState<"listo" | "bajando" | "ok" | "error">("listo");
  const urgente = dias === -1 || dias >= 30;

  async function bajarExcel() {
    setExcel("bajando");
    try {
      const r = await fetch("/api/respaldo", { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = r.headers.get("Content-Disposition")?.match(/filename="(.+)"/)?.[1] ?? "respaldo-luciden.xlsx";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      localStorage.setItem(CLAVE, String(Date.now()));
      window.dispatchEvent(new Event(AVISO));
      setExcel("ok");
    } catch {
      setExcel("error");
    }
  }

  return (
    <section className={`relative overflow-hidden rounded-3xl p-5 text-white shadow-xl sm:p-6 ${urgente ? "bg-gradient-to-r from-orange-500 via-rose-500 to-red-600 shadow-red-500/30" : "bg-gradient-to-r from-emerald-500 to-teal-600 shadow-emerald-500/30"}`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-1 basis-64 items-center gap-4">
          <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/20 text-3xl ring-2 ring-white/40 ${urgente ? "animate-pulse" : ""}`} aria-hidden>
            💾
          </span>
          <div>
            <h2 className="text-xl font-extrabold">Respaldo mensual</h2>
            <p className="text-sm font-semibold text-white/90">
              {dias === -2 ? "Guarda una copia de los datos cada mes." : dias === -1 ? "Aún no hiciste ningún respaldo en este equipo." : dias === 0 ? "✓ Respaldaste hoy." : `Último respaldo en este equipo: hace ${dias} día(s).`}
            </p>
          </div>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <button type="button" onClick={() => void bajarExcel()} disabled={excel === "bajando"} className="min-h-14 rounded-2xl bg-white px-5 text-base font-extrabold text-azul-oscuro shadow-lg transition-all hover:-translate-y-0.5 active:scale-95 disabled:opacity-70">
            {excel === "bajando" ? "Preparando…" : excel === "ok" ? "✓ 1. Excel descargado" : "⬇ 1. Descargar Excel"}
          </button>
          <a href="/imprimir-reporte" target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center justify-center rounded-2xl bg-amber-300 px-5 text-base font-extrabold text-azul-oscuro shadow-lg transition-all hover:-translate-y-0.5 active:scale-95">
            📄 2. Reporte mensual PDF
          </a>
        </div>
      </div>
      {excel === "error" && (
        <p className="mt-3 rounded-xl bg-white/95 px-3 py-2 text-sm font-bold text-red-700" role="alert">
          No se pudo crear el Excel. Revisa tu internet e inténtalo otra vez.
        </p>
      )}
      <p className="mt-3 text-xs font-semibold text-white/85">Guarda los archivos en una carpeta segura o en Google Drive: contienen datos personales.</p>
    </section>
  );
}
