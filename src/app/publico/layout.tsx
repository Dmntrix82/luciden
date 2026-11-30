import { Suspense } from "react";
import { BarraVolverPanel } from "@/components/publico/BarraVolverPanel";
import { ModoEdicionProvider } from "@/components/publico/EdicionSitio";
import { Navbar } from "@/components/publico/Navbar";
import { Footer } from "@/components/publico/Footer";
import { PantallaIntro } from "@/components/publico/PantallaIntro";
import { obtenerMapaContenido } from "@/lib/contenido";

export default async function LayoutPublico({ children }: { children: React.ReactNode }) {
  const mapa = await obtenerMapaContenido();
  return (
    <ModoEdicionProvider>
      <PantallaIntro />
      <Suspense fallback={null}>
        <BarraVolverPanel />
      </Suspense>
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer mapa={mapa} />
    </ModoEdicionProvider>
  );
}
