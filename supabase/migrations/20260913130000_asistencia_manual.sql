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
