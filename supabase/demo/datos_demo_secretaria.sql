-- =====================================================================
-- DATOS FICTICIOS EXTRA PARA LA VISTA DE LA SECRETARÍA
-- Ejecutar DESPUÉS de datos_demo.sql y de la migración 20260912120000.
-- Todo cuelga de estudiantes/docentes es_demo, así que borrar_datos_demo.sql
-- también lo elimina (por cascada).
-- =====================================================================

do $$
declare
  est record;
  cursos_demo uuid[];
  n int := 0;
begin
  select array_agg(id order by nombre) into cursos_demo from public.cursos where es_demo and activo;

  -- Cursos adicionales: a ~1 de cada 6 estudiantes demo le agregamos un segundo curso
  for est in select id, curso_id from public.estudiantes where es_demo order by codigo_estudiante loop
    n := n + 1;
    if n % 6 = 0 and cursos_demo is not null then
      insert into public.estudiante_cursos (estudiante_id, curso_id)
      select est.id, c from unnest(cursos_demo) c
      where c <> est.curso_id
      order by random()
      limit 1
      on conflict do nothing;
    end if;
    -- Personas autorizadas a recoger: a ~1 de cada 4
    if n % 4 = 0 then
      insert into public.estudiante_autorizados (estudiante_id, nombre, parentesco, cedula_identidad, telefono)
      values (est.id, 'Rosa Choque Limachi', 'Tía', '6' || lpad((n * 7919 % 1000000)::text, 6, '0'), '7' || lpad((n * 104729 % 10000000)::text, 7, '0'));
    end if;
  end loop;
end $$;

-- Solicitudes de material de los docentes
insert into public.solicitudes_material (docente_id, curso_id, descripcion, estado, respuesta, es_demo, created_at, atendida_en)
select d.id, c.id, s.descripcion, s.estado, s.respuesta, true, now() - s.hace, case when s.estado <> 'pendiente' then now() - s.hace + interval '3 hours' end
from (values
  ('%María Fern%',   'Necesito 2 marcadores de pizarra (azul y negro) y una caja de tizas para el aula 2.', 'pendiente', null, interval '4 hours'),
  ('%Carlos Mamani%','Se terminaron las hojas de ejercicios impresas. ¿Pueden fotocopiar 40 copias de la guía 5?', 'pendiente', null, interval '1 day'),
  ('%Lucía Villca%', 'Faltan pinceles número 4 y 8 y témperas de color rojo y amarillo.', 'pendiente', null, interval '2 days'),
  ('%Roberto Cond%', 'El proyector del aula de computación no enciende. Solicito revisión o cambio de foco.', 'pendiente', null, interval '3 hours'),
  ('%Daniel Gut%',   'Piezas de ajedrez: faltan 2 peones negros y 1 torre blanca.', 'atendida', 'Se compró un set nuevo. Retíralo en secretaría.', interval '6 days'),
  ('%Ana Quispe%',   'Cuerdas de repuesto para las guitarras de práctica.', 'rechazada', 'Este mes no hay presupuesto; se revisará el próximo.', interval '9 days')
) as s(patron, descripcion, estado, respuesta, hace)
join public.docentes d on d.es_demo and d.nombres like s.patron
left join lateral (select id from public.cursos where es_demo and docente_id = d.id limit 1) c on true;

select
  (select count(*) from public.estudiante_cursos) as cursos_extra,
  (select count(*) from public.estudiante_autorizados) as autorizados,
  (select count(*) from public.solicitudes_material where es_demo) as solicitudes;
