/** Tipo de dato de un campo editable: define cómo se valida al guardar. */
export type TipoCampo = "texto" | "numero" | "enlace" | "telefono" | "correo" | "ubicacion";

export interface CampoTexto {
  seccion: string;
  clave: string;
  etiqueta: string;
  porDefecto: string;
  multilinea?: boolean;
  tipo?: TipoCampo;
}

export interface CampoImagen {
  seccion: string;
  clave: string;
  etiqueta: string;
  descripcion?: string;
  recomendacion?: string;
}

export interface CampoColor {
  clave: string;
  etiqueta: string;
  porDefecto: string;
}

export const SECCION_PALETA = "paleta";
export const SECCION_TIPOGRAFIA = "tipografia";
export const CLAVE_FUENTE_PERSONALIZADA = "fuente_personalizada_url";
export const CLAVE_TAMANO_BASE = "tamano_base";

const t = (seccion: string, clave: string, etiqueta: string, porDefecto: string, extra: Partial<CampoTexto> = {}): CampoTexto => ({
  seccion,
  clave,
  etiqueta,
  porDefecto,
  ...extra,
});

/** Todos los textos que la secretaría y la dirección pueden cambiar con el lápiz de la página pública. */
export const CAMPOS_TEXTO: CampoTexto[] = [
  // Portada
  t("hero", "titulo", "Título principal", "Instituto LUCIDEN"),
  t("hero", "subtitulo", "Subtítulo", "Educación con Excelencia"),

  // Inicio: cifras
  t("inicio", "cifra_anos", "Años de trayectoria (número)", "12", { tipo: "numero" }),
  t("inicio", "cifra_anos_texto", "Texto bajo los años", "años de trayectoria"),
  t("inicio", "cifra_cursos", "Cantidad de cursos (número; vacío = se cuenta solo)", "", { tipo: "numero" }),
  t("inicio", "cifra_cursos_texto", "Texto bajo los cursos", "cursos disponibles"),
  t("inicio", "cifra_certificados", "Estudiantes certificados (número)", "1500", { tipo: "numero" }),
  t("inicio", "cifra_certificados_texto", "Texto bajo los certificados", "estudiantes certificados"),
  t("inicio", "cifra_docentes", "Cantidad de docentes (número; vacío = se cuenta solo)", "", { tipo: "numero" }),
  t("inicio", "cifra_docentes_texto", "Texto bajo los docentes", "docentes titulados"),

  // Inicio: confianza
  t("inicio", "confianza_etiqueta", "Etiqueta de la sección de confianza", "Por qué elegirnos"),
  t("inicio", "confianza_titulo", "Título de la sección de confianza", "Un instituto en el que puedes confiar"),
  t("inicio", "confianza_subtitulo", "Frase bajo el título", "Más de 12 años formando estudiantes con seriedad, método y mucho cariño.", { multilinea: true }),
  t("inicio", "confianza_1_titulo", "Tarjeta 1 · título", "Certificados con Resolución Ministerial"),
  t("inicio", "confianza_1_texto", "Tarjeta 1 · texto", "Nuestros certificados cuentan con respaldo oficial del Ministerio de Educación.", { multilinea: true }),
  t("inicio", "confianza_2_titulo", "Tarjeta 2 · título", "Docentes titulados"),
  t("inicio", "confianza_2_texto", "Tarjeta 2 · texto", "Profesionales con formación y experiencia comprobada en cada área.", { multilinea: true }),
  t("inicio", "confianza_3_titulo", "Tarjeta 3 · título", "Grupos reducidos"),
  t("inicio", "confianza_3_texto", "Tarjeta 3 · texto", "Cupos limitados para que cada estudiante reciba atención personalizada.", { multilinea: true }),
  t("inicio", "confianza_4_titulo", "Tarjeta 4 · título", "Familias informadas"),
  t("inicio", "confianza_4_texto", "Tarjeta 4 · texto", "Avisos por WhatsApp y atención directa de nuestra secretaría.", { multilinea: true }),

  // Inicio: certificación
  t("inicio", "certificado_etiqueta", "Certificación · etiqueta", "Certificación oficial"),
  t("inicio", "certificado_titulo", "Certificación · título", "Certificados con Resolución Ministerial"),
  t(
    "inicio",
    "certificado_texto",
    "Certificación · texto",
    "Nuestros estudiantes reciben certificados con respaldo oficial (Res. Min. 0234/26), válidos para acreditar su formación. Ya hemos certificado a más de 1.500 estudiantes.",
    { multilinea: true }
  ),

  // Inicio: cursos y llamada final
  t("inicio", "destacados_etiqueta", "Cursos · etiqueta", "Nuestra oferta"),
  t("inicio", "destacados_titulo", "Cursos · título", "Nuestros cursos"),
  t("inicio", "cta_titulo", "Llamada final · título", "Te esperamos en LUCIDEN"),
  t("inicio", "cta_texto", "Llamada final · texto", "No necesitas registrarte: escríbenos o visítanos y te ayudamos a elegir el curso ideal.", { multilinea: true }),

  // Cursos
  t("cursos_pagina", "descripcion", "Cursos · descripción de la página", "Toca cualquier curso para ver su detalle completo: edades, horarios, cupos, requisitos y docente.", { multilinea: true }),

  // Nosotros
  t("nosotros", "titulo", "Título de la sección Nosotros", "Sobre nosotros"),
  t("nosotros", "descripcion", "Nosotros · descripción de la página", "Conoce nuestra historia, lo que nos mueve y a las personas que hacen posible LUCIDEN.", { multilinea: true }),
  t(
    "nosotros",
    "quienes_somos",
    "¿Quiénes somos? · primer párrafo",
    "El Instituto LUCIDEN es un centro de formación complementaria donde niños, jóvenes y adultos desarrollan sus talentos con docentes titulados, grupos reducidos y un acompañamiento cercano a cada familia. Desde hace más de una década trabajamos para que aprender sea una experiencia motivadora, práctica y con resultados reales.",
    { multilinea: true }
  ),
  t(
    "nosotros",
    "texto",
    "¿Quiénes somos? · segundo párrafo",
    "En el Instituto LUCIDEN ofrecemos programas de formación técnica y profesional, con un enfoque práctico orientado a la empleabilidad.",
    { multilinea: true }
  ),
  t("nosotros", "valores", "Valores (separados por coma)", "Responsabilidad, Respeto, Excelencia, Compromiso, Cercanía"),
  t(
    "nosotros",
    "mision",
    "Misión",
    "Brindar una formación de calidad, con valores y método, que potencie las capacidades de cada estudiante y le abra puertas hacia su futuro académico y profesional.",
    { multilinea: true }
  ),
  t(
    "nosotros",
    "vision",
    "Visión",
    "Ser el instituto de referencia en La Paz por su excelencia académica, su calidez humana y la confianza que depositan en nosotros las familias.",
    { multilinea: true }
  ),

  // Contacto
  t("contacto", "descripcion", "Contacto · descripción de la página", "No necesitas registrarte: escríbenos, llámanos o visítanos y te orientamos para elegir el curso ideal.", { multilinea: true }),
  t("contacto", "direccion", "Dirección", "Villa Adela, Plaza del Policía, frente al Banco FIE"),
  t("contacto", "mapa_enlace", "Enlace de Google Maps (botón «Cómo llegar»)", "https://maps.app.goo.gl/BRdamJLaWGxKZMXt9", { tipo: "enlace" }),
  t("contacto", "mapa_ubicacion", "Ubicación del mapa (coordenadas, ej. -16.52,-68.21)", "-16.522151,-68.210224", { tipo: "ubicacion" }),
  t("contacto", "telefono", "Teléfono", "", { tipo: "telefono" }),
  t("contacto", "whatsapp", "WhatsApp (solo números, ej. 78716424)", "78716424", { tipo: "telefono" }),
  t("contacto", "catalogo", "Catálogo de WhatsApp (enlace)", "https://wa.me/c/59178716424", { tipo: "enlace" }),
  t("contacto", "facebook", "Facebook (enlace)", "", { tipo: "enlace" }),
  t("contacto", "instagram", "Instagram (enlace)", "", { tipo: "enlace" }),
  t("contacto", "tiktok", "TikTok (enlace)", "", { tipo: "enlace" }),
  t("contacto", "email", "Correo de contacto", "", { tipo: "correo" }),
  t("contacto", "horario", "Horario de atención", "", { multilinea: true }),

  // Pie de página
  t("footer", "descripcion", "Pie de página · descripción", "Formando estudiantes con dedicación, acompañamiento cercano y excelencia académica.", { multilinea: true }),
];

