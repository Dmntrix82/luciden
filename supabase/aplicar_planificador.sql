-- Planificador de horarios: planificaciones (con historial), aulas, cursos con color propio y bloques en el horario.
-- Cada planificación es independiente: crear una nueva NO cambia las anteriores.

create table if not exists public.horarios_planificaciones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  periodo text,
  notas text,
  estado text not null default 'borrador' check (estado in ('borrador', 'planificacion', 'vigente', 'archivado')),
  es_demo boolean not null default false,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.horarios_aulas (
  id uuid primary key default gen_random_uuid(),
  planificacion_id uuid not null references public.horarios_planificaciones(id) on delete cascade,
  nombre text not null,
  orden int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.horarios_cursos (
  id uuid primary key default gen_random_uuid(),
  planificacion_id uuid not null references public.horarios_planificaciones(id) on delete cascade,
  nombre text not null,
  duracion_min int not null check (duracion_min between 15 and 720),
  color text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  grupo text,
  docente_id uuid references public.docentes(id) on delete set null,
  orden int not null default 0,
  created_at timestamptz not null default now(),
  -- el color identifica al curso: no se repite dentro de una planificación
  unique (planificacion_id, color)
);

create table if not exists public.horarios_bloques (
  id uuid primary key default gen_random_uuid(),
  planificacion_id uuid not null references public.horarios_planificaciones(id) on delete cascade,
  curso_id uuid not null references public.horarios_cursos(id) on delete cascade,
  aula_id uuid not null references public.horarios_aulas(id) on delete cascade,
  dia smallint not null check (dia between 1 and 7),
  inicio_min int not null check (inicio_min between 0 and 1439),
  created_at timestamptz not null default now()
);

create index if not exists horarios_aulas_plan_idx on public.horarios_aulas (planificacion_id, orden);
create index if not exists horarios_cursos_plan_idx on public.horarios_cursos (planificacion_id, orden);
create index if not exists horarios_bloques_plan_idx on public.horarios_bloques (planificacion_id, aula_id, dia);

drop trigger if exists trg_horarios_planificaciones_updated_at on public.horarios_planificaciones;
create trigger trg_horarios_planificaciones_updated_at
before update on public.horarios_planificaciones
for each row execute function public.actualizar_updated_at();

-- ============================================================
-- Permisos
-- ============================================================
create or replace function public.puede_planificar()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.rol_actual() in ('admin_db', 'admin_contenido', 'secretaria');
$$;

create or replace function public.ve_planificaciones()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.rol_actual() in ('admin_db', 'admin_contenido', 'secretaria');
$$;

do $$
declare t text;
begin
  foreach t in array array['horarios_planificaciones', 'horarios_aulas', 'horarios_cursos', 'horarios_bloques'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "%s_ver" on public.%I', t, t);
    execute format('create policy "%s_ver" on public.%I for select using (public.ve_planificaciones())', t, t);
    execute format('drop policy if exists "%s_escribir" on public.%I', t, t);
    execute format('create policy "%s_escribir" on public.%I for all using (public.puede_planificar()) with check (public.puede_planificar())', t, t);
  end loop;
end $$;

notify pgrst, 'reload schema';

-- Duración propia de una clase ya colocada (por ejemplo, mate dura 3 h pero el miércoles solo 1 h).
-- Si es null, la clase dura lo mismo que su curso.
alter table public.horarios_bloques add column if not exists duracion_min int check (duracion_min is null or duracion_min between 15 and 720);

notify pgrst, 'reload schema';
