-- =====================================================
-- Escritos — migración 03: tipo de sistema «Poema» en verso
-- Pégalo en: Supabase > SQL Editor > New query > Run
-- Se puede ejecutar más de una vez: no duplica ni borra nada.
-- Requiere haber ejecutado antes la migración 01 (tabla tipos_obra).
-- =====================================================

insert into public.tipos_obra
  (id, user_id, codigo, nombre, estructura, modo, unidad, icono, fuente, meta_palabras, orden)
values
  ('00000000-0000-0000-0000-000000000003', null, 'poema', 'Poema',
   'unico', 'verso', 'Sección', 'Feather', 'lora', 0, 2)
on conflict (id) do update set
  codigo        = excluded.codigo,
  nombre        = excluded.nombre,
  estructura    = excluded.estructura,
  modo          = excluded.modo,
  unidad        = excluded.unidad,
  icono         = excluded.icono,
  fuente        = excluded.fuente,
  meta_palabras = excluded.meta_palabras,
  orden         = excluded.orden
where tipos_obra.user_id is null;
