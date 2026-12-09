/** Supabase entrega como máximo 1000 filas por consulta: se pide por tandas para no dejar nada fuera. */
export async function todasLasFilas<T>(pedir: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error?: { message: string } | null }>) {
  const filas: T[] = [];
  let error: { message: string } | null = null;
  for (let i = 0; ; i += 1000) {
    const r = await pedir(i, i + 999);
    if (r.error) {
      error = r.error;
      break;
    }
    filas.push(...(r.data ?? []));
    if (!r.data || r.data.length < 1000) break;
  }
  return { data: filas, error };
}
