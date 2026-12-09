-- =====================================================================
-- DATOS REALES DEL INSTITUTO LUCIDEN
-- Contacto (WhatsApp, catálogo, dirección y pin de Google Maps) y catálogo de cursos.
-- Se puede ejecutar varias veces: no duplica cursos ni contactos.
--
-- Si quieres que en la página pública queden SOLO los cursos reales, ejecuta antes
-- supabase/demo/borrar_datos_demo.sql (borra los datos de ejemplo).
--
-- Revisa en la secretaría los nombres y descripciones que quedaron cortos en el catálogo
-- de WhatsApp (por ejemplo «Ensamblaje y mantenimiento de computadoras»).
-- =====================================================================

-- 1) Contacto real ----------------------------------------------------
insert into public.contenido_pagina (seccion, tipo, clave, valor) values
  ('contacto', 'texto', 'whatsapp',        '78716424'),
  ('contacto', 'texto', 'catalogo',        'https://wa.me/c/59178716424'),
  ('contacto', 'texto', 'direccion',       'Villa Adela, Plaza del Policía'),
  ('contacto', 'texto', 'mapa_enlace',     'https://maps.app.goo.gl/BRdamJLaWGxKZMXt9'),
  ('contacto', 'texto', 'mapa_ubicacion',  '-16.522151,-68.210224'),
  -- Lo que aún no tienen se deja vacío (no aparece en la página). Se completa con el lápiz.
  ('contacto', 'texto', 'telefono',        '78716424'),
  ('contacto', 'texto', 'email',           ''),
  ('contacto', 'texto', 'horario',         ''),
  ('contacto', 'texto', 'facebook',        'https://www.facebook.com/share/1CTShQDkPn/'),
  ('contacto', 'texto', 'instagram',       ''),
  ('contacto', 'texto', 'tiktok',          'https://www.tiktok.com/@luciden_centro'),
  -- Interruptores: todo visible (los vacíos igual no se muestran hasta que tengan dato)
  ('contacto', 'texto', 'whatsapp_activo', '1'),
  ('contacto', 'texto', 'catalogo_activo', '1'),
  ('contacto', 'texto', 'direccion_activo','1'),
  ('contacto', 'texto', 'mapa_enlace_activo','1')
on conflict (seccion, clave) do update set valor = excluded.valor;

-- Datos institucionales
insert into public.contenido_pagina (seccion, tipo, clave, valor) values
  ('inicio', 'texto', 'certificado_texto',
   'Nuestros estudiantes reciben certificados con respaldo oficial (Res. Min. 0234/26), válidos para acreditar su formación.')
on conflict (seccion, clave) do update set valor = excluded.valor;

-- 2) Catálogo de cursos reales -------------------------------------------
do $$
declare
  nivelacion text :=
    E'📚 Nivelación Secundaria: Matemáticas, Física y Química.

' ||
    E'Mejora tus notas y entiende realmente los temas más difíciles. Contamos con docentes de alta experiencia, ' ||
    E'especializados en enseñanza secundaria, que explican paso a paso hasta que el estudiante comprenda completamente. ' ||
    E'No solo ayudamos con tareas: enseñamos a pensar y resolver correctamente.

' ||
    E'💰 Matrícula SIN COSTO · Mensualidad Bs. 180
' ||
    E'👩‍🏫 Clases 100% personalizadas
' ||
    E'🎯 ¡Cupos limitados! Mientras antes inicie, más rápido verá mejoras en sus calificaciones.';
  id_curso uuid;
