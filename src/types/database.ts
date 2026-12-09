export type Rol = "cliente" | "admin_db" | "admin_contenido" | "docente" | "secretaria";

export type Sexo = "Masculino" | "Femenino";

export type EstadoPago = "activo" | "pago_pendiente" | "desactivado";

export type TipoContenido = "texto" | "imagen" | "tipografia" | "color";

export type AccionHistorial = "creó" | "modificó" | "eliminó";

export type EstadoAsistencia = "presente" | "atrasado" | "falta" | "permiso";

export type EstadoCalificacion = "en_curso" | "aprobado" | "reprobado";

export type Perfil = {
  id: string;
  nombre_usuario: string | null;
  nombre_completo: string | null;
  foto_url: string | null;
  rol: Rol;
  activo: boolean;
  created_at: string;
};

export type Estudiante = {
  id: string;
  codigo_estudiante: string;
  apellido_paterno: string;
  apellido_materno: string;
  nombres: string;
  sexo: Sexo | null;
  fecha_nacimiento: string | null;
  cedula_identidad: string | null;
  fecha_inscripcion: string;
  fecha_inicio: string | null;
  fecha_final: string | null;
  curso: string | null;
  curso_id: string | null;
  estado_pago: EstadoPago;
  abandono: boolean;
  mensualidad: number;
  observaciones: string | null;
  direccion: string | null;
  correo: string | null;
  colegio: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
};

export type ListaAsistencia = {
  id: string;
  curso_id: string;
  fecha: string;
  creada_por: string | null;
  created_at: string;
};

export type EstadoPlanificacion = "borrador" | "planificacion" | "vigente" | "archivado";

