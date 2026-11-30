-- =====================================================================
-- 30 ESTUDIANTES DE PRUEBA para probar cobros, vencimientos y los botones de WhatsApp.
-- Ejecutar en el editor SQL de Supabase (después de datos_demo.sql, que crea los cursos).
--
-- · Todos tienen el celular 60539827 (con etiquetas Madre / Padre / Encargado/a),
--   así los avisos de WhatsApp te llegan a ti.
-- · Están repartidos en los cursos de ejemplo, con edades que corresponden a cada curso.
-- · Estados de cobro (calculados con la fecha de HOY en La Paz):
--      8 vencidos (sin acceso) · 2 vencen hoy · 5 por vencer (1 a 3 días) · 15 al día
-- · Llevan código PRB-001… y es_demo = true: se borran con borrar_datos_demo.sql.
-- · Se puede ejecutar varias veces: borra los PRB-* anteriores y los vuelve a crear.
-- =====================================================================

do $$
declare
  hoy date := (now() at time zone 'America/La_Paz')::date;
  ids_cursos uuid[];
  n_cursos int;

  ap_p text[] := array['Mamani','Quispe','Condori','Flores','Choque','Huanca','Apaza','Vargas','Mendoza','Rojas',
                       'Gutiérrez','Torrez','Limachi','Villca','Cruz','Fernández','Ticona','Calle','Paco','Ramos'];
  ap_m text[] := array['Cussi','Lazo','Alanoca','Yujra','Copa','Arce','Nina','Salazar','Pari','Cori',
                       'Aguirre','Ortiz','Poma','Layme','Colque','Chambi','Tarqui','Rivera','Zapata','Aliaga'];
  nom_f text[] := array['María Fernanda','Ana Lucía','Camila','Valentina','Sofía Alejandra','Daniela','Luciana','Mariana','Jhoselyn','Brisa',
                        'Nayra','Rosario','Elena','Paola Andrea','Carla'];
  nom_m text[] := array['Juan Carlos','Luis Fernando','Diego','Mateo','Sebastián','Jorge Luis','Daniel','Adrián','Rodrigo','Gabriel',
                        'Franco','Marco Antonio','Pablo','Álvaro','Iván'];
  colegios text[] := array['U.E. Villa Fátima','U.E. San Calixto','U.E. Gualberto Villarroel','U.E. Don Bosco','Colegio Americano',
                           'U.E. Simón Bolívar','U.E. Ayacucho','U.E. Franz Tamayo','UMSA','UPEA'];
  zonas text[] := array['Sopocachi','Miraflores','San Pedro','Villa Fátima','Obrajes','Calacoto','Achumani','Alto Lima','Max Paredes','Tembladerani'];
  meses text[] := array['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  dias_vencido int[] := array[2,3,5,8,12,20,33,40];
  dias_por_vencer int[] := array[1,2,3,1,2];
  dias_al_dia int[] := array[5,8,12,15,18,21,24,27,6,9,13,16,19,22,26];

  i int;
  c record;
  eid uuid;
  esfem boolean;
  edad int;
  edad_min int;
  edad_max int;
  vence date;
  cuotas int;
  inicio date;
  precio numeric;
  p int;
  fpago date;
  nombre_txt text;
  ap1 text;
  ap2 text;
begin
  select array_agg(id order by nombre) into ids_cursos from public.cursos where activo and es_demo;
  if ids_cursos is null then
    select array_agg(id order by nombre) into ids_cursos from public.cursos where activo;
  end if;
  if ids_cursos is null then
    raise exception 'No hay cursos activos. Ejecuta primero supabase/demo/datos_demo.sql.';
  end if;
  n_cursos := array_length(ids_cursos, 1);

  delete from public.estudiantes where codigo_estudiante like 'PRB-%';

  for i in 1..30 loop
    select id, precio_mensual, edad_minima, edad_maxima into c
    from public.cursos where id = ids_cursos[((i - 1) % n_cursos) + 1];

    -- Edad acorde al curso (si el curso no define rango, entre 8 y 35)
    edad_min := coalesce(c.edad_minima, 8);
    edad_max := least(coalesce(c.edad_maxima, 35), 55);
    if edad_max < edad_min then edad_max := edad_min; end if;
    edad := edad_min + ((i * 5) % (edad_max - edad_min + 1));

    esfem := (i % 2 = 0);
    ap1 := ap_p[((i * 3) % 20) + 1];
    ap2 := ap_m[((i * 7) % 20) + 1];
    nombre_txt := case when esfem then nom_f[((i * 2) % 15) + 1] else nom_m[((i * 4) % 15) + 1] end;
    precio := coalesce(c.precio_mensual, 150);

    -- Fecha de vencimiento según el grupo y cuántas cuotas ya pagó
    if i <= 8 then
      vence := hoy - dias_vencido[i];
      -- los días 29, 30 y 31 no existen en todos los meses: se baja al 28 para que el cálculo sea exacto
      if extract(day from vence) > 28 then vence := vence - (extract(day from vence)::int - 28); end if;
      cuotas := 1 + (i % 3);
    elsif i <= 10 then
      vence := hoy;
      cuotas := 1;
    elsif i <= 15 then
      vence := hoy + dias_por_vencer[i - 10];
      cuotas := 1;
    else
      vence := hoy + dias_al_dia[i - 15];
      cuotas := 1 + (i % 2);
    end if;

    inicio := (vence - make_interval(months => cuotas))::date;

    insert into public.estudiantes (
      codigo_estudiante, apellido_paterno, apellido_materno, nombres, sexo, fecha_nacimiento,
      cedula_identidad, fecha_inscripcion, fecha_inicio, fecha_final, curso_id, mensualidad,
      estado_pago, abandono, observaciones, direccion, correo, colegio, es_demo
    ) values (
      'PRB-' || lpad(i::text, 3, '0'),
      ap1, ap2, nombre_txt,
      case when esfem then 'Femenino' else 'Masculino' end,
      (hoy - make_interval(years => edad) - ((i * 37) % 300) * interval '1 day')::date,
      (9000000 + i * 12347)::text,
      inicio - 3,
      inicio,
      (inicio + interval '12 months')::date,
      c.id,
      precio,
      'activo',
      false,
      case
        when i % 6 = 0 then 'Alergia a las nueces. Avisar al apoderado ante cualquier síntoma.'
        when i % 6 = 1 then 'Prefiere sentarse adelante. Usa lentes.'
        when i % 6 = 2 then 'Paga siempre en efectivo en secretaría.'
        when i % 6 = 3 then 'Estudiante destacado; recomendado para el taller avanzado.'
        else null
      end,
      'Zona ' || zonas[(i % 10) + 1] || ', calle ' || ((i * 3) % 40 + 1) || ' #' || (100 + i * 7) || ', La Paz',
      translate(lower(split_part(nombre_txt, ' ', 1)), 'áéíóúñ', 'aeioun') || '.' || translate(lower(ap1), 'áéíóúñ', 'aeioun') || i || '@correo-prueba.com',
      colegios[(i % 10) + 1],
      true
    ) returning id into eid;

    -- Contactos: todos al mismo celular de prueba, con etiquetas distintas
    insert into public.estudiante_telefonos (estudiante_id, numero, etiqueta)
    values (eid, '60539827', case when i % 3 = 0 then 'Encargado/a' when i % 2 = 0 then 'Madre' else 'Padre' end);
    if i % 3 = 0 then
      insert into public.estudiante_telefonos (estudiante_id, numero, etiqueta) values (eid, '60539827', 'Madre');
    end if;
    if i % 5 = 0 then
      insert into public.estudiante_telefonos (estudiante_id, numero, etiqueta) values (eid, '60539827', 'Estudiante');
    end if;

    -- Menores de edad: persona autorizada a recoger
    if edad < 18 then
      insert into public.estudiante_autorizados (estudiante_id, nombre, parentesco, cedula_identidad, telefono)
      values (eid, 'Rosa ' || ap2 || ' ' || ap1, case when i % 2 = 0 then 'Tía' else 'Abuela' end, (6000000 + i * 4321)::text, '60539827');
    end if;

    -- Un segundo curso para algunos
    if i % 7 = 0 and n_cursos > 1 then
      insert into public.estudiante_cursos (estudiante_id, curso_id)
      select eid, ids_cursos[((i + 3) % n_cursos) + 1]
      where ids_cursos[((i + 3) % n_cursos) + 1] <> c.id
      on conflict do nothing;
    end if;

    -- Pagos de las cuotas ya cubiertas (una por mes, desde el inicio)
    for p in 1..cuotas loop
      fpago := (inicio + make_interval(months => p - 1))::date;
      insert into public.pagos (estudiante_id, monto, fecha_pago, mes_correspondiente, observaciones)
      values (eid, precio, fpago, meses[extract(month from fpago)::int] || ' ' || extract(year from fpago)::int, 'Pago de prueba');
    end loop;
  end loop;
end $$;

-- Comprobación: estudiantes de prueba creados y cuántos hay por curso
select c.nombre as curso, count(*) as estudiantes
from public.estudiantes e join public.cursos c on c.id = e.curso_id
where e.codigo_estudiante like 'PRB-%'
group by c.nombre order by c.nombre;