begin
  -- Cursos del catálogo
  if not exists (select 1 from public.cursos where nombre = 'Diseño Gráfico y Producción Audiovisual') then
    insert into public.cursos (nombre, informacion, imagen_url, precio_mensual, duracion, temario, requisitos, materiales, activo, docente_id, fecha_inicio_clases, fecha_fin_clases)
    values ('Diseño Gráfico y Producción Audiovisual',
      'Aprende a diseñar y producir contenido audiovisual con las herramientas que usan los profesionales: Photoshop, Illustrator, InDesign y Premiere. Clases prácticas personalizadas de acuerdo al requerimiento del estudiante.',
      '/cursos-reales/diseno-grafico.webp', 350, '4 meses',
      E'Adobe Photoshop\nAdobe Illustrator\nAdobe InDesign\nAdobe Premiere', null, null, true, null, null, null);
  end if;

  if not exists (select 1 from public.cursos where nombre = 'Capacitación para Niños') then
    insert into public.cursos (nombre, informacion, imagen_url, precio_mensual, edad_minima, edad_maxima, temario, activo, docente_id, fecha_inicio_clases, fecha_fin_clases)
    values ('Capacitación para Niños',
      'Curso de capacitación para niños de 4to a 6to de primaria. ¡Aprender hoy es construir un mejor mañana! Docentes altamente calificados.',
      '/cursos-reales/capacitacion-ninos.webp', 180, 9, 12,
      E'Matemática\nLenguaje\nOrtografía\nLectura comprensiva\nCaligrafía', true, null, null, null);
  end if;

  if not exists (select 1 from public.cursos where nombre = 'Diseño y Programación de Sitios Web') then
    insert into public.cursos (nombre, informacion, precio_mensual, activo, docente_id, fecha_inicio_clases, fecha_fin_clases)
    values ('Diseño y Programación de Sitios Web', 'Curso de desarrollo y diseño de páginas web.', 350, true, null, null, null);
  end if;

  if not exists (select 1 from public.cursos where nombre = 'Locución Radial') then
    insert into public.cursos (nombre, informacion, precio_mensual, activo, docente_id, fecha_inicio_clases, fecha_fin_clases)
    values ('Locución Radial', 'Curso práctico de locución radial.', 300, true, null, null, null);
  end if;

  if not exists (select 1 from public.cursos where nombre = 'Ensamblaje y Mantenimiento de Computadoras') then
    insert into public.cursos (nombre, informacion, precio_mensual, activo, docente_id, fecha_inicio_clases, fecha_fin_clases)
    values ('Ensamblaje y Mantenimiento de Computadoras', 'Aprende a armar, mantener y reparar computadoras.', 300, true, null, null, null);
  end if;

  if not exists (select 1 from public.cursos where nombre = 'Operador en Ofimática') then
    insert into public.cursos (nombre, informacion, precio_mensual, temario, activo, docente_id, fecha_inicio_clases, fecha_fin_clases)
    values ('Operador en Ofimática', 'Windows, Word, Excel y PowerPoint.', 250, E'Windows\nWord\nExcel\nPowerPoint', true, null, null, null);
  end if;

  if not exists (select 1 from public.cursos where nombre = 'Oratoria y Elocuencia') then
    insert into public.cursos (nombre, informacion, precio_mensual, activo, docente_id, fecha_inicio_clases, fecha_fin_clases)
    values ('Oratoria y Elocuencia', 'Curso de oratoria y elocuencia para jóvenes.', 200, true, null, null, null);
  end if;

  if not exists (select 1 from public.cursos where nombre = 'Inglés') then
    insert into public.cursos (nombre, informacion, precio_mensual, activo, docente_id, fecha_inicio_clases, fecha_fin_clases)
    values ('Inglés', 'Niveles inicial, básico, medio y avanzado.', 180, true, null, null, null);
  end if;

  -- Nivelación Secundaria: 4 grupos (cada uno con su horario, docente y cupos propios)
  -- Lunes, miércoles y viernes · Inicio: 7 de diciembre · Duración: 3 meses (mínimo)
  if not exists (select 1 from public.cursos where nombre = 'Nivelación Secundaria · Mañana (4to a 6to)') then
    insert into public.cursos (nombre, informacion, precio_mensual, edad_minima, edad_maxima, duracion, activo, docente_id, fecha_inicio_clases, fecha_fin_clases)
    values ('Nivelación Secundaria · Mañana (4to a 6to)', nivelacion, 180, 15, 17, '3 meses (mínimo)', true, null, '2026-12-07', null)
    returning id into id_curso;
    insert into public.curso_horarios (curso_id, dia_semana, hora_inicio, hora_fin)
    select id_curso, d, '08:30', '10:30' from unnest(array[1, 3, 5]) as d;
  end if;

  if not exists (select 1 from public.cursos where nombre = 'Nivelación Secundaria · Mañana (1ro a 3ro)') then
    insert into public.cursos (nombre, informacion, precio_mensual, edad_minima, edad_maxima, duracion, activo, docente_id, fecha_inicio_clases, fecha_fin_clases)
    values ('Nivelación Secundaria · Mañana (1ro a 3ro)', nivelacion, 180, 12, 14, '3 meses (mínimo)', true, null, '2026-12-07', null)
    returning id into id_curso;
    insert into public.curso_horarios (curso_id, dia_semana, hora_inicio, hora_fin)
    select id_curso, d, '10:30', '12:30' from unnest(array[1, 3, 5]) as d;
  end if;

  if not exists (select 1 from public.cursos where nombre = 'Nivelación Secundaria · Tarde (1ro a 3ro)') then
    insert into public.cursos (nombre, informacion, precio_mensual, edad_minima, edad_maxima, duracion, activo, docente_id, fecha_inicio_clases, fecha_fin_clases)
    values ('Nivelación Secundaria · Tarde (1ro a 3ro)', nivelacion, 180, 12, 14, '3 meses (mínimo)', true, null, '2026-12-07', null)
    returning id into id_curso;
    insert into public.curso_horarios (curso_id, dia_semana, hora_inicio, hora_fin)
    select id_curso, d, '14:30', '16:30' from unnest(array[1, 3, 5]) as d;
  end if;

  if not exists (select 1 from public.cursos where nombre = 'Nivelación Secundaria · Tarde (4to a 6to)') then
    insert into public.cursos (nombre, informacion, precio_mensual, edad_minima, edad_maxima, duracion, activo, docente_id, fecha_inicio_clases, fecha_fin_clases)
    values ('Nivelación Secundaria · Tarde (4to a 6to)', nivelacion, 180, 15, 17, '3 meses (mínimo)', true, null, '2026-12-07', null)
    returning id into id_curso;
    insert into public.curso_horarios (curso_id, dia_semana, hora_inicio, hora_fin)
    select id_curso, d, '16:30', '18:30' from unnest(array[1, 3, 5]) as d;
  end if;
end $$;

-- Comprobación
select nombre, precio_mensual, duracion from public.cursos where not es_demo order by nombre;
