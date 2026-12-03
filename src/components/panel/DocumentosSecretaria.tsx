import type { Secretaria } from "@/types/database";

/** Qué documentos entregó la secretaria y cuáles faltan. */
export function DocumentosSecretaria({ secretaria }: { secretaria: Secretaria | undefined | null }) {
  const documentos = [
    ["CV", secretaria?.documento_cv],
    ["Carnet", secretaria?.documento_carnet],
    ["Contrato", secretaria?.documento_contrato],
  ] as const;
  return (
    <ul className="flex flex-wrap gap-2">
      {documentos.map(([nombre, entregado]) => (
        <li key={nombre} className={`rounded-full px-3 py-1 text-xs font-extrabold ${entregado ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
          {entregado ? "✓" : "✕"} {nombre} {entregado ? "entregado" : "falta"}
        </li>
      ))}
    </ul>
  );
}
