-- Ficha detallada de cada curso (edad, requisitos, materiales, aula, cupos, precio),
-- función pública que entrega esos datos SIN exponer tablas internas, y la marca
-- "es_demo" para poder borrar los datos ficticios antes de entregar el sistema.

-- ============================================================
-- 1. Ficha del curso
-- ============================================================
alter table public.cursos
  add column if not exists edad_minima smallint check (edad_minima is null or edad_minima between 0 and 99),
  add column if not exists edad_maxima smallint check (edad_maxima is null or edad_maxima between 0 and 99),
  add column if not exists temario text,
  add column if not exists requisitos text,
  add column if not exists materiales text,
  add column if not exists aula text,
  add column if not exists cupo_total integer check (cupo_total is null or cupo_total >= 0),
  add column if not exists precio_mensual numeric(10, 2) check (precio_mensual is null or precio_mensual >= 0),
  add column if not exists duracion text;

comment on column public.cursos.temario is 'Una línea por tema. Se muestra como lista en la ficha pública.';
comment on column public.cursos.requisitos is 'Una línea por requisito (documentos, edad, conocimientos previos).';
comment on column public.cursos.materiales is 'Una línea por material que debe llevar el estudiante.';

-- ============================================================
-- 2. Marca de datos ficticios (demo)
-- ============================================================
alter table public.cursos add column if not exists es_demo boolean not null default false;
alter table public.docentes add column if not exists es_demo boolean not null default false;
alter table public.estudiantes add column if not exists es_demo boolean not null default false;

-- ============================================================
-- 3. Cursos públicos: una sola llamada, sin datos privados
-- ============================================================
create or replace function public.cursos_publicos()
returns table (
  id uuid,
  nombre text,
  informacion text,
  imagen_url text,
  fecha_inicio_clases date,
  fecha_fin_clases date,
  edad_minima smallint,
  edad_maxima smallint,
  temario text,
  requisitos text,
  materiales text,
  aula text,
  cupo_total integer,
  precio_mensual numeric,
  duracion text,
  docente_nombre text,
  ocupados bigint
)
language sql
security definer
stable
set search_path = public
as $$
  select
    c.id, c.nombre, c.informacion, c.imagen_url,
    c.fecha_inicio_clases, c.fecha_fin_clases,
    c.edad_minima, c.edad_maxima, c.temario, c.requisitos, c.materiales,
    c.aula, c.cupo_total, c.precio_mensual, c.duracion,
    d.nombres,
    (
      select count(*) from public.estudiantes e
      where e.curso_id = c.id and not e.abandono and e.estado_pago <> 'desactivado'
    )
  from public.cursos c
  left join public.docentes d on d.id = c.docente_id
  where c.activo
  order by c.nombre;
$$;

grant execute on function public.cursos_publicos() to anon, authenticated;

-- ============================================================
-- 4. Datos de contacto públicos extra (WhatsApp)
-- ============================================================
insert into public.contenido_pagina (seccion, tipo, clave, valor) values
  ('contacto', 'texto', 'whatsapp', '')
on conflict (seccion, clave) do nothing;
