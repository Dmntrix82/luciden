import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Oculta el botón "N" de desarrollo que aparece en la esquina (solo existe en `next dev`).
  devIndicators: false,
  poweredByHeader: false,
  // Netlify define NETLIFY=true al compilar
  env: { PLATAFORMA: process.env.NETLIFY ? "netlify" : "" },
  // Las fotos de perfil (hasta 3 MB) viajan por una acción del servidor; por defecto el límite es 1 MB.
  // Vercel acepta cuerpos de hasta 4,5 MB, así que 4 MB deja margen.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Nadie puede incrustar el sistema en otra página (clickjacking)
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
    ];
  },
};

export default nextConfig;
