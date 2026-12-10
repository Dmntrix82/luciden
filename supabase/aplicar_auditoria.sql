-- Auditoría completa: quién hizo qué, en todo el sistema. Repetible.
-- Pegar completo en el SQL Editor de Supabase y ejecutar.
-- Amplía la tabla historial_cambios (la misma de «Actividad reciente») y agrega registros automáticos
-- de asistencia, pedidos, inscripciones, listas y cambios de cuentas. Tarifas, evaluaciones, inicios de sesión,
-- contraseñas y descargas los anota la propia aplicación (porque se hacen con la clave de servicio).

alter table public.historial_cambios add column if not exists rol_usuario text;
alter table public.historial_cambios add column if not exists categoria text;
create index if not exists historial_cambios_fecha_idx on public.historial_cambios (fecha_hora desc);
create index if not exists historial_cambios_categoria_idx on public.historial_cambios (categoria, fecha_hora desc);

-- Ahora también se anotan inicios de sesión, cambios de contraseña, descargas, etc.
alter table public.historial_cambios drop constraint if exists historial_cambios_accion_check;
alter table public.historial_cambios add constraint historial_cambios_accion_check check (
  accion in ('creó', 'modificó', 'eliminó', 'inició sesión', 'falló el ingreso', 'cambió contraseña', 'restableció contraseña', 'descargó', 'importó', 'marcó asistencia', 'suspendió', 'reactivó', 'envió correo')
);

-- Rol del usuario que hace el cambio (para filtrar por docente, secretaria, directora, administrador)
create or replace function public.rol_usuario_actual()
returns text
language sql
security definer
stable
set search_path = public
as $$
  select case when auth.uid() is null then 'sistema' else (select rol::text from public.perfiles where id = auth.uid()) end;
$$;

-- Los registros que ya existían se clasifican por la tabla de la que vienen
update public.historial_cambios set categoria = case tabla_modificada
    when 'estudiantes' then 'Estudiantes'
    when 'pagos' then 'Cobros'
    when 'cursos' then 'Cursos'
    when 'docentes' then 'Docentes'
    when 'secretarias' then 'Secretarias'
    when 'calificaciones' then 'Notas'
    when 'contenido_pagina' then 'Página web'
    else 'Otros' end
where categoria is null;

-- ============================================================
-- Disparador general para las tablas nuevas
-- ============================================================
create or replace function public.registrar_historial_general()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor text := public.nombre_usuario_actual();
  rol text := public.rol_usuario_actual();
  r jsonb := to_jsonb(coalesce(new, old));
  o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else null end;
  texto text;
  cat text;
  acc text := case tg_op when 'INSERT' then 'creó' when 'UPDATE' then 'modificó' else 'eliminó' end;
  quien text := actor;
  nombre_a text;
  nombre_b text;
