-- ============================================================
-- LISTAS DE ASISTENCIA + lo que necesita, TODO EN UNO y repetible (idempotente).
-- Pegar completo en el editor SQL de Supabase y ejecutar. Si se ejecuta dos veces no pasa nada.
-- Al final fuerza la recarga del caché de la API (evita el error 'schema cache').
-- ============================================================

-- ########## 20260912120000_vista_secretaria ##########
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


-- ########## 20260913120000_permisos_service_role ##########
-- El servidor (clave de servicio = rol service_role) necesita permisos sobre las tablas
-- para crear cuentas, asignar roles y registrar asistencias con código.
-- Las tablas se crearon por conexión directa, así que nunca se le otorgaron.
-- service_role solo se usa desde el servidor (nunca llega al navegador).

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Para las tablas y funciones que se creen de aquí en adelante
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;

-- La tabla de intentos de login sigue cerrada para el resto de roles
revoke all on public.intentos_login from public, anon, authenticated;


-- ########## 20260913130000_asistencia_manual ##########
-- Registro manual de asistencia de docentes (cuaderno de la secretaría).
-- Se distingue del registro por código (que guarda la hora exacta con segundos).

alter table public.asistencia_docentes
  add column if not exists origen text not null default 'codigo'
  check (origen in ('codigo', 'manual'));

-- La secretaría también puede corregir (para registrar la salida o cambiar una hora)
drop policy if exists "asistencia_docentes_actualiza_secretaria" on public.asistencia_docentes;
create policy "asistencia_docentes_actualiza_secretaria" on public.asistencia_docentes
  for update
  using (public.rol_actual() = 'secretaria' and public.secretaria_es_editor())
  with check (public.rol_actual() = 'secretaria' and public.secretaria_es_editor());

-- La dirección puede registrar y corregir asistencias cuando la secretaría no está
drop policy if exists "asistencia_docentes_escribe_admin_contenido" on public.asistencia_docentes;
create policy "asistencia_docentes_escribe_admin_contenido" on public.asistencia_docentes
  for insert with check (public.rol_actual() = 'admin_contenido');

drop policy if exists "asistencia_docentes_actualiza_admin_contenido" on public.asistencia_docentes;
create policy "asistencia_docentes_actualiza_admin_contenido" on public.asistencia_docentes
  for update
  using (public.rol_actual() = 'admin_contenido')
  with check (public.rol_actual() = 'admin_contenido');


-- ########## 20260914120000_lista_asistencia ##########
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

-- Recarga del caché de esquema de la API (PostgREST)
notify pgrst, 'reload schema';

-- Comprobación: todo debe salir true
select
  to_regclass('public.listas_asistencia') is not null as tabla_listas,
  to_regclass('public.estudiante_cursos') is not null as cursos_adicionales,
  exists(select 1 from pg_proc where proname = 'es_secretaria_editora') as funcion_secretaria,
  exists(select 1 from pg_constraint where conrelid = 'public.asistencias'::regclass and pg_get_constraintdef(oid) ilike '%permiso%') as estado_permiso;
