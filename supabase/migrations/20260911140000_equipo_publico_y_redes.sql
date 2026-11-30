-- Equipo que se muestra en la página pública (directora, secretaria y docentes),
-- docente_id en los cursos públicos y redes sociales de contacto.

-- ============================================================
-- 1. cursos_publicos: ahora también devuelve docente_id
-- ============================================================
drop function if exists public.cursos_publicos();

create function public.cursos_publicos()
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
  docente_id uuid,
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
    c.docente_id, d.nombres,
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
-- 2. equipo_publico
-- ============================================================
create table if not exists public.equipo_publico (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('directora', 'secretaria', 'docente')),
  docente_id uuid references public.docentes(id) on delete cascade,
  nombre text not null,
  cargo text,
  especialidad text,
  experiencia_anios integer check (experiencia_anios is null or experiencia_anios >= 0),
  biografia text,
  foto_url text,
  orden integer not null default 0,
  visible boolean not null default true,
  es_demo boolean not null default false,
  created_at timestamptz not null default now()
);

comment on table public.equipo_publico is 'Personas que se muestran en la página pública "Nosotros". Los docentes se enlazan con docentes para mostrar sus cursos.';

alter table public.equipo_publico enable row level security;

drop policy if exists "equipo_select_publico" on public.equipo_publico;
create policy "equipo_select_publico" on public.equipo_publico
  for select using (visible);

drop policy if exists "equipo_todo_gestion" on public.equipo_publico;
create policy "equipo_todo_gestion" on public.equipo_publico
  for all
  using (public.rol_actual() in ('admin_db', 'admin_contenido', 'secretaria'))
  with check (public.rol_actual() in ('admin_db', 'admin_contenido', 'secretaria'));

grant select on public.equipo_publico to anon, authenticated;
grant insert, update, delete on public.equipo_publico to authenticated;

-- ============================================================
-- 3. Redes sociales (textos editables desde el panel)
-- ============================================================
insert into public.contenido_pagina (seccion, tipo, clave, valor) values
  ('contacto', 'texto', 'facebook', ''),
  ('contacto', 'texto', 'instagram', ''),
  ('contacto', 'texto', 'tiktok', '')
on conflict (seccion, clave) do nothing;
