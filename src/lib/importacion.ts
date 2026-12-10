/**
 * Subida masiva de estudiantes y docentes desde Excel o CSV. Parte común y sin base de datos:
 * definición de columnas (para la plantilla y para reconocer el archivo) y validaciones.
 */
import { normalizarEncabezado, normalizarFecha } from "@/lib/csv";

export type TipoImportacion = "estudiantes" | "docentes";

export interface ColumnaImportacion {
  clave: string;
  etiqueta: string;
  /** Otros nombres con que se reconoce la columna (ya normalizados: minúsculas, sin tildes, con _). */
  alias: string[];
  obligatoria?: boolean;
  /** Ejemplo y explicación para la hoja de instrucciones. */
  ejemplo: string;
  ayuda: string;
  /** Se guarda como texto en Excel (cédulas y celulares no pierden ceros). */
  texto?: boolean;
}

export const COLUMNAS_ESTUDIANTES: ColumnaImportacion[] = [
  { clave: "apellido_paterno", etiqueta: "Apellido paterno", alias: ["apellido_paterno", "paterno", "primer_apellido"], obligatoria: true, ejemplo: "Mamani", ayuda: "Obligatorio (basta con un apellido)." },
  { clave: "apellido_materno", etiqueta: "Apellido materno", alias: ["apellido_materno", "materno", "segundo_apellido"], ejemplo: "Quispe", ayuda: "Si no tiene, déjalo vacío." },
  { clave: "nombres", etiqueta: "Nombres", alias: ["nombres", "nombre", "nombre_s"], obligatoria: true, ejemplo: "Juan Carlos", ayuda: "Obligatorio." },
  { clave: "sexo", etiqueta: "Sexo", alias: ["sexo", "genero"], ejemplo: "Masculino", ayuda: "Masculino o Femenino (también vale M o F)." },
  { clave: "fecha_nacimiento", etiqueta: "Fecha de nacimiento", alias: ["fecha_de_nacimiento", "fecha_nacimiento", "nacimiento"], ejemplo: "14/03/2005", ayuda: "Día/mes/año (también vale 2005-03-14)." },
  { clave: "cedula_identidad", etiqueta: "Cédula de identidad", alias: ["cedula_de_identidad", "cedula_identidad", "cedula", "ci", "carnet", "carnet_de_identidad"], ejemplo: "12345678", ayuda: "Sin puntos ni espacios. Evita registrar dos veces a la misma persona.", texto: true },
  { clave: "celular", etiqueta: "Celular", alias: ["celular", "telefono", "celular_1", "numero_de_celular", "whatsapp"], ejemplo: "78716424", ayuda: "Número principal (para avisos por WhatsApp).", texto: true },
  { clave: "celular_2", etiqueta: "Celular 2", alias: ["celular_2", "telefono_2", "celular_del_apoderado", "celular_apoderado", "celular_familiar"], ejemplo: "72233445", ayuda: "Otro número (papá, mamá, apoderado). Opcional.", texto: true },
  { clave: "direccion", etiqueta: "Dirección", alias: ["direccion", "domicilio"], ejemplo: "Villa Adela, calle 5", ayuda: "Opcional." },
  { clave: "correo", etiqueta: "Correo", alias: ["correo", "correo_electronico", "email", "e_mail"], ejemplo: "juan@gmail.com", ayuda: "Opcional." },
  { clave: "colegio", etiqueta: "Colegio", alias: ["colegio", "unidad_educativa"], ejemplo: "U.E. Villa Adela", ayuda: "Opcional." },
  { clave: "curso", etiqueta: "Curso", alias: ["curso", "curso_en_el_que_se_inscribe", "inscrito_en"], ejemplo: "Inglés Medio", ayuda: "Nombre del curso tal como está en el sistema (en la plantilla sale una lista). Si lo dejas vacío, solo se registra a la persona." },
  { clave: "mensualidad", etiqueta: "Mensualidad (Bs)", alias: ["mensualidad", "mensualidad_bs", "precio", "precio_mensual"], ejemplo: "150", ayuda: "Si la dejas vacía se usa el precio del curso." },
  { clave: "fecha_inscripcion", etiqueta: "Fecha de inscripción", alias: ["fecha_de_inscripcion", "fecha_inscripcion", "inscripcion", "fecha_de_inicio", "fecha_inicio"], ejemplo: "02/02/2026", ayuda: "Desde cuándo cursa (el cobro cuenta desde ese día). Si la dejas vacía, hoy." },
  { clave: "observaciones", etiqueta: "Observaciones", alias: ["observaciones", "notas", "comentarios"], ejemplo: "", ayuda: "Opcional." },
];

