-- El docente no veía sus propios datos ("Tu cuenta todavía no tiene datos de docente asociados"):
-- faltaba la regla que le deja leer SU fila. Repetible. Pegar completo en el SQL Editor de Supabase y ejecutar.

drop policy if exists "docentes_select_propio" on public.docentes;
create policy "docentes_select_propio" on public.docentes
  for select using (perfil_id = auth.uid());

notify pgrst, 'reload schema';