begin
  if tg_table_name = 'asistencia_docentes' then
    cat := 'Asistencia de docentes';
    select nombres into nombre_a from public.docentes where id = (r ->> 'docente_id')::uuid;
    quien := coalesce(nombre_a, 'Docente');
    if tg_op = 'INSERT' then
      acc := 'marcó asistencia';
      texto := coalesce(nombre_a, 'Un docente') || ' marcó su entrada a las ' || left(r ->> 'hora_llegada', 5) || ' (' || (r ->> 'fecha') || ').';
    elsif tg_op = 'UPDATE' then
      if o ->> 'hora_salida' is null and r ->> 'hora_salida' is not null then
        acc := 'marcó asistencia';
        texto := coalesce(nombre_a, 'Un docente') || ' marcó su salida a las ' || left(r ->> 'hora_salida', 5) || ' (' || (r ->> 'fecha') || ').';
      elsif auth.uid() is not null and (o ->> 'hora_llegada' is distinct from r ->> 'hora_llegada' or o ->> 'hora_salida' is distinct from r ->> 'hora_salida') then
        texto := actor || ' cambió la asistencia de ' || coalesce(nombre_a, 'un docente') || ' del ' || (r ->> 'fecha') || ': ingreso ' || left(coalesce(r ->> 'hora_llegada', '—'), 5) || ', salida ' || left(coalesce(r ->> 'hora_salida', '—'), 5) || '.';
      else
        return new;
      end if;
    else
      texto := actor || ' eliminó la asistencia de ' || coalesce(nombre_a, 'un docente') || ' del ' || (r ->> 'fecha') || '.';
    end if;
  elsif tg_table_name = 'solicitudes_material' then
    cat := 'Pedidos';
    select nombres into nombre_a from public.docentes where id = (r ->> 'docente_id')::uuid;
    if tg_op = 'INSERT' then
      texto := coalesce(nombre_a, actor) || ' hizo un pedido: ' || left(coalesce(r ->> 'descripcion', ''), 120) || '.';
    elsif tg_op = 'UPDATE' then
      if o ->> 'estado' is not distinct from r ->> 'estado' then return new; end if;
      texto := actor || ' marcó el pedido de ' || coalesce(nombre_a, 'un docente') || ' como «' || (r ->> 'estado') || '».';
    else
      texto := actor || ' eliminó un pedido de ' || coalesce(nombre_a, 'un docente') || '.';
    end if;
  elsif tg_table_name = 'inscripciones' then
    cat := 'Inscripciones';
    select (nombres || ' ' || apellido_paterno) into nombre_a from public.estudiantes where id = (r ->> 'estudiante_id')::uuid;
    select nombre into nombre_b from public.cursos where id = (r ->> 'curso_id')::uuid;
    if tg_op = 'INSERT' then
      texto := actor || ' inscribió a ' || coalesce(nombre_a, 'un estudiante') || ' en «' || coalesce(nombre_b, 'un curso') || '» (Bs ' || (r ->> 'mensualidad') || ' al mes).';
    elsif tg_op = 'UPDATE' then
      if o ->> 'estado' is not distinct from r ->> 'estado' and o ->> 'mensualidad' is not distinct from r ->> 'mensualidad' then return new; end if;
      texto := actor || ' cambió la inscripción de ' || coalesce(nombre_a, 'un estudiante') || ' en «' || coalesce(nombre_b, 'un curso') || '»: ' || coalesce(r ->> 'estado', '') || ', Bs ' || (r ->> 'mensualidad') || '.';
    else
      texto := actor || ' eliminó la inscripción de ' || coalesce(nombre_a, 'un estudiante') || ' en «' || coalesce(nombre_b, 'un curso') || '».';
    end if;
  elsif tg_table_name = 'listas_asistencia' then
    cat := 'Asistencia de estudiantes';
    select nombre into nombre_b from public.cursos where id = (r ->> 'curso_id')::uuid;
    if tg_op <> 'INSERT' then return coalesce(new, old); end if;
    texto := actor || ' abrió la lista de asistencia del ' || (r ->> 'fecha') || ' en «' || coalesce(nombre_b, 'un curso') || '».';
  elsif tg_table_name = 'perfiles' then
    cat := 'Cuentas y contraseñas';
    if tg_op <> 'UPDATE' or auth.uid() is null then return coalesce(new, old); end if; -- los cambios con clave de servicio los anota la aplicación
    nombre_a := coalesce(r ->> 'nombre_completo', r ->> 'nombre_usuario');
    if o ->> 'rol' is distinct from r ->> 'rol' then
      texto := actor || ' cambió el rol de ' || nombre_a || ' de «' || (o ->> 'rol') || '» a «' || (r ->> 'rol') || '».';
    elsif o ->> 'activo' is distinct from r ->> 'activo' then
      acc := case when (r ->> 'activo')::boolean then 'reactivó' else 'suspendió' end;
      texto := actor || (case when (r ->> 'activo')::boolean then ' reactivó' else ' desactivó' end) || ' la cuenta de ' || nombre_a || '.';
    elsif o ->> 'nombre_usuario' is distinct from r ->> 'nombre_usuario' then
      texto := actor || ' cambió el usuario de ' || nombre_a || ' de «' || coalesce(o ->> 'nombre_usuario', '') || '» a «' || coalesce(r ->> 'nombre_usuario', '') || '».';
    else
      return new;
    end if;
  elsif tg_table_name = 'horarios_planificaciones' then
    cat := 'Horarios';
    if tg_op = 'UPDATE' and o ->> 'nombre' is not distinct from r ->> 'nombre' then return new; end if;
    texto := actor || (case tg_op when 'INSERT' then ' creó' when 'UPDATE' then ' renombró' else ' eliminó' end) || ' la planificación de horarios «' || coalesce(r ->> 'nombre', '') || '».';
  else
    return coalesce(new, old);
  end if;

  insert into public.historial_cambios (tabla_modificada, registro_id, accion, descripcion_legible, usuario_id, usuario_nombre, rol_usuario, categoria)
  values (tg_table_name, coalesce(r ->> 'id', ''), acc, texto, auth.uid(), quien, rol, cat);
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['asistencia_docentes', 'solicitudes_material', 'inscripciones', 'listas_asistencia', 'perfiles', 'horarios_planificaciones'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists trg_historial_general on public.%I', t);
      execute format('create trigger trg_historial_general after insert or update or delete on public.%I for each row execute function public.registrar_historial_general()', t);
    end if;
  end loop;
end $$;

-- Los disparadores anteriores también guardan el rol y la categoría
create or replace function public.historial_completar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.rol_usuario := coalesce(new.rol_usuario, public.rol_usuario_actual());
  new.categoria := coalesce(new.categoria, case new.tabla_modificada
    when 'estudiantes' then 'Estudiantes'
    when 'pagos' then 'Cobros'
    when 'cursos' then 'Cursos'
    when 'docentes' then 'Docentes'
    when 'secretarias' then 'Secretarias'
    when 'calificaciones' then 'Notas'
    when 'contenido_pagina' then 'Página web'
    else 'Otros' end);
  return new;
end;
$$;
drop trigger if exists trg_historial_completar on public.historial_cambios;
create trigger trg_historial_completar before insert on public.historial_cambios
for each row execute function public.historial_completar();

-- Auditoría de las correcciones de asistencia ya tiene su tabla propia: se refleja aquí también
create or replace function public.historial_desde_correccion()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare nombre_a text;
begin
  select nombres into nombre_a from public.docentes where id = new.docente_id;
  insert into public.historial_cambios (tabla_modificada, registro_id, accion, descripcion_legible, usuario_id, usuario_nombre, rol_usuario, categoria)
  values ('asistencia_docentes_auditoria', coalesce(new.asistencia_id::text, ''), 'modificó',
    coalesce(new.hecho_por_nombre, 'Alguien') || ' corrigió la asistencia de ' || coalesce(nombre_a, 'un docente') || '. Motivo: «' || new.motivo || '».',
    new.hecho_por, new.hecho_por_nombre, (select rol::text from public.perfiles where id = new.hecho_por), 'Pagos a docentes');
  return new;
end;
$$;
do $$
begin
  if to_regclass('public.asistencia_docentes_auditoria') is not null then
    drop trigger if exists trg_historial_correccion on public.asistencia_docentes_auditoria;
    create trigger trg_historial_correccion after insert on public.asistencia_docentes_auditoria
    for each row execute function public.historial_desde_correccion();
  end if;
end $$;

-- La directora y el administrador leen todo; nadie puede borrar ni editar el historial desde la aplicación
grant select on public.historial_cambios to authenticated;
grant select, insert on public.historial_cambios to service_role;

notify pgrst, 'reload schema';