/** Datos de contacto que se pueden mostrar u ocultar con un interruptor (clave + "_activo"). */
export const CLAVES_CON_INTERRUPTOR: Record<string, string[]> = {
  contacto: ["whatsapp", "telefono", "email", "facebook", "instagram", "tiktok", "catalogo", "direccion", "horario", "mapa_enlace"],
};

export function campoEditable(seccion: string, clave: string): CampoTexto | undefined {
  return CAMPOS_TEXTO.find((c) => c.seccion === seccion && c.clave === clave);
}

export const CAMPOS_IMAGEN: CampoImagen[] = [
  {
    seccion: "general",
    clave: "logo",
    etiqueta: "Logo del instituto",
    recomendacion: "Tamaño recomendado: 400 × 400 px (cuadrado), menos de 200 KB.",
  },
  {
    seccion: "hero",
    clave: "imagen_fondo",
    etiqueta: "Imagen de portada",
    recomendacion: "Tamaño recomendado: 1600 × 800 px (ancha), menos de 400 KB.",
  },
];

export const CAMPOS_COLOR: CampoColor[] = [
  { clave: "color_azul_oscuro", etiqueta: "Azul oscuro", porDefecto: "#041b73" },
  { clave: "color_azul_medio", etiqueta: "Azul medio", porDefecto: "#0236a2" },
  { clave: "color_azul_brillante", etiqueta: "Azul brillante", porDefecto: "#0250ce" },
  { clave: "color_blanco", etiqueta: "Blanco", porDefecto: "#fbfcfc" },
];

export const SLOGAN_LUCIDEN = "Educación con Excelencia";
