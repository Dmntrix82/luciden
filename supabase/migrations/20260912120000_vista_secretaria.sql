-- Vista de la secretaría: la secretaria puede inscribir estudiantes, cobrar,
-- registrar docentes y crear cursos. Campos poco importantes pasan a ser opcionales.

-- ============================================================
-- 1) Estudiantes: datos opcionales y datos nuevos
-- ============================================================
alter table public.estudiantes alter column sexo drop not null;
alter table public.estudiantes alter column fecha_nacimiento drop not null;
alter table public.estudiantes alter column cedula_identidad drop not null;

alter table public.estudiantes add column if not exists direccion text;
alter table public.estudiantes add column if not exists correo text;
alter table public.estudiantes add column if not exists colegio text;

-- Cursos adicionales del estudiante (el principal sigue en estudiantes.curso_id)
create table if not exists public.estudiante_cursos (
  estudiante_id uuid not null references public.estudiantes(id) on delete cascade,
  curso_id uuid not null references public.cursos(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (estudiante_id, curso_id)
);

-- Personas autorizadas a recoger al estudiante (sobre todo menores de edad)
create table if not exists public.estudiante_autorizados (
  id uuid primary key default gen_random_uuid(),
  estudiante_id uuid not null references public.estudiantes(id) on delete cascade,
  nombre text not null,
  parentesco text,
  cedula_identidad text,
  telefono text,
  created_at timestamptz not null default now()
);
create index if not exists estudiante_autorizados_est_idx on public.estudiante_autorizados (estudiante_id);

-- ============================================================
-- 2) Solicitudes de material de los docentes
-- ============================================================
create table if not exists public.solicitudes_material (
  id uuid primary key default gen_random_uuid(),
  docente_id uuid not null references public.docentes(id) on delete cascade,
  curso_id uuid references public.cursos(id) on delete set null,
  descripcion text not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'atendida', 'rechazada')),
  respuesta text,
  es_demo boolean not null default false,
  created_at timestamptz not null default now(),
  atendida_en timestamptz,
  atendida_por uuid references auth.users(id)
);
create index if not exists solicitudes_material_estado_idx on public.solicitudes_material (estado, created_at desc);

-- ============================================================
-- 3) Permisos (RLS)
-- ============================================================
alter table public.estudiante_cursos enable row level security;
alter table public.estudiante_autorizados enable row level security;
alter table public.solicitudes_material enable row level security;

grant select, insert, update, delete on public.estudiante_cursos to authenticated;
grant select, insert, update, delete on public.estudiante_autorizados to authenticated;
grant select, insert, update, delete on public.solicitudes_material to authenticated;

-- Función auxiliar: ¿es secretaria con contrato vigente?
create or replace function public.es_secretaria_editora()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.rol_actual() = 'secretaria' and coalesce(public.secretaria_es_editor(), false);
$$;

-- admin_db: todo
drop policy if exists "estudiante_cursos_admin_db" on public.estudiante_cursos;
create policy "estudiante_cursos_admin_db" on public.estudiante_cursos
  for all using (public.rol_actual() = 'admin_db') with check (public.rol_actual() = 'admin_db');
drop policy if exists "autorizados_admin_db" on public.estudiante_autorizados;
create policy "autorizados_admin_db" on public.estudiante_autorizados
  for all using (public.rol_actual() = 'admin_db') with check (public.rol_actual() = 'admin_db');
drop policy if exists "solicitudes_admin_db" on public.solicitudes_material;
create policy "solicitudes_admin_db" on public.solicitudes_material
  for all using (public.rol_actual() = 'admin_db') with check (public.rol_actual() = 'admin_db');

-- secretaria: lectura siempre; escritura con contrato vigente
drop policy if exists "estudiante_cursos_secretaria_select" on public.estudiante_cursos;
create policy "estudiante_cursos_secretaria_select" on public.estudiante_cursos
  for select using (public.rol_actual() in ('secretaria', 'admin_contenido'));
