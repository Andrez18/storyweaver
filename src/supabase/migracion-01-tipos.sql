-- =====================================================
-- Escritos — migración 01: tipos de obra
-- Pégalo en: Supabase > SQL Editor > New query > Run
-- Se puede ejecutar más de una vez: todo es aditivo.
-- =====================================================

-- 1) Tabla de tipos. Los del sistema llevan `codigo`; los propios, null.
create table if not exists public.tipos_obra (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users(id) on delete cascade,
  codigo        text unique,
  nombre        text not null default '',
  estructura    text not null default 'unico' check (estructura in ('unico','capitulos')),
  modo          text not null default 'prosa' check (modo in ('prosa','verso')),
  unidad        text not null default 'Sección',
  icono         text not null default 'FileText',
  fuente        text not null default 'newsreader',
  meta_palabras integer not null default 0 check (meta_palabras >= 0),
  orden         integer not null default 0,
  archivado     boolean not null default false,
  creado        timestamptz not null default now()
);

-- 2) Tipo del sistema «Escrito» con id fijo (respaldo y migración).
insert into public.tipos_obra
  (id, user_id, codigo, nombre, estructura, modo, unidad, icono, fuente, meta_palabras, orden)
values
  ('00000000-0000-0000-0000-000000000001', null, 'escrito', 'Escrito',
   'unico', 'prosa', 'Sección', 'FileText', 'newsreader', 1500, 0)
on conflict (id) do nothing;

-- 3) Columnas nuevas de las obras (no se borra nada).
alter table public.escritos
  add column if not exists tipo_id       uuid references public.tipos_obra(id),
  add column if not exists sinopsis      text not null default '',
  add column if not exists meta_palabras integer not null default 0,
  add column if not exists palabras      integer not null default 0;

-- 4) Las obras que ya existían pasan al tipo «Escrito».
update public.escritos
set tipo_id = '00000000-0000-0000-0000-000000000001'
where tipo_id is null;

alter table public.escritos
  alter column tipo_id set default '00000000-0000-0000-0000-000000000001';

create index if not exists escritos_tipo_idx on public.escritos (tipo_id);

-- 5) Permisos y RLS de los tipos: todos leen; cada quien gestiona los suyos.
grant select on public.tipos_obra to anon, authenticated;
grant insert, update, delete on public.tipos_obra to authenticated;
grant all on public.tipos_obra to service_role;

alter table public.tipos_obra enable row level security;

drop policy if exists "Tipos visibles para todos" on public.tipos_obra;
create policy "Tipos visibles para todos"
  on public.tipos_obra for select to anon, authenticated using (true);

drop policy if exists "Cada uno crea sus tipos" on public.tipos_obra;
create policy "Cada uno crea sus tipos"
  on public.tipos_obra for insert to authenticated
  with check (auth.uid() = user_id and codigo is null);

drop policy if exists "Cada uno edita sus tipos" on public.tipos_obra;
create policy "Cada uno edita sus tipos"
  on public.tipos_obra for update to authenticated
  using (auth.uid() = user_id and codigo is null)
  with check (auth.uid() = user_id and codigo is null);

drop policy if exists "Cada uno borra sus tipos" on public.tipos_obra;
create policy "Cada uno borra sus tipos"
  on public.tipos_obra for delete to authenticated
  using (auth.uid() = user_id and codigo is null);
