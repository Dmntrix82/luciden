-- Asistencia por clase: el sistema reconoce a qué clase está llegando el docente.
-- Clases seguidas (con 30 minutos o menos entre ellas) cuentan como un solo turno: una entrada y una salida.
-- Clases separadas en el día se marcan por separado.
-- Requiere haber ejecutado antes aplicar_puntualidad.sql. Repetible.

alter table public.asistencia_docentes add column if not exists clases text;

-- Antes solo se permitía una marca por día; ahora una por turno
alter table public.asistencia_docentes drop constraint if exists asistencia_docentes_docente_id_fecha_key;
create unique index if not exists asistencia_docentes_por_turno
  on public.asistencia_docentes (docente_id, fecha, (coalesce(programada_entrada, time '00:00')));

-- Turno que corresponde a una hora: el que está en curso o el siguiente; si ya pasaron todos, el último.
create or replace function public.bloque_docente(p_docente uuid, p_fecha date, p_hora time)
returns table (inicio time, fin time, clases text)
language sql
security definer
stable
set search_path = public
as $$
  with del_dia as (
    select h.hora_inicio as i, h.hora_fin as f, c.nombre
    from public.curso_horarios h
    join public.cursos c on c.id = h.curso_id
    where c.docente_id = p_docente and c.activo and h.dia_semana = extract(isodow from p_fecha)
  ),
  marcadas as (
    select *, max(f) over (order by i, f rows between unbounded preceding and 1 preceding) as fin_previo
    from del_dia
  ),
  agrupadas as (
    select *, sum(case when fin_previo is null or i - fin_previo > interval '30 minutes' then 1 else 0 end) over (order by i, f) as turno
    from marcadas
  ),
  turnos as (
    select min(i) as inicio, max(f) as fin, string_agg(nombre || ' (' || to_char(i, 'HH24:MI') || ')', ', ' order by i) as clases
    from agrupadas
    group by turno
  )
  select t.inicio, t.fin, t.clases
  from turnos t
  order by (t.fin <= p_hora), case when t.fin > p_hora then t.inicio end, t.inicio desc
  limit 1;
$$;
revoke all on function public.bloque_docente(uuid, date, time) from public, anon;
grant execute on function public.bloque_docente(uuid, date, time) to authenticated, service_role;

create or replace function public.calcular_puntualidad()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  diferencia int;
begin
  -- El turno y la tolerancia se fijan al crear la marca y no cambian aunque después se editen los horarios
  if tg_op = 'INSERT' or old.tolerancia_min is null or new.fecha <> old.fecha or new.docente_id <> old.docente_id then
    select b.inicio, b.fin, b.clases
      into new.programada_entrada, new.programada_salida, new.clases
      from public.bloque_docente(new.docente_id, new.fecha, new.hora_llegada) b;
    new.tolerancia_min := coalesce((select (valor ->> 'minutos')::int from public.config_sistema where clave = 'tolerancia_asistencia'), 0);
  end if;

  new.minutos_atraso := 0;
  new.minutos_antes := 0;
  new.minutos_extra := 0;
  new.estado_llegada := null;

  if new.programada_entrada is not null then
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

notify pgrst, 'reload schema';
