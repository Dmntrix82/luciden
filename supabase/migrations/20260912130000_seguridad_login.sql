-- Endurecimiento del inicio de sesión y de la creación de cuentas.

-- 1) El rol y el estado de una cuenta solo cambian por admin_db o por el servidor
--    (clave de servicio), que a su vez comprueba el rol de quien pide el cambio.
--    Un usuario normal NUNCA puede cambiarse el rol, ni siquiera con llamadas directas a la API.
create or replace function public.proteger_rol_perfil()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.rol is distinct from old.rol or new.activo is distinct from old.activo)
     and auth.role() is distinct from 'service_role'
     and public.rol_actual() is distinct from 'admin_db' then
    raise exception 'No tienes permiso para modificar el rol o el estado de la cuenta.';
  end if;
  return new;
end;
$$;

-- 2) Ya no se puede preguntar "¿qué correo tiene este usuario?" sin iniciar sesión.
--    Solo el servidor (service_role) resuelve usuario -> correo durante el login.
revoke execute on function public.correo_por_usuario(text) from public, anon, authenticated;
grant execute on function public.correo_por_usuario(text) to service_role;

-- Disponibilidad de usuario: solo personal con sesión (al crear cuentas)
revoke execute on function public.nombre_usuario_disponible(text) from public, anon;
grant execute on function public.nombre_usuario_disponible(text) to authenticated, service_role;

-- 3) Freno a la fuerza bruta: intentos fallidos por IP + usuario
create table if not exists public.intentos_login (
  clave text primary key,
  intentos int not null default 0,
  primer_intento timestamptz not null default now(),
  bloqueado_hasta timestamptz
);
alter table public.intentos_login enable row level security;
-- Sin políticas y sin permisos: solo el servidor (service_role) la usa.
revoke all on public.intentos_login from public, anon, authenticated;
grant all on public.intentos_login to service_role;

-- Limpieza opcional: borra registros viejos (puede ejecutarse a mano de vez en cuando)
-- delete from public.intentos_login where coalesce(bloqueado_hasta, primer_intento) < now() - interval '1 day';
