-- Cada curso del estudiante tiene su propia cuenta (precio, fechas, pagos y deuda).
-- Así inscribirse en otro curso no mezcla lo que ya pagó, y se puede marcar que dejó un curso.
-- Pegar completo en el SQL Editor de Supabase y ejecutar. Repetible.

create table if not exists public.inscripciones (
  id uuid primary key default gen_random_uuid(),
  estudiante_id uuid not null references public.estudiantes(id) on delete cascade,
  curso_id uuid not null references public.cursos(id) on delete cascade,
  mensualidad numeric(10, 2) not null default 0 check (mensualidad >= 0),
  fecha_inicio date not null,
  fecha_final date,
  estado text not null default 'activa' check (estado in ('activa', 'terminada', 'retirada')),
  fecha_baja date,
  created_at timestamptz not null default now()
);
create unique index if not exists inscripciones_una_activa on public.inscripciones (estudiante_id, curso_id) where estado = 'activa';
create index if not exists inscripciones_estudiante_idx on public.inscripciones (estudiante_id);
create index if not exists inscripciones_curso_idx on public.inscripciones (curso_id);

alter table public.pagos add column if not exists inscripcion_id uuid references public.inscripciones(id) on delete set null;
create index if not exists pagos_inscripcion_idx on public.pagos (inscripcion_id);

alter table public.inscripciones enable row level security;
grant select, insert, update, delete on public.inscripciones to authenticated;
grant all on public.inscripciones to service_role;

drop policy if exists "inscripciones_admin_db" on public.inscripciones;
create policy "inscripciones_admin_db" on public.inscripciones
  for all using (public.rol_actual() = 'admin_db') with check (public.rol_actual() = 'admin_db');
drop policy if exists "inscripciones_ve_personal" on public.inscripciones;
create policy "inscripciones_ve_personal" on public.inscripciones
  for select using (public.rol_actual() in ('secretaria', 'admin_contenido'));
drop policy if exists "inscripciones_escribe_personal" on public.inscripciones;
create policy "inscripciones_escribe_personal" on public.inscripciones
  for all using (public.es_secretaria_editora()) with check (public.es_secretaria_editora());

-- Estudiantes que ya existían: cada curso suyo pasa a tener su inscripción.
-- El curso principal se queda con la mensualidad que tenía (menos el precio de sus cursos adicionales).
-- Todos los pagos anteriores se asignan al curso principal.
do $$
begin
  if not exists (select 1 from public.inscripciones) then
    insert into public.inscripciones (estudiante_id, curso_id, mensualidad, fecha_inicio, fecha_final, estado, fecha_baja)
    select e.id, e.curso_id,
           greatest(0, e.mensualidad - coalesce((select sum(c2.precio_mensual) from public.estudiante_cursos x join public.cursos c2 on c2.id = x.curso_id where x.estudiante_id = e.id), 0)),
           coalesce(e.fecha_inicio, e.fecha_inscripcion), e.fecha_final,
           case when e.abandono or e.estado_pago = 'desactivado' then 'retirada' else 'activa' end,
           case when e.abandono or e.estado_pago = 'desactivado' then current_date end
    from public.estudiantes e
    where e.curso_id is not null;

    insert into public.inscripciones (estudiante_id, curso_id, mensualidad, fecha_inicio, fecha_final, estado, fecha_baja)
    select x.estudiante_id, x.curso_id, coalesce(c.precio_mensual, 0), coalesce(e.fecha_inicio, e.fecha_inscripcion), e.fecha_final,
           case when e.abandono or e.estado_pago = 'desactivado' then 'retirada' else 'activa' end,
           case when e.abandono or e.estado_pago = 'desactivado' then current_date end
    from public.estudiante_cursos x
    join public.estudiantes e on e.id = x.estudiante_id
    join public.cursos c on c.id = x.curso_id
    where x.curso_id is distinct from e.curso_id;

    update public.pagos p
       set inscripcion_id = i.id
      from public.inscripciones i
      join public.estudiantes e on e.id = i.estudiante_id and e.curso_id = i.curso_id
     where p.estudiante_id = i.estudiante_id and p.inscripcion_id is null;
  end if;
end $$;

notify pgrst, 'reload schema';
