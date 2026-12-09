-- Puntualidad de docentes (temprano / a tiempo / tarde), tiempo extra y ajustes de los indicadores.
-- Repetible. Pegar completo en el SQL Editor de Supabase y ejecutar.

create table if not exists public.config_sistema (
  clave text primary key,
  valor jsonb not null,
  updated_at timestamptz not null default now()
);
-- Solo el servidor (que comprueba el rol) lee y escribe estos ajustes
alter table public.config_sistema enable row level security;
grant select, insert, update, delete on public.config_sistema to service_role;
insert into public.config_sistema (clave, valor) values ('tolerancia_asistencia', '{"minutos": 0}') on conflict (clave) do nothing;

alter table public.asistencia_docentes add column if not exists programada_entrada time;
alter table public.asistencia_docentes add column if not exists programada_salida time;
alter table public.asistencia_docentes add column if not exists tolerancia_min int;
alter table public.asistencia_docentes add column if not exists estado_llegada text;
alter table public.asistencia_docentes add column if not exists minutos_atraso int not null default 0;
alter table public.asistencia_docentes add column if not exists minutos_antes int not null default 0;
alter table public.asistencia_docentes add column if not exists minutos_extra int not null default 0;

-- La hora que le tocaba sale de los horarios de sus cursos activos de ese día (primera entrada, última salida).
-- Se guarda junto a la marca: cambiar horarios o tolerancia después NO altera lo ya registrado.
create or replace function public.calcular_puntualidad()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  diferencia int;
begin
  if tg_op = 'INSERT' or old.tolerancia_min is null or new.fecha <> old.fecha or new.docente_id <> old.docente_id then
    select min(h.hora_inicio), max(h.hora_fin)
      into new.programada_entrada, new.programada_salida
      from public.curso_horarios h
      join public.cursos c on c.id = h.curso_id
     where c.docente_id = new.docente_id and c.activo and h.dia_semana = extract(isodow from new.fecha);
    new.tolerancia_min := coalesce((select (valor ->> 'minutos')::int from public.config_sistema where clave = 'tolerancia_asistencia'), 0);
  end if;

  new.minutos_atraso := 0;
  new.minutos_antes := 0;
  new.minutos_extra := 0;
  new.estado_llegada := null;

  if new.programada_entrada is not null then
    -- Minutos completos: con tolerancia 0, 9:00:53 todavía es a tiempo y 9:01:00 es 1 minuto tarde
    diferencia := floor(extract(epoch from (new.hora_llegada - new.programada_entrada)) / 60);
    if diferencia > new.tolerancia_min then
      new.estado_llegada := 'tarde';
      new.minutos_atraso := diferencia;
    elsif floor(extract(epoch from (new.programada_entrada - new.hora_llegada)) / 60) >= 1 then
      new.estado_llegada := 'temprano';
      new.minutos_antes := floor(extract(epoch from (new.programada_entrada - new.hora_llegada)) / 60);
    else
      new.estado_llegada := 'a_tiempo';
    end if;
  end if;

  if new.programada_salida is not null and new.hora_salida is not null then
    new.minutos_extra := greatest(0, floor(extract(epoch from (new.hora_salida - new.programada_salida)) / 60));
  end if;
  return new;
end $$;

drop trigger if exists trg_puntualidad on public.asistencia_docentes;
create trigger trg_puntualidad
before insert or update on public.asistencia_docentes
for each row execute function public.calcular_puntualidad();

-- Calcula las marcas que ya existían (con los horarios actuales)
update public.asistencia_docentes set fecha = fecha where tolerancia_min is null;

notify pgrst, 'reload schema';
