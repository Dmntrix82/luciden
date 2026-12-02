-- Duración propia por clase colocada
-- Duración propia de una clase ya colocada (por ejemplo, mate dura 3 h pero el miércoles solo 1 h).
-- Si es null, la clase dura lo mismo que su curso.
alter table public.horarios_bloques add column if not exists duracion_min int check (duracion_min is null or duracion_min between 15 and 720);

notify pgrst, 'reload schema';
