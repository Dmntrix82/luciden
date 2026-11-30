"use client";

export function BotonImprimir() {
  return (
    <button type="button" onClick={() => window.print()} className="rounded-xl bg-amber-400 px-5 py-2 text-sm font-extrabold text-azul-oscuro shadow active:scale-95">
      🖨 Imprimir / Guardar PDF
    </button>
  );
}
