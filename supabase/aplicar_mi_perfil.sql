-- Mi perfil: foto de perfil y edición de los propios datos. Repetible (no pasa nada si se ejecuta dos veces).
-- Pegar completo en el SQL Editor de Supabase y ejecutar.

alter table public.perfiles add column if not exists foto_url text;

drop policy if exists "perfiles_update_propio" on public.perfiles;
create policy "perfiles_update_propio" on public.perfiles
  for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "perfiles_foto_insertar" on storage.objects;
create policy "perfiles_foto_insertar" on storage.objects
  for insert with check (bucket_id = 'contenido-publico' and name like 'perfiles/' || auth.uid()::text || '.%');

drop policy if exists "perfiles_foto_actualizar" on storage.objects;
create policy "perfiles_foto_actualizar" on storage.objects
  for update using (bucket_id = 'contenido-publico' and name like 'perfiles/' || auth.uid()::text || '.%');

notify pgrst, 'reload schema';
