-- Inscribir a un estudiante en más cursos sin que cambien los meses que ya pagó.
-- Pegar en el SQL Editor de Supabase y ejecutar. Repetible.

-- Corrección que se suma a los pagos cuando cambia la mensualidad (los pagos reales no se tocan).
alter table public.estudiantes add column if not exists ajuste_pagos numeric(12, 2) not null default 0;

notify pgrst, 'reload schema';
