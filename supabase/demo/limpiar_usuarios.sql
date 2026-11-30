-- =====================================================================
-- LIMPIAR USUARIOS: deja SOLO la cuenta "lucidenBD" (administrador de base de datos)
-- y elimina todas las demás cuentas (directora anterior, secretarias, docentes, públicos).
-- Ejecutar en el editor SQL de Supabase. NO se puede deshacer.
--
-- Qué se conserva: estudiantes, cursos, pagos, textos y fotos del sitio y los docentes demo
-- (es_demo). Qué se borra: las cuentas de acceso, las fichas de secretarias y los docentes
-- que tenían cuenta propia. Los registros que ellos crearon quedan sin "autor".
--
-- Después de ejecutarlo, entra como lucidenBD y crea las cuentas nuevas desde
-- "Gestión de usuarios" (usuario automático: primernombre.rol).
-- =====================================================================

do $$
declare
  bd uuid;
  ref record;
begin
  select id into bd from public.perfiles
  where nombre_usuario ilike 'lucidenBD' and rol = 'admin_db'
  limit 1;

  if bd is null then
    raise exception 'No se encontró la cuenta lucidenBD con rol admin_db. No se borró nada.';
  end if;

  -- Referencias a usuarios que no se borran en cascada: se dejan sin autor.
  -- Si alguna tabla o columna todavía no existe en tu base, simplemente se omite.
  for ref in
    select * from (values
      ('estudiantes', 'created_by'),
      ('historial_cambios', 'usuario_id'),
      ('contenido_pagina', 'updated_by'),
      ('asistencias', 'registrado_por'),
      ('asistencia_docentes', 'registrado_por'),
      ('calificaciones', 'registrado_por'),
      ('pagos', 'registrado_por'),
      ('solicitudes_material', 'atendida_por')
    ) as r(tabla, columna)
  loop
    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = ref.tabla and column_name = ref.columna
    ) then
      execute format('update public.%I set %I = null where %I is not null and %I <> $1',
                     ref.tabla, ref.columna, ref.columna, ref.columna)
      using bd;
    end if;
  end loop;

  -- Docentes que tenían cuenta propia (los docentes demo no tienen cuenta y se conservan)
  update public.cursos set docente_id = null
  where docente_id in (select id from public.docentes where perfil_id is not null and perfil_id <> bd);
  delete from public.docentes where perfil_id is not null and perfil_id <> bd;

  -- Cuentas de acceso (esto elimina también sus perfiles y fichas de secretaria)
  delete from auth.users where id <> bd;
end $$;

-- Comprobación: debe mostrar 1 cuenta (lucidenBD)
select p.nombre_usuario, p.rol, p.activo
from public.perfiles p
order by p.created_at;
