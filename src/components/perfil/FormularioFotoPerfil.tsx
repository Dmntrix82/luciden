"use client";

import { useRef, useState } from "react";
import { subirFotoPerfil } from "@/lib/actions/perfil";
import { useFormularioEstable } from "@/components/ui/useFormularioEstable";

/** Foto grande de la tarjeta de identidad, con botón para cambiarla. */
export function FormularioFotoPerfil({ fotoUrl, nombreCompleto }: { fotoUrl: string | null; nombreCompleto: string | null }) {
  const { alEnviar, enProgreso, modal } = useFormularioEstable(subirFotoPerfil);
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

  const urlMostrada = previewUrl ?? fotoUrl;
  const inicial = (nombreCompleto ?? "?").trim().charAt(0).toUpperCase();

  return (
    <form onSubmit={alEnviar} noValidate className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        aria-label="Cambiar foto de perfil"
        className="group relative h-32 w-32 overflow-hidden rounded-full bg-white/20 shadow-2xl ring-4 ring-white/70 transition-transform hover:scale-105 active:scale-95 sm:h-36 sm:w-36"
      >
        {urlMostrada ? (
          // eslint-disable-next-line @next/next/no-img-element -- puede ser una URL blob: de previsualización local
          <img src={urlMostrada} alt="Foto de perfil" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-amber-300 to-orange-500 text-5xl font-extrabold text-white">{inicial}</span>
        )}
        <span className="absolute inset-x-0 bottom-0 bg-black/55 py-1.5 text-xs font-bold text-white opacity-90 transition-opacity group-hover:opacity-100">📷 Cambiar</span>
      </button>
      <input ref={inputRef} type="file" name="archivo" accept="image/png,image/jpeg,image/webp,image/gif" onChange={manejarSeleccion} className="hidden" />
      {previewUrl && (
        <button
          type="submit"
          disabled={enProgreso}
          className="entrada rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-5 py-2 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/30 transition-all active:scale-95 disabled:opacity-60"
        >
          {enProgreso ? "Guardando…" : "💾 Guardar foto"}
        </button>
      )}
      {modal}
    </form>
  );
}
