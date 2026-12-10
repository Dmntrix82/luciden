-- Pagos a docentes (tarifas por mes + auditoría de correcciones) y Notas de los docentes (evaluaciones dinámicas).
-- Repetible. Pegar completo en el SQL Editor de Supabase y ejecutar.
-- Todas las tablas nuevas solo las lee y escribe el servidor (que comprueba el rol y que el curso sea del docente).

-- ============================================================
-- 1. Tarifa por hora de cada docente, por mes (cambiarla no altera meses anteriores)
-- ============================================================
create table if not exists public.docente_tarifas (
  id uuid primary key default gen_random_uuid(),
  docente_id uuid not null references public.docentes(id) on delete cascade,
  periodo date not null check (extract(day from periodo) = 1),   -- primer día del mes desde el que rige
  tarifa_hora numeric(10, 2) not null check (tarifa_hora >= 0),
  registrado_por uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (docente_id, periodo)
);
alter table public.docente_tarifas enable row level security;
grant select, insert, update, delete on public.docente_tarifas to service_role;

-- ============================================================
-- 2. Auditoría de correcciones a la asistencia de docentes
-- ============================================================
create table if not exists public.asistencia_docentes_auditoria (
  id uuid primary key default gen_random_uuid(),
  asistencia_id uuid,                       -- sin llave foránea: queda el rastro aunque se borre el registro
  docente_id uuid references public.docentes(id) on delete set null,
  accion text not null check (accion in ('corrigió', 'creó', 'eliminó')),
  antes jsonb,
  despues jsonb,
  motivo text not null,
  hecho_por uuid references auth.users(id),
  hecho_por_nombre text,
  created_at timestamptz not null default now()
);
alter table public.asistencia_docentes_auditoria enable row level security;
grant select, insert on public.asistencia_docentes_auditoria to service_role;

-- ============================================================
-- 3. Notas: evaluaciones (columnas) que crea cada docente por curso
-- ============================================================
create table if not exists public.notas_config (
  curso_id uuid primary key references public.cursos(id) on delete cascade,
  nota_minima numeric(5, 2) not null default 51 check (nota_minima between 0 and 100),
  cerrada boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.evaluaciones (
  id uuid primary key default gen_random_uuid(),
  curso_id uuid not null references public.cursos(id) on delete cascade,
  nombre text not null check (length(trim(nombre)) between 1 and 60),
  porcentaje numeric(5, 2) not null check (porcentaje > 0 and porcentaje <= 100),
  orden int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists evaluaciones_curso_idx on public.evaluaciones (curso_id, orden);

create table if not exists public.notas_evaluacion (
  evaluacion_id uuid not null references public.evaluaciones(id) on delete cascade,
  estudiante_id uuid not null references public.estudiantes(id) on delete cascade,
  nota numeric(5, 2) not null check (nota between 0 and 100),
  registrado_por uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key (evaluacion_id, estudiante_id)
);

-- Abandono marcado por el docente (no se confunde con una nota baja ni con una nota pendiente)
create table if not exists public.notas_abandono (
  curso_id uuid not null references public.cursos(id) on delete cascade,
  estudiante_id uuid not null references public.estudiantes(id) on delete cascade,
  registrado_por uuid references auth.users(id),
  created_at timestamptz not null default now(),
  primary key (curso_id, estudiante_id)
);

alter table public.notas_config enable row level security;
alter table public.evaluaciones enable row level security;
alter table public.notas_evaluacion enable row level security;
alter table public.notas_abandono enable row level security;
grant select, insert, update, delete on public.notas_config, public.evaluaciones, public.notas_evaluacion, public.notas_abandono to service_role;

notify pgrst, 'reload schema';
