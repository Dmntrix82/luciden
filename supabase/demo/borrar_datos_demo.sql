-- =====================================================================
-- BORRAR TODOS LOS DATOS FICTICIOS (antes de entregar el sistema)
-- Ejecutar en el editor SQL de Supabase. Deja el sistema limpio.
-- Borra solo lo marcado es_demo = true (estudiantes, cursos, docentes) y,
-- por cascada, sus pagos, teléfonos, asistencias, notas, horarios y sueldos.
-- No toca cuentas de usuario, ni textos/imágenes del sitio, ni secretarias.
-- =====================================================================

delete from public.equipo_publico where es_demo;
delete from public.estudiantes where es_demo;
delete from public.cursos where es_demo;
delete from public.docentes where es_demo;

-- Horarios de ejemplo (sus aulas, cursos y clases se borran en cascada)
delete from public.horarios_planificaciones where es_demo;

-- El historial registra sus propios borrados; se limpia al final.
delete from public.historial_cambios
where tabla_modificada in ('estudiantes', 'cursos', 'docentes', 'pagos', 'calificaciones', 'asistencias', 'asistencia_docentes');

-- Contacto de ejemplo de la página pública (el cliente pondrá el suyo)
update public.contenido_pagina set valor = ''
where seccion = 'contacto' and clave in ('direccion', 'telefono', 'whatsapp', 'email', 'horario', 'facebook', 'instagram', 'tiktok');

-- Comprobación: todo debe dar 0
select
  (select count(*) from public.estudiantes where es_demo) as estudiantes_demo,
  (select count(*) from public.cursos where es_demo) as cursos_demo,
  (select count(*) from public.docentes where es_demo) as docentes_demo,
  (select count(*) from public.equipo_publico where es_demo) as equipo_demo;
