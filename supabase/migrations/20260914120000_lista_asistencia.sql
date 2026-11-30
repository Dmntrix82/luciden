-- Lista de asistencia estilo "columna por clase": cada clase es una lista (fecha) y cada
-- estudiante tiene una casilla: vacía → asistió → permiso → falta.

-- 1) Nuevo estado "permiso" (licencia). Se mantiene "atrasado" por los datos antiguos.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.asistencias'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%estado%'
  loop
    execute format('alter table public.asistencias drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.asistencias
  add constraint asistencias_estado_check
  check (estado in ('presente', 'atrasado', 'falta', 'permiso'));

-- 2) Listas creadas (una por curso y día). Una lista existe aunque todas sus casillas estén vacías.
create table if not exists public.listas_asistencia (
  id uuid primary key default gen_random_uuid(),
  curso_id uuid not null references public.cursos(id) on delete cascade,
  fecha date not null,
  creada_por uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (curso_id, fecha)
);
create index if not exists listas_asistencia_curso_idx on public.listas_asistencia (curso_id, fecha desc);

alter table public.listas_asistencia enable row level security;
grant select, insert, update, delete on public.listas_asistencia to authenticated;

drop policy if exists "listas_admin_db" on public.listas_asistencia;
create policy "listas_admin_db" on public.listas_asistencia
  for all using (public.rol_actual() = 'admin_db') with check (public.rol_actual() = 'admin_db');

drop policy if exists "listas_select_directivos" on public.listas_asistencia;
create policy "listas_select_directivos" on public.listas_asistencia
  for select using (public.rol_actual() in ('secretaria', 'admin_contenido'));

drop policy if exists "listas_escribe_secretaria" on public.listas_asistencia;
create policy "listas_escribe_secretaria" on public.listas_asistencia
  for all using (public.es_secretaria_editora()) with check (public.es_secretaria_editora());

drop policy if exists "listas_select_docente" on public.listas_asistencia;
create policy "listas_select_docente" on public.listas_asistencia
  for select using (curso_id in (select id from public.cursos where docente_id = public.docente_id_propio()));

drop policy if exists "listas_inserta_docente" on public.listas_asistencia;
create policy "listas_inserta_docente" on public.listas_asistencia
  for insert with check (
    public.docente_es_editor()
    and curso_id in (select id from public.cursos where docente_id = public.docente_id_propio())
  );

drop policy if exists "listas_borra_docente" on public.listas_asistencia;
create policy "listas_borra_docente" on public.listas_asistencia
  for delete using (
    public.docente_es_editor()
    and curso_id in (select id from public.cursos where docente_id = public.docente_id_propio())
  );

-- 3) Poder volver una casilla a "vacía" = borrar la marca
drop policy if exists "asistencias_borra_docente" on public.asistencias;
create policy "asistencias_borra_docente" on public.asistencias
  for delete using (
    public.docente_es_editor()
    and curso_id in (select id from public.cursos where docente_id = public.docente_id_propio())
  );

drop policy if exists "asistencias_borra_secretaria" on public.asistencias;
create policy "asistencias_borra_secretaria" on public.asistencias
  for delete using (public.es_secretaria_editora());

-- 4) El docente ve también a los estudiantes que llevan su curso como curso adicional
drop policy if exists "estudiante_cursos_select_docente" on public.estudiante_cursos;
create policy "estudiante_cursos_select_docente" on public.estudiante_cursos
  for select using (curso_id in (select id from public.cursos where docente_id = public.docente_id_propio()));

drop policy if exists "estudiantes_select_docente_adicional" on public.estudiantes;
create policy "estudiantes_select_docente_adicional" on public.estudiantes
  for select using (
    id in (
      select estudiante_id from public.estudiante_cursos
      where curso_id in (select id from public.cursos where docente_id = public.docente_id_propio())
    )
  );

-- 5) Las asistencias que ya existían pasan a ser listas
insert into public.listas_asistencia (curso_id, fecha)
select distinct curso_id, fecha from public.asistencias
on conflict (curso_id, fecha) do nothing;

-- Fuerza la recarga del caché de la API
notify pgrst, 'reload schema';
