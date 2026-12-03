import type { MetadataRoute } from "next";

/** Permite «Instalar app» desde el navegador: abre directo en el inicio de sesión y recuerda la sesión. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Instituto LUCIDEN",
    short_name: "LUCIDEN",
    start_url: "/login",
    scope: "/",
    display: "standalone",
    background_color: "#041b73",
    theme_color: "#041b73",
    lang: "es",
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icono-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
