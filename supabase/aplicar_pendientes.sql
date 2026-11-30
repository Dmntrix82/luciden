-- ============================================================
-- MIGRACIONES PENDIENTES juntas, en orden (generado automáticamente).
-- Pegar TODO en el editor SQL de Supabase y ejecutar UNA sola vez.
-- Si algo falla, no se aplica nada (todo o nada).
-- ============================================================
begin;

-- ########## 20260911120000_panel_directora_codigos_asistencia ##########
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


-- ########## 20260911130000_cursos_ficha_detallada_publica ##########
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


-- ########## 20260911140000_equipo_publico_y_redes ##########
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

commit;
