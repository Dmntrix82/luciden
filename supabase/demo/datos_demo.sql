-- =====================================================================
-- DATOS FICTICIOS PARA DEMOSTRAR EL SISTEMA
-- Ejecutar en el editor SQL de Supabase DESPUÉS de aplicar las 3 migraciones
-- (20260911120000, 20260911130000 y 20260911140000).
-- Se puede ejecutar varias veces: primero borra los datos demo anteriores.
-- Todo lo creado aquí lleva es_demo = true; borrar_datos_demo.sql lo elimina
-- por completo antes de entregar el sistema al cliente.
-- Los celulares son inventados (7000xxxx) para no escribirle a una persona
-- real al probar los botones de WhatsApp.
-- =====================================================================

-- 0. Limpieza previa de datos demo
delete from public.equipo_publico where es_demo;
delete from public.estudiantes where es_demo;
delete from public.cursos where es_demo;
delete from public.docentes where es_demo;

do $$
declare
  hoy date := current_date;
  d_maria uuid; d_carlos uuid; d_ana uuid; d_roberto uuid; d_lucia uuid;
  d_patricia uuid; d_fernando uuid; d_gabriela uuid; d_javier uuid; d_daniel uuid;
  c_ids uuid[];
  c_min int[] := array[6, 6, 11, 10, 12, 8, 7, 9, 5, 12, 7];
  c_max int[] := array[10, 10, 17, 15, 60, 14, 14, 60, 7, 17, 15];
  c_precio numeric[] := array[180, 180, 220, 200, 250, 280, 160, 200, 150, 190, 140];
  h_nom text[] := array['Mateo','Santiago','Sebastián','Diego','Gabriel','Daniel','Nicolás','Joaquín','Adrián','Bruno','Thiago','Emilio'];
  m_nom text[] := array['Valentina','Camila','Sofía','Isabella','Lucía','Mariana','Daniela','Renata','Ximena','Abigail','Fernanda','Alejandra'];
  apell text[] := array['Mamani','Quispe','Condori','Flores','Choque','Vargas','Rojas','Gutiérrez','Mendoza','Villca','Callisaya','Torrez','Limachi','Apaza','Huanca'];
  deltas int[] := array[15,20,8,2,25,-1,12,0,3,-7,18,1,22,-2,9,5,-15,3,14,28];
  total int := 54;
  k int; m int; delta int; curso int; ini date; mensual numeric; sexo text;
  est_id uuid; j int; edad int; dia int; r float;
