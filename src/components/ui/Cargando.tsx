/** Se muestra al instante mientras el servidor prepara una pantalla. */
export function Cargando() {
  return (
    <div className="flex flex-col items-center gap-4 py-20" role="status">
      <span className="h-12 w-12 animate-spin rounded-full border-4 border-sky-100 border-t-azul-brillante" />
      <p className="text-base font-extrabold text-azul-oscuro">Cargando, espera un momento…</p>
    </div>
  );
}