drop policy if exists "estudiante_cursos_secretaria_escribe" on public.estudiante_cursos;
create policy "estudiante_cursos_secretaria_escribe" on public.estudiante_cursos
  for all using (public.es_secretaria_editora()) with check (public.es_secretaria_editora());

drop policy if exists "autorizados_secretaria_select" on public.estudiante_autorizados;
create policy "autorizados_secretaria_select" on public.estudiante_autorizados
  for select using (public.rol_actual() in ('secretaria', 'admin_contenido'));
drop policy if exists "autorizados_secretaria_escribe" on public.estudiante_autorizados;
create policy "autorizados_secretaria_escribe" on public.estudiante_autorizados
  for all using (public.es_secretaria_editora()) with check (public.es_secretaria_editora());

drop policy if exists "solicitudes_secretaria_select" on public.solicitudes_material;
create policy "solicitudes_secretaria_select" on public.solicitudes_material
  for select using (public.rol_actual() in ('secretaria', 'admin_contenido'));
drop policy if exists "solicitudes_secretaria_actualiza" on public.solicitudes_material;
create policy "solicitudes_secretaria_actualiza" on public.solicitudes_material
  for update using (public.es_secretaria_editora()) with check (public.es_secretaria_editora());

-- docente: ve y crea sus propias solicitudes
drop policy if exists "solicitudes_docente_select" on public.solicitudes_material;
create policy "solicitudes_docente_select" on public.solicitudes_material
  for select using (
    public.rol_actual() = 'docente'
    and docente_id in (select id from public.docentes where perfil_id = auth.uid())
  );
drop policy if exists "solicitudes_docente_inserta" on public.solicitudes_material;
create policy "solicitudes_docente_inserta" on public.solicitudes_material
  for insert with check (
    public.rol_actual() = 'docente'
    and docente_id in (select id from public.docentes where perfil_id = auth.uid())
  );

-- Tablas existentes: la secretaria escribe
drop policy if exists "estudiantes_inserta_secretaria" on public.estudiantes;
create policy "estudiantes_inserta_secretaria" on public.estudiantes
  for insert with check (public.es_secretaria_editora());
drop policy if exists "estudiantes_actualiza_secretaria" on public.estudiantes;
create policy "estudiantes_actualiza_secretaria" on public.estudiantes
  for update using (public.es_secretaria_editora()) with check (public.es_secretaria_editora());

drop policy if exists "telefonos_escribe_secretaria" on public.estudiante_telefonos;
create policy "telefonos_escribe_secretaria" on public.estudiante_telefonos
  for all using (public.es_secretaria_editora()) with check (public.es_secretaria_editora());

drop policy if exists "pagos_select_secretaria" on public.pagos;
create policy "pagos_select_secretaria" on public.pagos
  for select using (public.rol_actual() = 'secretaria');
drop policy if exists "pagos_inserta_secretaria" on public.pagos;
create policy "pagos_inserta_secretaria" on public.pagos
  for insert with check (public.es_secretaria_editora());

drop policy if exists "cursos_inserta_secretaria" on public.cursos;
create policy "cursos_inserta_secretaria" on public.cursos
  for insert with check (public.es_secretaria_editora());
drop policy if exists "cursos_actualiza_secretaria" on public.cursos;
create policy "cursos_actualiza_secretaria" on public.cursos
  for update using (public.es_secretaria_editora()) with check (public.es_secretaria_editora());

drop policy if exists "curso_horarios_escribe_secretaria" on public.curso_horarios;
create policy "curso_horarios_escribe_secretaria" on public.curso_horarios
  for all using (public.es_secretaria_editora()) with check (public.es_secretaria_editora());

drop policy if exists "docentes_actualiza_secretaria" on public.docentes;
create policy "docentes_actualiza_secretaria" on public.docentes
  for update using (public.es_secretaria_editora()) with check (public.es_secretaria_editora());
-- (el alta de docentes la hace el servidor con la cuenta de servicio, tras comprobar el rol)
