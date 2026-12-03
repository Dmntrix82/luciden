-- La dirección puede hacer todo lo que hace la secretaria, y además gestionar las cuentas de secretaria.
-- Repetible. Pegar completo en el SQL Editor de Supabase y ejecutar.

-- Las reglas de escritura de la secretaria usan esta función: ahora la dirección también pasa.
create or replace function public.es_secretaria_editora()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.rol_actual() = 'admin_contenido'
         or (public.rol_actual() = 'secretaria' and coalesce(public.secretaria_es_editor(), false));
$$;

do $$
declare t text;
begin
  -- Lectura para la dirección
  foreach t in array array['estudiantes','estudiante_telefonos','estudiante_cursos','estudiante_autorizados','pagos','cursos',
    'curso_horarios','docentes','solicitudes_material','secretarias','listas_asistencia','asistencias','asistencia_docentes','calificaciones'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists "%s_direccion_ve" on public.%I', t, t);
      execute format('create policy "%s_direccion_ve" on public.%I for select using (public.rol_actual() = ''admin_contenido'')', t, t);
    end if;
  end loop;

  -- Asistencia de estudiantes y docentes: registrar y corregir
  foreach t in array array['asistencias','asistencia_docentes'] loop
    execute format('drop policy if exists "%s_direccion_inserta" on public.%I', t, t);
    execute format('create policy "%s_direccion_inserta" on public.%I for insert with check (public.rol_actual() = ''admin_contenido'')', t, t);
    execute format('drop policy if exists "%s_direccion_actualiza" on public.%I', t, t);
    execute format('create policy "%s_direccion_actualiza" on public.%I for update using (public.rol_actual() = ''admin_contenido'') with check (public.rol_actual() = ''admin_contenido'')', t, t);
  end loop;
end $$;

-- Editar los datos y documentos de las secretarias
drop policy if exists "secretarias_direccion_actualiza" on public.secretarias;
create policy "secretarias_direccion_actualiza" on public.secretarias
  for update using (public.rol_actual() = 'admin_contenido') with check (public.rol_actual() = 'admin_contenido');

notify pgrst, 'reload schema';
