"use client";

import { useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { procesarImportacion, type LineaImportacion, type ResultadoImportacionMasiva } from "@/lib/actions/importacion";
import type { TipoImportacion } from "@/lib/importacion";

const TEXTOS = {
  estudiantes: { plural: "estudiantes", boton: "📥 Subir lista de estudiantes", ayuda: "Sube un Excel o CSV con todos los estudiantes de una vez." },
  docentes: { plural: "docentes", boton: "📥 Subir lista de docentes", ayuda: "Sube un Excel o CSV con todos los docentes de una vez." },
} as const;

function ListaLineas({ titulo, lineas, color }: { titulo: string; lineas: LineaImportacion[]; color: string }) {
  const [abierta, setAbierta] = useState(lineas.length <= 5);
  if (lineas.length === 0) return null;
  return (
    <div className={`rounded-2xl p-3 ring-1 ${color}`}>
      <button type="button" onClick={() => setAbierta(!abierta)} className="flex w-full items-center justify-between text-left text-sm font-extrabold">
        <span>
          {titulo} ({lineas.length})
        </span>
        <span aria-hidden>{abierta ? "▲" : "▼"}</span>
      </button>
      {abierta && (
        <ul className="mt-2 max-h-44 overflow-y-auto text-xs leading-relaxed">
          {lineas.map((l, i) => (
            <li key={i} className="border-t border-black/5 py-1">
              <b>Fila {l.fila}:</b> {l.texto}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function descargarCredenciales(creds: NonNullable<ResultadoImportacionMasiva["credenciales"]>) {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csv = "﻿" + ["Nombre;Usuario;Correo;Contraseña", ...creds.map((c) => [c.nombre, c.usuario, c.correo, c.password].map(esc).join(";"))].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "cuentas-docentes-luciden.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function SubirLista({ tipo }: { tipo: TipoImportacion }) {
  const router = useRouter();
  const t = TEXTOS[tipo];
  const [abierto, setAbierto] = useState(false);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [resultado, setResultado] = useState<ResultadoImportacionMasiva | null>(null);
  const [enProgreso, iniciar] = useTransition();
  const entrada = useRef<HTMLInputElement>(null);

  function cerrar() {
    if (enProgreso) return;
    setAbierto(false);
    if (resultado?.creados) router.refresh();
    setArchivo(null);
    setResultado(null);
  }

  function enviar(modo: "revisar" | "subir") {
    if (!archivo) return;
    const f = new FormData();
    f.set("archivo", archivo);
    iniciar(async () => {
      try {
        setResultado(await procesarImportacion(tipo, modo, f));
      } catch {
        setResultado({ error: "No se pudo procesar el archivo. Revisa tu conexión e inténtalo de nuevo." });
      }
    });
  }

  const subido = resultado?.modo === "subir" && resultado.creados !== undefined;
  const hayCreds = (resultado?.credenciales?.length ?? 0) > 0;

  return (
    <>
      <button type="button" title={t.ayuda} onClick={() => setAbierto(true)} className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 text-sm font-extrabold text-emerald-800 shadow-sm transition-all hover:-translate-y-0.5 active:scale-95">
        {t.boton}
      </button>
      {abierto &&
        createPortal(
          <div className="fixed inset-0 z-[100] grid place-items-center bg-azul-oscuro/50 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`Subir lista de ${t.plural}`} onClick={cerrar}>
            <div className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-start justify-between gap-3 border-b border-sky-100 px-5 py-4">
                <div>
                  <h3 className="text-lg font-extrabold text-azul-oscuro">Subir lista de {t.plural}</h3>
                  <p className="text-sm text-gray-600">Registra a todos de una sola vez desde Excel o CSV.</p>
                </div>
                <button type="button" onClick={cerrar} aria-label="Cerrar" className="h-9 w-9 shrink-0 rounded-xl text-xl text-gray-500 hover:bg-gray-100">
                  ✕
                </button>
              </div>

              <div className="flex flex-col gap-4 overflow-y-auto px-5 py-4">
                {!subido && (
                  <>
                    <section className="rounded-2xl bg-sky-50 p-3 ring-1 ring-sky-100">
                      <p className="text-sm font-extrabold text-azul-oscuro">1. Descarga la plantilla y llénala</p>
                      <p className="mt-0.5 text-xs text-gray-600">Una fila por persona. Las columnas naranjas son obligatorias. Trae instrucciones y listas desplegables.</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <a href={`/api/plantilla/${tipo}`} className="rounded-xl bg-emerald-500 px-3 py-2 text-sm font-extrabold text-white shadow active:scale-95">
                          📗 Plantilla Excel
                        </a>
                        <a href={`/api/plantilla/${tipo}?formato=csv`} className="rounded-xl bg-white px-3 py-2 text-sm font-extrabold text-azul-oscuro shadow ring-1 ring-sky-200 active:scale-95">
                          📄 Plantilla CSV
                        </a>
                      </div>
                    </section>

                    <section>
                      <p className="text-sm font-extrabold text-azul-oscuro">2. Elige el archivo lleno</p>
                      <input
                        ref={entrada}
                        type="file"
                        accept=".xlsx,.csv"
                        onChange={(e) => {
                          setArchivo(e.target.files?.[0] ?? null);
                          setResultado(null);
                        }}
                        className="mt-1 block w-full text-sm file:mr-3 file:rounded-xl file:border-0 file:bg-sky-100 file:px-4 file:py-2.5 file:text-sm file:font-bold file:text-azul-oscuro"
                      />
                      <button type="button" disabled={!archivo || enProgreso} onClick={() => enviar("revisar")} className="mt-2 min-h-11 rounded-xl bg-azul-brillante px-5 text-sm font-extrabold text-white shadow active:scale-95 disabled:opacity-50">
                        {enProgreso && resultado === null ? "Revisando…" : "🔍 Revisar archivo"}
                      </button>
                      <p className="mt-1 text-xs text-gray-500">Todavía no se guarda nada: primero verás qué entendió el sistema.</p>
                    </section>
                  </>
                )}

                {resultado?.error && <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700 ring-1 ring-rose-200">{resultado.error}</p>}

                {resultado && !resultado.error && (
                  <section className="flex flex-col gap-3">
                    {subido ? (
                      <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-base font-extrabold text-emerald-800 ring-1 ring-emerald-200">
                        ✔ Se registraron {resultado.creados} {t.plural}. Ya aparecen en el sistema.
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-2xl bg-emerald-50 p-2 ring-1 ring-emerald-200">
                          <p className="text-2xl font-black text-emerald-700">{resultado.listos}</p>
                          <p className="text-xs font-bold text-emerald-800">Listos para subir</p>
                        </div>
                        <div className="rounded-2xl bg-amber-50 p-2 ring-1 ring-amber-200">
                          <p className="text-2xl font-black text-amber-700">{resultado.omitidos?.length ?? 0}</p>
                          <p className="text-xs font-bold text-amber-800">Ya registrados</p>
                        </div>
                        <div className="rounded-2xl bg-rose-50 p-2 ring-1 ring-rose-200">
                          <p className="text-2xl font-black text-rose-700">{resultado.errores?.length ?? 0}</p>
                          <p className="text-xs font-bold text-rose-800">Con errores</p>
                        </div>
                      </div>
                    )}

                    {!subido && (resultado.vista?.length ?? 0) > 0 && (
                      <div className="rounded-2xl bg-sky-50 p-3 ring-1 ring-sky-100">
                        <p className="text-xs font-extrabold text-azul-oscuro">Así se entendió el archivo{(resultado.listos ?? 0) > (resultado.vista?.length ?? 0) ? ` (primeros ${resultado.vista?.length})` : ""}:</p>
                        <ul className="mt-1 text-xs text-gray-700">
                          {resultado.vista!.map((l) => (
                            <li key={l.fila}>• {l.texto}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <ListaLineas titulo="Con errores (no se suben; corrígelos en el archivo)" lineas={resultado.errores ?? []} color="bg-rose-50 text-rose-800 ring-rose-200" />
                    <ListaLineas titulo="Ya estaban registrados (no se duplican)" lineas={resultado.omitidos ?? []} color="bg-amber-50 text-amber-900 ring-amber-200" />
                    {(resultado.avisos?.length ?? 0) > 0 && (
                      <ul className="rounded-2xl bg-sky-50 p-3 text-xs text-gray-700 ring-1 ring-sky-100">
                        {resultado.avisos!.map((a, i) => (
                          <li key={i}>ⓘ {a}</li>
                        ))}
                      </ul>
                    )}

                    {hayCreds && (
                      <div className="rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-300">
                        <p className="text-sm font-extrabold text-amber-900">🔑 Usuarios y contraseñas de los docentes</p>
                        <p className="text-xs text-amber-900">Se muestran UNA sola vez. Descárgalas ahora y entrégaselas a cada docente; no se pueden volver a ver (solo restablecer).</p>
                        <div className="mt-2 max-h-40 overflow-auto rounded-xl bg-white text-xs ring-1 ring-amber-200">
                          <table className="w-full">
                            <thead>
                              <tr className="bg-amber-100 text-left">
                                <th className="px-2 py-1">Docente</th>
                                <th className="px-2 py-1">Usuario</th>
                                <th className="px-2 py-1">Contraseña</th>
                              </tr>
                            </thead>
                            <tbody>
                              {resultado.credenciales!.map((c) => (
                                <tr key={c.usuario} className="border-t border-amber-100">
                                  <td className="px-2 py-1">{c.nombre}</td>
                                  <td className="px-2 py-1 font-mono">{c.usuario}</td>
                                  <td className="select-all px-2 py-1 font-mono">{c.password}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <button type="button" onClick={() => descargarCredenciales(resultado.credenciales!)} className="mt-2 min-h-11 rounded-xl bg-amber-400 px-4 text-sm font-extrabold text-azul-oscuro shadow active:scale-95">
                          ⬇ Descargar usuarios y contraseñas (CSV)
                        </button>
                      </div>
                    )}
                  </section>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-sky-100 px-5 py-3">
                {!subido && resultado && !resultado.error && (resultado.listos ?? 0) > 0 && (
                  <button type="button" disabled={enProgreso} onClick={() => enviar("subir")} className="min-h-12 rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-6 text-base font-extrabold text-white shadow-lg active:scale-95 disabled:opacity-60">
                    {enProgreso ? "Subiendo… no cierres esta ventana" : `✔ Subir ${resultado.listos} ${t.plural}`}
                  </button>
                )}
                <button type="button" onClick={cerrar} disabled={enProgreso} className="min-h-12 rounded-2xl bg-gray-100 px-5 text-sm font-bold text-gray-700 disabled:opacity-50">
                  {subido ? "Listo" : "Cancelar"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