export type HorarioPlanificacion = {
  id: string;
  nombre: string;
  periodo: string | null;
  notas: string | null;
  estado: EstadoPlanificacion;
  es_demo: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type HorarioAula = {
  id: string;
  planificacion_id: string;
  nombre: string;
  orden: number;
  created_at: string;
};

export type HorarioCurso = {
  id: string;
  planificacion_id: string;
  nombre: string;
  duracion_min: number;
  color: string;
  grupo: string | null;
  docente_id: string | null;
  orden: number;
  created_at: string;
};

export type HorarioBloque = {
  id: string;
  planificacion_id: string;
  curso_id: string;
  aula_id: string;
  dia: number;
  inicio_min: number;
  /** Duración propia de esta clase; null = la del curso. */
  duracion_min: number | null;
  created_at: string;
};

export type IntentoLogin = {
  clave: string;
  intentos: number;
  primer_intento: string;
  bloqueado_hasta: string | null;
};

export type EstudianteCurso = {
  estudiante_id: string;
  curso_id: string;
  created_at: string;
};

export type EstudianteAutorizado = {
  id: string;
  estudiante_id: string;
  nombre: string;
  parentesco: string | null;
  cedula_identidad: string | null;
  telefono: string | null;
  created_at: string;
};

export type EstadoSolicitud = "pendiente" | "atendida" | "rechazada";

export type SolicitudMaterial = {
  id: string;
  docente_id: string;
  curso_id: string | null;
  descripcion: string;
  estado: EstadoSolicitud;
  respuesta: string | null;
  es_demo: boolean;
  created_at: string;
  atendida_en: string | null;
  atendida_por: string | null;
};

export type EstudianteTelefono = {
  id: string;
  estudiante_id: string;
  numero: string;
  etiqueta: string | null;
  created_at: string;
};

export type Docente = {
  id: string;
  perfil_id: string | null;
  nombres: string;
  direccion: string | null;
  carnet_identidad: string | null;
  celular: string | null;
  fecha_inicio: string | null;
  fecha_final: string | null;
  documento_cv: boolean;
  documento_carnet: boolean;
  documento_contrato: boolean;
  observaciones: string | null;
  codigo_asistencia: string | null;
  created_at: string;
  updated_at: string;
};

export type EquipoPublico = {
  id: string;
  tipo: "directora" | "secretaria" | "docente";
  docente_id: string | null;
  nombre: string;
  cargo: string | null;
  especialidad: string | null;
  experiencia_anios: number | null;
  biografia: string | null;
  foto_url: string | null;
  orden: number;
  visible: boolean;
  created_at: string;
};

export type DocenteSueldo = {
  docente_id: string;
  monto_mensual: number;
  updated_at: string;
};

export type Secretaria = {
  id: string;
  direccion: string | null;
  carnet_identidad: string | null;
  celular: string | null;
  fecha_inicio: string | null;
  fecha_final: string | null;
  documento_cv: boolean;
  documento_carnet: boolean;
  documento_contrato: boolean;
  observaciones: string | null;
  created_at: string;
  updated_at: string;
};

export type Curso = {
  id: string;
  nombre: string;
  docente_id: string | null;
  horario: string | null;
  informacion: string | null;
  imagen_url: string | null;
  fecha_inicio_clases: string | null;
  fecha_fin_clases: string | null;
  activo: boolean;
  edad_minima: number | null;
  edad_maxima: number | null;
  temario: string | null;
  requisitos: string | null;
  materiales: string | null;
  aula: string | null;
  cupo_total: number | null;
  precio_mensual: number | null;
  duracion: string | null;
  created_at: string;
  updated_at: string;
};

export type CursoPublico = {
  id: string;
  nombre: string;
  informacion: string | null;
  imagen_url: string | null;
  fecha_inicio_clases: string | null;
  fecha_fin_clases: string | null;
  edad_minima: number | null;
  edad_maxima: number | null;
  temario: string | null;
  requisitos: string | null;
  materiales: string | null;
  aula: string | null;
  cupo_total: number | null;
  precio_mensual: number | null;
  duracion: string | null;
  docente_id: string | null;
  docente_nombre: string | null;
  ocupados: number;
};

export type CursoHorario = {
  id: string;
  curso_id: string;
  dia_semana: number;
  hora_inicio: string;
  hora_fin: string;
  created_at: string;
};

export type Asistencia = {
  id: string;
  curso_id: string;
  estudiante_id: string;
  fecha: string;
  estado: EstadoAsistencia;
  registrado_por: string | null;
  created_at: string;
  updated_at: string;
};

export type AsistenciaDocente = {
  id: string;
  docente_id: string;
  fecha: string;
  hora_llegada: string;
  hora_salida: string | null;
  /** 'codigo' = marcó el docente (hora exacta con segundos); 'manual' = lo anotó el personal. */
  origen: "codigo" | "manual";
  registrado_por: string | null;
  created_at: string;
  /** Calculados por la base de datos (supabase/aplicar_puntualidad.sql). */
  programada_entrada?: string | null;
  programada_salida?: string | null;
  tolerancia_min?: number | null;
  estado_llegada?: "temprano" | "a_tiempo" | "tarde" | null;
  minutos_atraso?: number;
  minutos_antes?: number;
  minutos_extra?: number;
  /** Clases del turno, p. ej. «Matemática (09:00), Física (11:00)». */
  clases?: string | null;
};

export type ConfigSistema = {
  clave: string;
  valor: Record<string, unknown>;
  updated_at: string;
};

export type Calificacion = {
  id: string;
  estudiante_id: string;
  curso_id: string;
  nota_final: number | null;
  estado: EstadoCalificacion;
  observaciones: string | null;
  registrado_por: string | null;
  created_at: string;
  updated_at: string;
};

export type Inscripcion = {
  id: string;
  estudiante_id: string;
  curso_id: string;
  mensualidad: number;
  fecha_inicio: string;
  fecha_final: string | null;
  estado: "activa" | "terminada" | "retirada";
  fecha_baja: string | null;
  created_at: string;
};

export type Pago = {
  id: string;
  estudiante_id: string;
  /** Curso al que se pagó (cada curso tiene su propia cuenta). */
  inscripcion_id?: string | null;
  monto: number;
  fecha_pago: string;
  mes_correspondiente: string | null;
  observaciones: string | null;
  registrado_por: string | null;
  created_at: string;
};

export type ContenidoPagina = {
  id: string;
  seccion: string;
  tipo: TipoContenido;
  clave: string;
  valor: string | null;
  updated_at: string;
  updated_by: string | null;
};

export type HistorialCambio = {
  id: string;
  tabla_modificada: string;
  registro_id: string;
  accion: AccionHistorial;
  campo_modificado: string | null;
  valor_anterior: string | null;
  valor_nuevo: string | null;
  descripcion_legible: string;
  usuario_id: string | null;
  usuario_nombre: string | null;
  fecha_hora: string;
};

type GenericRelationship = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne?: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

type Tabla<Row, Insert, Update, Relationships extends GenericRelationship[] = []> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: Relationships;
};

