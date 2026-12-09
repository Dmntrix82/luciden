import { redirect } from "next/navigation";

/** La dirección usa la misma ficha que la secretaría: ahí se cobra, se inscribe y se edita. */
export default async function PaginaEstudianteDireccion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/secretaria/estudiantes/${encodeURIComponent(id)}`);
}
