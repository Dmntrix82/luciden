"use client";

import { RESOLUCION_LUCIDEN } from "@/lib/contenido-config";
import Image from "next/image";
import { useEffect, useState } from "react";

const CLAVE = "luciden-intro-visto";
const DURACION_MS = 2900;

/**
 * Pantalla de bienvenida: el logo aparece al centro con un anillo que se dibuja,
 * y luego se desvanece. Solo animaciones CSS (opacity/transform) y se desmonta al
 * terminar, así no consume memoria. Se muestra una vez por sesión.
 */
export function PantallaIntro() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const yaVisto = !!sessionStorage.getItem(CLAVE);
    const t = setTimeout(
      () => {
        sessionStorage.setItem(CLAVE, "1");
        setVisible(false);
      },
      yaVisto ? 0 : DURACION_MS,
    );
    return () => clearTimeout(t);
  }, []);

  if (!visible) return null;

  return (
    <div className="intro" aria-hidden="true">
      <div className="intro-contenido">
        <div className="intro-logo-caja">
          <span className="intro-resplandor" />
          <svg className="intro-anillo" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="47" />
          </svg>
          <Image
            src="/logo-luciden-web.webp"
            alt=""
            width={132}
            height={132}
            className="intro-logo"
            unoptimized
            priority
          />
        </div>
        <p className="intro-nombre">Instituto LUCIDEN</p>
        <p className="intro-slogan">Educación con Excelencia</p>
        <p className="intro-slogan" style={{ fontSize: "0.85rem", fontWeight: 700, color: "#fde68a" }}>
          {RESOLUCION_LUCIDEN}
        </p>
        <span className="intro-barra" />
      </div>
    </div>
  );
}