export type Database = {
  public: {
    Tables: {
      perfiles: Tabla<
        Perfil,
        Pick<Perfil, "id"> & Partial<Omit<Perfil, "id">>,
        Partial<Omit<Perfil, "id">>
      >;
      estudiantes: Tabla<
        Estudiante,
        Omit<Estudiante, "id" | "created_at" | "updated_at" | "created_by" | "curso" | "abandono" | "direccion" | "correo" | "colegio"> &
          Partial<Pick<Estudiante, "id" | "created_by" | "curso" | "abandono" | "direccion" | "correo" | "colegio">>,
        Partial<Omit<Estudiante, "id" | "created_at" | "updated_at">>,
        [
          {
            foreignKeyName: "estudiantes_curso_id_fkey";
            columns: ["curso_id"];
            isOneToOne: false;
            referencedRelation: "cursos";
            referencedColumns: ["id"];
          },
        ]
      >;
      listas_asistencia: Tabla<
        ListaAsistencia,
        Pick<ListaAsistencia, "curso_id" | "fecha"> & Partial<Pick<ListaAsistencia, "id" | "creada_por">>,
        Partial<Omit<ListaAsistencia, "id" | "created_at">>
      >;
      horarios_planificaciones: Tabla<
        HorarioPlanificacion,
        Pick<HorarioPlanificacion, "nombre"> & Partial<Omit<HorarioPlanificacion, "nombre" | "created_at" | "updated_at">>,
        Partial<Omit<HorarioPlanificacion, "id" | "created_at" | "updated_at">>
      >;
      horarios_aulas: Tabla<
        HorarioAula,
        Pick<HorarioAula, "planificacion_id" | "nombre"> & Partial<Pick<HorarioAula, "id" | "orden">>,
        Partial<Omit<HorarioAula, "id" | "created_at">>
      >;
      horarios_cursos: Tabla<
        HorarioCurso,
        Pick<HorarioCurso, "planificacion_id" | "nombre" | "duracion_min" | "color"> & Partial<Pick<HorarioCurso, "id" | "grupo" | "docente_id" | "orden">>,
        Partial<Omit<HorarioCurso, "id" | "created_at">>
      >;
      horarios_bloques: Tabla<
        HorarioBloque,
        Pick<HorarioBloque, "planificacion_id" | "curso_id" | "aula_id" | "dia" | "inicio_min"> & Partial<Pick<HorarioBloque, "id" | "duracion_min">>,
        Partial<Omit<HorarioBloque, "id" | "created_at">>
      >;
      intentos_login: Tabla<
        IntentoLogin,
        Pick<IntentoLogin, "clave"> & Partial<Omit<IntentoLogin, "clave">>,
        Partial<Omit<IntentoLogin, "clave">>
      >;
      estudiante_cursos: Tabla<
        EstudianteCurso,
        Pick<EstudianteCurso, "estudiante_id" | "curso_id">,
        Partial<EstudianteCurso>
      >;
      estudiante_autorizados: Tabla<
        EstudianteAutorizado,
        Pick<EstudianteAutorizado, "estudiante_id" | "nombre"> &
          Partial<Omit<EstudianteAutorizado, "estudiante_id" | "nombre" | "created_at">>,
        Partial<Omit<EstudianteAutorizado, "id" | "created_at">>
      >;
      solicitudes_material: Tabla<
        SolicitudMaterial,
        Pick<SolicitudMaterial, "docente_id" | "descripcion"> &
          Partial<Omit<SolicitudMaterial, "docente_id" | "descripcion" | "created_at">>,
        Partial<Omit<SolicitudMaterial, "id" | "created_at">>
      >;
      estudiante_telefonos: Tabla<
        EstudianteTelefono,
        Omit<EstudianteTelefono, "id" | "created_at" | "etiqueta"> &
          Partial<Pick<EstudianteTelefono, "id" | "etiqueta">>,
        Partial<Omit<EstudianteTelefono, "id">>
      >;
      docentes: Tabla<
        Docente,
        Omit<Docente, "id" | "created_at" | "updated_at" | "perfil_id" | "codigo_asistencia"> &
          Partial<Pick<Docente, "id" | "perfil_id" | "codigo_asistencia">>,
        Partial<Omit<Docente, "id" | "created_at" | "updated_at">>
      >;
      equipo_publico: Tabla<
        EquipoPublico,
        Pick<EquipoPublico, "tipo" | "nombre"> & Partial<Omit<EquipoPublico, "tipo" | "nombre" | "created_at">>,
        Partial<Omit<EquipoPublico, "id" | "created_at">>
      >;
      docente_sueldos: Tabla<
        DocenteSueldo,
        Pick<DocenteSueldo, "docente_id"> & Partial<Omit<DocenteSueldo, "docente_id">>,
        Partial<Omit<DocenteSueldo, "docente_id">>
      >;
      secretarias: Tabla<
        Secretaria,
        Omit<Secretaria, "created_at" | "updated_at">,
        Partial<Omit<Secretaria, "id" | "created_at" | "updated_at">>
      >;
      cursos: Tabla<
        Curso,
        Pick<Curso, "nombre" | "docente_id" | "informacion" | "fecha_inicio_clases" | "fecha_fin_clases" | "activo"> &
          Partial<Omit<Curso, "created_at" | "updated_at">>,
        Partial<Omit<Curso, "id" | "created_at" | "updated_at">>,
        [
          {
            foreignKeyName: "cursos_docente_id_fkey";
            columns: ["docente_id"];
            isOneToOne: false;
            referencedRelation: "docentes";
            referencedColumns: ["id"];
          },
        ]
      >;
      curso_horarios: Tabla<
        CursoHorario,
        Omit<CursoHorario, "id" | "created_at"> & Partial<Pick<CursoHorario, "id">>,
        Partial<Omit<CursoHorario, "id">>
      >;
      asistencias: Tabla<
        Asistencia,
        Omit<Asistencia, "id" | "created_at" | "updated_at" | "registrado_por"> &
          Partial<Pick<Asistencia, "id" | "registrado_por">>,
        Partial<Omit<Asistencia, "id" | "created_at" | "updated_at">>,
        [
          {
            foreignKeyName: "asistencias_estudiante_id_fkey";
            columns: ["estudiante_id"];
            isOneToOne: false;
            referencedRelation: "estudiantes";
            referencedColumns: ["id"];
          },
        ]
      >;
      config_sistema: Tabla<ConfigSistema, Pick<ConfigSistema, "clave" | "valor"> & Partial<Pick<ConfigSistema, "updated_at">>, Partial<ConfigSistema>>;
      asistencia_docentes: Tabla<
        AsistenciaDocente,
        Omit<AsistenciaDocente, "id" | "created_at" | "hora_llegada" | "hora_salida" | "registrado_por" | "origen"> &
          Partial<Pick<AsistenciaDocente, "id" | "hora_llegada" | "hora_salida" | "registrado_por" | "origen">>,
        Partial<Omit<AsistenciaDocente, "id" | "created_at">>
      >;
      calificaciones: Tabla<
        Calificacion,
        Omit<Calificacion, "id" | "created_at" | "updated_at" | "observaciones" | "registrado_por"> &
          Partial<Pick<Calificacion, "id" | "observaciones" | "registrado_por">>,
        Partial<Omit<Calificacion, "id" | "created_at" | "updated_at">>
      >;
      inscripciones: Tabla<
        Inscripcion,
        Pick<Inscripcion, "estudiante_id" | "curso_id" | "fecha_inicio"> & Partial<Omit<Inscripcion, "estudiante_id" | "curso_id" | "fecha_inicio" | "created_at">>,
        Partial<Omit<Inscripcion, "id" | "created_at">>
      >;
      pagos: Tabla<
        Pago,
        Omit<Pago, "id" | "created_at" | "registrado_por"> &
          Partial<Pick<Pago, "id" | "registrado_por">>,
        Partial<Omit<Pago, "id" | "created_at">>
      >;
      contenido_pagina: Tabla<
        ContenidoPagina,
        Omit<ContenidoPagina, "id" | "updated_at" | "updated_by"> &
          Partial<Pick<ContenidoPagina, "id">>,
        Partial<Omit<ContenidoPagina, "id" | "updated_at" | "updated_by">>
      >;
      historial_cambios: Tabla<
        HistorialCambio,
        Omit<HistorialCambio, "id" | "fecha_hora"> & Partial<Pick<HistorialCambio, "id">>,
        Partial<Omit<HistorialCambio, "id">>
      >;
    };
    Views: Record<string, never>;
    Functions: {
      bloque_docente: {
        Args: { p_docente: string; p_fecha: string; p_hora: string };
        Returns: { inicio: string; fin: string; clases: string }[];
      };
      nombre_usuario_disponible: {
        Args: { nombre: string };
        Returns: boolean;
      };
      correo_por_usuario: {
        Args: { p_usuario: string };
        Returns: string | null;
      };
      cursos_publicos: {
        Args: Record<string, never>;
        Returns: CursoPublico[];
      };
      actualizar_codigo_docente: {
        Args: { p_docente: string; p_codigo: string | null };
        Returns: undefined;
      };
      rol_actual: {
        Args: Record<string, never>;
        Returns: Rol | null;
      };
    };
  };
};
