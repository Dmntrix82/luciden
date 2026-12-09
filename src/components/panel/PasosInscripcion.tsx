/** Muestra en qué paso va: registrar a la persona → elegir curso → cobrar. */
export function PasosInscripcion({ paso }: { paso: 1 | 2 | 3 }) {
  return (
    <ol className="mb-3 grid grid-cols-3 gap-2 text-center text-xs font-extrabold sm:text-sm">
      {["Sus datos", "Elegir curso", "Cobrar"].map((t, i) => (
        <li key={t} aria-current={paso === i + 1 ? "step" : undefined} className={`rounded-2xl px-2 py-2.5 ${paso === i + 1 ? "bg-azul-brillante text-white shadow-lg" : paso > i + 1 ? "bg-emerald-100 text-emerald-700" : "bg-white text-gray-400 ring-1 ring-sky-100"}`}>
          {paso > i + 1 ? "✓" : i + 1}. {t}
        </li>
      ))}
    </ol>
  );
}
