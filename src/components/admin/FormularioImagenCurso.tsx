"use client";

import { useActionState, useRef, useState } from "react";
import { subirImagenCurso } from "@/lib/actions/cursos";
import { Boton } from "@/components/ui/Boton";
import { Mensaje } from "@/components/ui/Mensaje";
import type { EstadoFormulario } from "@/lib/actions/auth";

const estadoInicial: EstadoFormulario = {};

export function FormularioImagenCurso({ cursoId, imagenUrl }: { cursoId: string; imagenUrl: string | null }) {
  const [estado, accionFormulario, enProgreso] = useActionState(subirImagenCurso, estadoInicial);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function manejarSeleccion(evento: React.ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0];
    if (!archivo) return;
    setPreviewUrl((anterior) => {
      if (anterior) URL.revokeObjectURL(anterior);
      return URL.createObjectURL(archivo);
    });
  }

  const urlMostrada = previewUrl ?? imagenUrl;

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-6">
      <h2 className="font-semibold text-azul-oscuro">Imagen / afiche del curso</h2>
      <p className="mt-1 text-xs text-gray-500">
        Ideal: 1080 × 1350 px (el formato vertical de sus afiches). Máximo 3 MB.
      </p>
      <div className="relative mt-3 h-80 w-full overflow-hidden rounded-md bg-gris-claro">
        {urlMostrada ? (
          // eslint-disable-next-line @next/next/no-img-element -- puede ser una URL blob: de previsualización local
          <img src={urlMostrada} alt="Afiche del curso" className="h-full w-full object-contain" />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-gray-400">Sin imagen</div>
        )}
      </div>
      <form action={accionFormulario} className="mt-4 flex flex-col gap-3">
        <input type="hidden" name="id" value={cursoId} />
        {estado.error && <Mensaje tipo="error" texto={estado.error} />}
        {estado.exito && <Mensaje tipo="exito" texto={estado.exito} />}
        <input
          ref={inputRef}
          type="file"
          name="archivo"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={manejarSeleccion}
          required
          className="hidden"
        />
        <div className="flex gap-2">
          <Boton type="button" variante="secundario" onClick={() => inputRef.current?.click()}>
            Cargar imagen
          </Boton>
          <Boton type="submit" disabled={enProgreso || !previewUrl}>
            {enProgreso ? "Guardando..." : "Guardar cambios"}
          </Boton>
        </div>
      </form>
    </div>
  );
}