export const COLUMNAS_DOCENTES: ColumnaImportacion[] = [
  { clave: "nombres", etiqueta: "Nombres", alias: ["nombres", "nombre", "nombre_s"], obligatoria: true, ejemplo: "María Elena", ayuda: "Obligatorio." },
  { clave: "apellidos", etiqueta: "Apellidos", alias: ["apellidos", "apellido"], obligatoria: true, ejemplo: "Condori Rojas", ayuda: "Obligatorio." },
  { clave: "email", etiqueta: "Correo electrónico", alias: ["correo_electronico", "correo", "email", "e_mail"], obligatoria: true, ejemplo: "maria@gmail.com", ayuda: "Obligatorio: es su cuenta de acceso. No puede repetirse." },
  { clave: "celular", etiqueta: "Celular", alias: ["celular", "telefono", "whatsapp"], ejemplo: "70011223", ayuda: "Opcional.", texto: true },
  { clave: "carnet_identidad", etiqueta: "Cédula de identidad", alias: ["cedula_de_identidad", "cedula_identidad", "cedula", "ci", "carnet", "carnet_de_identidad"], ejemplo: "7654321", ayuda: "Opcional.", texto: true },
  { clave: "direccion", etiqueta: "Dirección", alias: ["direccion", "domicilio"], ejemplo: "Av. Panamericana 123", ayuda: "Opcional." },
  { clave: "curso", etiqueta: "Curso que dicta", alias: ["curso", "curso_que_dicta", "materia"], ejemplo: "Inglés Medio", ayuda: "Opcional. Si el curso aún no tiene docente, se lo asigna." },
  { clave: "fecha_inicio", etiqueta: "Fecha de inicio", alias: ["fecha_de_inicio", "fecha_inicio", "inicio_de_contrato"], ejemplo: "01/02/2026", ayuda: "Opcional." },
  { clave: "fecha_final", etiqueta: "Fecha final de contrato", alias: ["fecha_final", "fecha_de_finalizacion", "fin_de_contrato", "fecha_de_fin"], ejemplo: "", ayuda: "Opcional. Pasada esa fecha ya no puede registrar asistencia." },
  { clave: "observaciones", etiqueta: "Observaciones", alias: ["observaciones", "notas", "comentarios"], ejemplo: "", ayuda: "Opcional." },
];

export const COLUMNAS: Record<TipoImportacion, ColumnaImportacion[]> = { estudiantes: COLUMNAS_ESTUDIANTES, docentes: COLUMNAS_DOCENTES };

export const LIMITE_FILAS: Record<TipoImportacion, number> = { estudiantes: 500, docentes: 60 };

/** Reconoce las columnas del archivo, sin importar mayúsculas, tildes, orden ni nombres parecidos. */
export function mapearColumnas(encabezados: string[], tipo: TipoImportacion) {
  const columnas = COLUMNAS[tipo];
  const indice = new Map<string, number>();
  const desconocidas: string[] = [];
  encabezados.forEach((enc, i) => {
    const n = normalizarEncabezado(enc.replace(/\*/g, ""));
    if (!n) return;
    const col = columnas.find((c) => c.clave === n || c.alias.includes(n));
    if (col && !indice.has(col.clave)) indice.set(col.clave, i);
    else if (!col && !(tipo === "estudiantes" && n === "apellidos") && !(tipo === "docentes" && n === "n")) desconocidas.push(enc.trim());
  });
  // Un solo campo «Apellidos» en estudiantes: se separa en paterno y materno
  const apellidosJuntos = tipo === "estudiantes" && !indice.has("apellido_paterno") ? encabezados.findIndex((e) => normalizarEncabezado(e) === "apellidos") : -1;
  const faltan = columnas.filter((c) => c.obligatoria && !indice.has(c.clave) && !(c.clave === "apellido_paterno" && apellidosJuntos >= 0));
  return { indice, faltan, desconocidas, apellidosJuntos };
}

export const texto = (v: string | undefined) => (v ?? "").replace(/\s+/g, " ").trim();

export function limpiarNumero(v: string): string {
  return v.replace(/\.0+$/, "").replace(/[\s.\-()]/g, "");
}

/** Varios celulares en una sola casilla: se separan por / , ; o salto de línea. */
export function separarCelulares(v: string): string[] {
  return v
    .split(/[\/,;\n]+/)
    .map((x) => limpiarNumero(x))
    .filter(Boolean);
}

export function normalizarSexo(v: string): "Masculino" | "Femenino" | null | "invalido" {
  const n = normalizarEncabezado(v);
  if (!n) return null;
  if (["m", "masculino", "varon", "hombre", "h"].includes(n)) return "Masculino";
  if (["f", "femenino", "mujer"].includes(n)) return "Femenino";
  return "invalido";
}

export const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Fecha opcional: vacío → null; mal escrita → "invalida". */
export function leerFecha(v: string): string | null | "invalida" {
  if (!texto(v)) return null;
  const f = normalizarFecha(v);
  if (!f) return "invalida";
  const [a, m, d] = f.split("-").map(Number);
  const real = new Date(Date.UTC(a, m - 1, d));
  if (real.getUTCFullYear() !== a || real.getUTCMonth() !== m - 1 || real.getUTCDate() !== d || a < 1900 || a > 2100) return "invalida";
  return f;
}

export const sinTildes = (t: string) => normalizarEncabezado(t).replace(/_/g, " ");

/** Divide «Mamani Quispe» en paterno y materno (el primer apellido es el paterno). */
export function separarApellidos(v: string): [string, string] {
  const partes = texto(v).split(" ");
  return [partes[0] ?? "", partes.slice(1).join(" ")];
}
