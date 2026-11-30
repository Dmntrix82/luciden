-- Panel de la directora (rol admin_contenido): lectura de datos de gestión,
-- código de asistencia de 4 dígitos para docentes (único), hora de salida
-- y sueldos (tabla aparte, solo visible para directora/admin).

-- ============================================================
-- 1. Lectura para admin_contenido
-- ============================================================
drop policy if exists "estudiantes_select_admin_contenido" on public.estudiantes;
create policy "estudiantes_select_admin_contenido" on public.estudiantes
  for select using (public.rol_actual() = 'admin_contenido');

drop policy if exists "telefonos_select_admin_contenido" on public.estudiante_telefonos;
create policy "telefonos_select_admin_contenido" on public.estudiante_telefonos
  for select using (public.rol_actual() = 'admin_contenido');

drop policy if exists "telefonos_select_secretaria" on public.estudiante_telefonos;
create policy "telefonos_select_secretaria" on public.estudiante_telefonos
  for select using (public.rol_actual() = 'secretaria');

drop policy if exists "pagos_select_admin_contenido" on public.pagos;
create policy "pagos_select_admin_contenido" on public.pagos
  for select using (public.rol_actual() = 'admin_contenido');

drop policy if exists "docentes_select_admin_contenido" on public.docentes;
create policy "docentes_select_admin_contenido" on public.docentes
  for select using (public.rol_actual() = 'admin_contenido');

drop policy if exists "docentes_select_secretaria" on public.docentes;
create policy "docentes_select_secretaria" on public.docentes
  for select using (public.rol_actual() = 'secretaria');

drop policy if exists "secretarias_select_admin_contenido" on public.secretarias;
create policy "secretarias_select_admin_contenido" on public.secretarias
  for select using (public.rol_actual() = 'admin_contenido');

drop policy if exists "asistencias_select_admin_contenido" on public.asistencias;
create policy "asistencias_select_admin_contenido" on public.asistencias
  for select using (public.rol_actual() = 'admin_contenido');

drop policy if exists "asistencia_docentes_select_admin_contenido" on public.asistencia_docentes;
create policy "asistencia_docentes_select_admin_contenido" on public.asistencia_docentes
  for select using (public.rol_actual() = 'admin_contenido');

drop policy if exists "calificaciones_select_admin_contenido" on public.calificaciones;
create policy "calificaciones_select_admin_contenido" on public.calificaciones
  for select using (public.rol_actual() = 'admin_contenido');

drop policy if exists "perfiles_select_admin_contenido" on public.perfiles;
create policy "perfiles_select_admin_contenido" on public.perfiles
  for select using (public.rol_actual() = 'admin_contenido');

-- ============================================================
-- 2. Código de asistencia (4 dígitos, único) y hora de salida
-- ============================================================
alter table public.docentes add column if not exists codigo_asistencia text;

alter table public.docentes drop constraint if exists docentes_codigo_asistencia_formato;
alter table public.docentes add constraint docentes_codigo_asistencia_formato
  check (codigo_asistencia is null or codigo_asistencia ~ '^[0-9]{4}$');

create unique index if not exists docentes_codigo_asistencia_key
  on public.docentes (codigo_asistencia) where codigo_asistencia is not null;

alter table public.asistencia_docentes add column if not exists hora_salida time;

-- Solo directora, admin y secretaría pueden cambiar el código.
create or replace function public.actualizar_codigo_docente(p_docente uuid, p_codigo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.rol_actual() not in ('admin_contenido', 'admin_db', 'secretaria') then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_codigo is not null and p_codigo !~ '^[0-9]{4}$' then
    raise exception 'El código debe tener exactamente 4 dígitos' using errcode = '22023';
  end if;
  update public.docentes set codigo_asistencia = p_codigo where id = p_docente;
end;
$$;

grant execute on function public.actualizar_codigo_docente(uuid, text) to authenticated;

-- ============================================================
-- 3. Sueldos (aparte para que la secretaría y los docentes no lo vean)
-- ============================================================
create table if not exists public.docente_sueldos (
  docente_id uuid primary key references public.docentes(id) on delete cascade,
  monto_mensual numeric(10, 2) not null default 0 check (monto_mensual >= 0),
  updated_at timestamptz not null default now()
);

alter table public.docente_sueldos enable row level security;

drop policy if exists "sueldos_todo_directivos" on public.docente_sueldos;
create policy "sueldos_todo_directivos" on public.docente_sueldos
  for all
  using (public.rol_actual() in ('admin_contenido', 'admin_db'))
  with check (public.rol_actual() in ('admin_contenido', 'admin_db'));

grant select, insert, update, delete on public.docente_sueldos to authenticated;
