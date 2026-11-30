-- El servidor (clave de servicio = rol service_role) necesita permisos sobre las tablas
-- para crear cuentas, asignar roles y registrar asistencias con código.
-- Las tablas se crearon por conexión directa, así que nunca se le otorgaron.
-- service_role solo se usa desde el servidor (nunca llega al navegador).

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Para las tablas y funciones que se creen de aquí en adelante
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;

-- La tabla de intentos de login sigue cerrada para el resto de roles
revoke all on public.intentos_login from public, anon, authenticated;