begin
  -- 1. Docentes (10)
  insert into public.docentes (nombres, celular, carnet_identidad, es_demo, codigo_asistencia, fecha_inicio, documento_cv, documento_carnet, documento_contrato) values
    ('Lic. María Fernández',   '70000101', '5000101', true, '1234', hoy - 1400, true, true, true),
    ('Prof. Carlos Mamani',    '70000102', '5000102', true, '2345', hoy - 1900, true, true, true),
    ('Lic. Ana Quispe',        '70000103', '5000103', true, '3456', hoy - 900,  true, true, true),
    ('Ing. Roberto Condori',   '70000104', '5000104', true, '4567', hoy - 1100, true, true, true),
    ('Prof. Lucía Villca',     '70000105', '5000105', true, '5678', hoy - 700,  true, true, false),
    ('Lic. Patricia Rojas',    '70000106', '5000106', true, '6789', hoy - 1600, true, true, true),
    ('Ing. Fernando Choque',   '70000107', '5000107', true, '7890', hoy - 500,  true, false, true),
    ('Lic. Gabriela Flores',   '70000108', '5000108', true, '8901', hoy - 1200, true, true, true),
    ('Lic. Javier Mendoza',    '70000109', '5000109', true, '9012', hoy - 1700, true, true, true),
    ('Prof. Daniel Gutiérrez', '70000110', '5000110', true, '0123', hoy - 2000, true, true, true);

  select id into d_maria    from public.docentes where es_demo and nombres like '%María Fern%';
  select id into d_carlos   from public.docentes where es_demo and nombres like '%Carlos Mamani%';
  select id into d_ana      from public.docentes where es_demo and nombres like '%Ana Quispe%';
  select id into d_roberto  from public.docentes where es_demo and nombres like '%Roberto Condori%';
  select id into d_lucia    from public.docentes where es_demo and nombres like '%Lucía Villca%';
  select id into d_patricia from public.docentes where es_demo and nombres like '%Patricia Rojas%';
  select id into d_fernando from public.docentes where es_demo and nombres like '%Fernando Choque%';
  select id into d_gabriela from public.docentes where es_demo and nombres like '%Gabriela Flores%';
  select id into d_javier   from public.docentes where es_demo and nombres like '%Javier Mendoza%';
  select id into d_daniel   from public.docentes where es_demo and nombres like '%Daniel Gutiérrez%';

  insert into public.docente_sueldos (docente_id, monto_mensual)
  select id, 1800 + (row_number() over (order by nombres)) * 150 from public.docentes where es_demo
  on conflict (docente_id) do update set monto_mensual = excluded.monto_mensual;

  -- 2. Cursos (11): cada turno es un curso/grupo distinto
  insert into public.cursos (nombre, docente_id, informacion, imagen_url, edad_minima, edad_maxima, aula, cupo_total, precio_mensual, duracion,
                             temario, requisitos, materiales, fecha_inicio_clases, fecha_fin_clases, es_demo, activo) values
    ('Inglés Kids · Mañana', d_maria, 'Aprendizaje de inglés para niños a través de juegos, canciones y proyectos.', '/demo/cursos/ingles-kids.svg', 6, 10, 'Aula 1', 15, 180, '6 meses',
      E'Saludos y presentaciones\nColores, números y animales\nLa familia y la escuela\nCanciones y cuentos en inglés',
      E'Edad entre 6 y 10 años\nFotocopia de carnet del estudiante\nFotocopia de carnet del padre o tutor\n1 foto 3x3', E'Cuaderno de 50 hojas\nLápiz y colores\nTexto del curso (se entrega en el instituto)', hoy - 60, hoy + 120, true, true),
    ('Inglés Kids · Tarde', d_maria, 'Mismo programa que el turno mañana, en horario de la tarde.', '/demo/cursos/ingles-kids.svg', 6, 10, 'Aula 1', 15, 180, '6 meses',
      E'Saludos y presentaciones\nColores, números y animales\nLa familia y la escuela\nCanciones y cuentos en inglés',
      E'Edad entre 6 y 10 años\nFotocopia de carnet del estudiante\nFotocopia de carnet del padre o tutor\n1 foto 3x3', E'Cuaderno de 50 hojas\nLápiz y colores', hoy - 60, hoy + 120, true, true),
    ('Inglés Juvenil', d_gabriela, 'Inglés comunicativo para adolescentes: conversación, gramática y preparación para exámenes.', '/demo/cursos/ingles-juvenil.svg', 11, 17, 'Aula 2', 12, 220, '8 meses',
      E'Conversación diaria\nGramática aplicada\nComprensión de lectura\nPreparación para certificaciones',
      E'Edad entre 11 y 17 años\nFotocopia de carnet\nNivelación previa (gratuita)', E'Cuaderno\nBolígrafo\nDiccionario básico', hoy - 45, hoy + 180, true, true),
    ('Reforzamiento de Matemática', d_carlos, 'Apoyo escolar en matemática para primaria y secundaria, con ejercicios guiados.', '/demo/cursos/matematica.svg', 10, 15, 'Aula 3', 14, 200, '5 meses',
      E'Aritmética y fracciones\nÁlgebra básica\nGeometría\nResolución de problemas',
      E'Traer las tareas o temas que se estén pasando en el colegio\nFotocopia de carnet', E'Cuaderno cuadriculado\nCalculadora simple\nRegla y escuadras', hoy - 30, hoy + 120, true, true),
    ('Computación Básica', d_roberto, 'Uso de la computadora, internet, Word, Excel y herramientas para estudiar y trabajar.', '/demo/cursos/computacion.svg', 12, 60, 'Laboratorio', 10, 250, '4 meses',
      E'Windows y manejo de archivos\nInternet y correo electrónico\nWord y presentaciones\nExcel básico',
      E'Edad mínima 12 años\nFotocopia de carnet', E'Memoria USB\nCuaderno de apuntes', hoy - 20, hoy + 100, true, true),
    ('Robótica Educativa', d_fernando, 'Construcción y programación de robots con kits educativos. ¡Aprender haciendo!', '/demo/cursos/robotica.svg', 8, 14, 'Laboratorio', 8, 280, '6 meses',
      E'Circuitos y sensores\nProgramación por bloques\nConstrucción de robots\nProyecto final y feria',
      E'Edad entre 8 y 14 años\nFotocopia de carnet del tutor', E'Cuaderno\nLápiz\nLos kits los provee el instituto', hoy - 15, hoy + 150, true, true),
    ('Dibujo y Pintura', d_lucia, 'Taller creativo: dibujo, color, perspectiva y técnicas de pintura.', '/demo/cursos/dibujo.svg', 7, 14, 'Taller de arte', 12, 160, '4 meses',
      E'Dibujo a lápiz\nTeoría del color\nAcuarela y témpera\nExposición de trabajos',
      E'Edad entre 7 y 14 años', E'Block de dibujo A3\nLápices de colores\nPinceles (set básico)\nMandil o ropa vieja', hoy - 10, hoy + 110, true, true),
    ('Guitarra Inicial', d_ana, 'Primeros pasos en guitarra: acordes, ritmo y canciones populares.', '/demo/cursos/guitarra.svg', 9, 60, 'Aula de música', 8, 200, '5 meses',
      E'Partes de la guitarra y afinación\nAcordes básicos\nRitmos y rasgueos\nPrimeras canciones',
      E'Edad mínima 9 años', E'Guitarra propia (acústica)\nCuaderno pentagramado\nPúa', hoy - 25, hoy + 125, true, true),
    ('Lectoescritura Inicial', d_patricia, 'Refuerzo de lectura y escritura para los más pequeños, con juegos y cuentos.', '/demo/cursos/lectoescritura.svg', 5, 7, 'Aula 4', 15, 150, '4 meses',
      E'Vocales y consonantes\nSílabas y palabras\nLectura de cuentos cortos\nCaligrafía',
      E'Edad entre 5 y 7 años\nFotocopia de carnet del padre o tutor', E'Cuaderno de caligrafía\nLápiz y goma', hoy - 12, hoy + 100, true, true),
    ('Oratoria y Liderazgo', d_javier, 'Pierde el miedo a hablar en público: oratoria, debate y liderazgo para jóvenes.', '/demo/cursos/oratoria.svg', 12, 17, 'Aula 2', 12, 190, '4 meses',
      E'Control de nervios y voz\nEstructura de un discurso\nDebate y argumentación\nLiderazgo y trabajo en equipo',
      E'Edad entre 12 y 17 años\nFotocopia de carnet', E'Cuaderno\nBolígrafo', hoy - 18, hoy + 100, true, true),
    ('Ajedrez Escolar', d_daniel, 'Desarrolla el razonamiento lógico, la concentración y la paciencia jugando ajedrez.', '/demo/cursos/ajedrez.svg', 7, 15, 'Aula 4', 16, 140, '5 meses',
      E'Reglas y movimiento de las piezas\nAperturas básicas\nTáctica y jaque mate\nTorneo interno',
      E'Edad entre 7 y 15 años', E'Cuaderno\nLápiz\nLos tableros los provee el instituto', hoy - 22, hoy + 130, true, true);

  insert into public.curso_horarios (curso_id, dia_semana, hora_inicio, hora_fin)
  select c.id, v.dia, v.ini::time, v.fin::time
  from public.cursos c
  join (values
    ('Inglés Kids · Mañana', 1, '09:00', '10:30'), ('Inglés Kids · Mañana', 3, '09:00', '10:30'), ('Inglés Kids · Mañana', 5, '09:00', '10:30'),
    ('Inglés Kids · Tarde', 2, '15:00', '16:30'), ('Inglés Kids · Tarde', 4, '15:00', '16:30'),
    ('Inglés Juvenil', 1, '17:00', '18:30'), ('Inglés Juvenil', 3, '17:00', '18:30'), ('Inglés Juvenil', 5, '17:00', '18:30'),
    ('Reforzamiento de Matemática', 2, '16:00', '17:30'), ('Reforzamiento de Matemática', 4, '16:00', '17:30'),
    ('Computación Básica', 6, '09:00', '12:00'),
    ('Robótica Educativa', 1, '15:00', '16:30'), ('Robótica Educativa', 3, '15:00', '16:30'),
    ('Dibujo y Pintura', 2, '10:00', '11:30'), ('Dibujo y Pintura', 4, '10:00', '11:30'),
    ('Guitarra Inicial', 5, '17:00', '19:00'),
    ('Lectoescritura Inicial', 1, '08:00', '09:00'), ('Lectoescritura Inicial', 3, '08:00', '09:00'), ('Lectoescritura Inicial', 5, '08:00', '09:00'),
    ('Oratoria y Liderazgo', 2, '18:00', '19:00'), ('Oratoria y Liderazgo', 4, '18:00', '19:00'),
    ('Ajedrez Escolar', 6, '14:00', '16:00')
  ) as v(nombre, dia, ini, fin) on v.nombre = c.nombre
  where c.es_demo;

  select array_agg(id order by array_position(
    array['Inglés Kids · Mañana','Inglés Kids · Tarde','Inglés Juvenil','Reforzamiento de Matemática','Computación Básica','Robótica Educativa','Dibujo y Pintura','Guitarra Inicial','Lectoescritura Inicial','Oratoria y Liderazgo','Ajedrez Escolar'], nombre))
  into c_ids from public.cursos where es_demo;

  -- 3. Estudiantes, contactos, pagos y asistencia
  for k in 1..total loop
    curso := 1 + ((k * 7) % 11);
    if k % 5 = 0 then curso := 1; end if;
    if k % 11 = 0 then curso := 6; end if;
    m := 1 + (k % 3);
    delta := deltas[1 + (k % 20)];
    ini := (hoy - (m || ' months')::interval)::date + delta;
    mensual := c_precio[curso];
    edad := c_min[curso] + (k % greatest(least(c_max[curso], c_min[curso] + 6) - c_min[curso], 1));
    if k % 2 = 0 then sexo := 'Femenino'; else sexo := 'Masculino'; end if;

    insert into public.estudiantes (
      codigo_estudiante, apellido_paterno, apellido_materno, nombres, sexo, fecha_nacimiento,
      cedula_identidad, fecha_inscripcion, fecha_inicio, fecha_final, curso_id, estado_pago, abandono, mensualidad, es_demo, observaciones
    ) values (
      'DEMO-' || lpad(k::text, 3, '0'),
      apell[1 + (k % 15)], apell[1 + ((k * 4 + 3) % 15)],
      case when sexo = 'Femenino' then m_nom[1 + (k % 12)] else h_nom[1 + (k % 12)] end,
      sexo,
      (hoy - ((edad * 365 + 40 + k * 9) || ' days')::interval)::date,
      '9' || lpad((100000 + k)::text, 7, '0'),
      ini - 3, ini, ini + 180, c_ids[curso],
      'activo', (k % 17 = 0), mensual, true,
      case when k % 6 = 0 then 'Alergia al maní. Avisar a la madre en caso de emergencia.' else null end
    ) returning id into est_id;

    insert into public.estudiante_telefonos (estudiante_id, numero, etiqueta) values
      (est_id, '7000' || lpad((k * 2)::text, 4, '0'), 'Madre'),
      (est_id, '7000' || lpad((k * 2 + 1)::text, 4, '0'), 'Padre');
    if k % 4 = 0 then
      insert into public.estudiante_telefonos (estudiante_id, numero, etiqueta) values (est_id, '7001' || lpad(k::text, 4, '0'), 'Encargado/a');
    end if;

    -- m mensualidades pagadas: la siguiente vence "hoy + delta"
    for j in 0..m - 1 loop
      insert into public.pagos (estudiante_id, monto, fecha_pago, mes_correspondiente)
      values (est_id, mensual, least((ini + (j || ' months')::interval)::date, hoy), to_char((ini + (j || ' months')::interval)::date, 'MM/YYYY'));
    end loop;

    for j in 1..6 loop
      r := random();
      insert into public.asistencias (curso_id, estudiante_id, fecha, estado)
      values (c_ids[curso], est_id, hoy - (j * 2), case when r < 0.78 then 'presente' when r < 0.9 then 'atrasado' else 'falta' end)
      on conflict do nothing;
    end loop;

    if k % 3 = 0 then
      insert into public.calificaciones (estudiante_id, curso_id, nota_final, estado)
      values (est_id, c_ids[curso], 45 + (k * 7) % 55, case when 45 + (k * 7) % 55 >= 51 then 'aprobado' else 'reprobado' end)
      on conflict do nothing;
    end if;
  end loop;

  -- Cupos: un curso lleno, uno casi lleno y el resto con lugares libres
  update public.cursos c
  set cupo_total = x.ocupados + case x.pos when 1 then 0 when 2 then 2 when 3 then 3 else 7 end
  from (
    select c2.id,
           (select count(*) from public.estudiantes e where e.curso_id = c2.id and not e.abandono)::int as ocupados,
           row_number() over (order by (select count(*) from public.estudiantes e where e.curso_id = c2.id and not e.abandono) desc, c2.nombre) as pos
    from public.cursos c2 where c2.es_demo
  ) x
  where c.id = x.id;

  -- 4. Asistencia de docentes: últimos 5 días
  for dia in 1..5 loop
    insert into public.asistencia_docentes (docente_id, fecha, hora_llegada, hora_salida)
    select id, hoy - dia, ('08:' || lpad((10 + ((dia * 7 + length(nombres)) % 40))::text, 2, '0'))::time, '18:30'::time
    from public.docentes where es_demo
    on conflict do nothing;
  end loop;

  -- 5. Equipo para la página pública "Nosotros"
  insert into public.equipo_publico (tipo, docente_id, nombre, cargo, especialidad, experiencia_anios, biografia, orden, es_demo) values
    ('directora', null, 'Lic. Mónica Patricia Salazar Aguirre', 'Directora', 'Gestión educativa', 18,
      'Licenciada en Ciencias de la Educación con más de 18 años dedicados a la formación de niños y jóvenes. Fundó el instituto con la convicción de que cada estudiante merece una educación cercana, exigente y llena de cariño.', 0, true),
    ('secretaria', null, 'Daian Yoselin Pocoma Mamani', 'Secretaria', 'Atención a familias e inscripciones', 7,
      'Es el primer rostro que reciben las familias. Orienta en la elección del curso, atiende las inscripciones y mantiene el contacto permanente con los padres de familia.', 0, true);

  insert into public.equipo_publico (tipo, docente_id, nombre, cargo, especialidad, experiencia_anios, biografia, orden, es_demo) values
    ('docente', d_maria,    'Lic. María Fernández',   'Docente de Inglés', 'Idiomas · Inglés para niños', 12, 'Licenciada en Idiomas, con certificación internacional de inglés. Hace que los más pequeños aprendan jugando, cantando y perdiendo el miedo a hablar.', 1, true),
    ('docente', d_carlos,   'Prof. Carlos Mamani',    'Docente de Matemática', 'Matemática y razonamiento lógico', 15, 'Profesor normalista con 15 años en aula. Su método paso a paso convierte la matemática en algo claro y hasta divertido.', 2, true),
    ('docente', d_ana,      'Lic. Ana Quispe',        'Docente de Música', 'Guitarra y educación musical', 9, 'Licenciada en Música. Ha formado a decenas de jóvenes guitarristas y dirige el pequeño ensamble del instituto.', 3, true),
    ('docente', d_roberto,  'Ing. Roberto Condori',   'Docente de Computación', 'Ofimática y tecnologías', 10, 'Ingeniero de sistemas. Enseña a usar la tecnología de forma útil y segura, desde cero y sin complicaciones.', 4, true),
    ('docente', d_lucia,    'Prof. Lucía Villca',     'Docente de Arte', 'Dibujo y pintura', 8, 'Artista plástica y docente. Su taller es un espacio libre para crear, experimentar con el color y exponer con orgullo.', 5, true),
    ('docente', d_patricia, 'Lic. Patricia Rojas',    'Docente de Educación Inicial', 'Lectoescritura', 11, 'Licenciada en Educación Inicial. Acompaña con paciencia y juegos los primeros pasos de la lectura y la escritura.', 6, true),
    ('docente', d_fernando, 'Ing. Fernando Choque',   'Docente de Robótica', 'Robótica y programación', 7, 'Ingeniero electrónico apasionado por la innovación. Sus alumnos construyen y programan sus propios robots.', 7, true),
    ('docente', d_gabriela, 'Lic. Gabriela Flores',   'Docente de Inglés', 'Inglés para jóvenes y certificaciones', 10, 'Licenciada en Lingüística Aplicada. Prepara a los jóvenes para conversar con seguridad y rendir exámenes internacionales.', 8, true),
    ('docente', d_javier,   'Lic. Javier Mendoza',    'Docente de Oratoria', 'Oratoria, debate y liderazgo', 13, 'Licenciado en Comunicación Social, ex conductor de radio. Ayuda a los jóvenes a expresarse con fuerza y confianza.', 9, true),
    ('docente', d_daniel,   'Prof. Daniel Gutiérrez', 'Docente de Ajedrez', 'Ajedrez y pensamiento estratégico', 14, 'Entrenador con más de una década formando ajedrecistas escolares. Cree que el ajedrez enseña a pensar antes de actuar.', 10, true);
end $$;

-- 6. Datos de contacto de ejemplo para la página pública
insert into public.contenido_pagina (seccion, tipo, clave, valor) values
  ('contacto', 'texto', 'direccion', 'Av. Camacho #1234, entre calles Loayza y Bueno · La Paz, Bolivia'),
  ('contacto', 'texto', 'telefono', '(2) 2000000'),
  ('contacto', 'texto', 'whatsapp', '70000000'),
  ('contacto', 'texto', 'email', 'contacto@luciden.edu.bo'),
  ('contacto', 'texto', 'horario', 'Lunes a viernes de 8:00 a 19:00 · Sábados de 8:00 a 13:00'),
  ('contacto', 'texto', 'facebook', 'https://www.facebook.com/institutoluciden'),
  ('contacto', 'texto', 'instagram', 'https://www.instagram.com/institutoluciden'),
  ('contacto', 'texto', 'tiktok', 'https://www.tiktok.com/@institutoluciden')
on conflict (seccion, clave) do update set valor = excluded.valor;
