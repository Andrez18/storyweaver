-- =====================================================
-- Escritos — migración 06: compartir perfiles de autor con enlaces cortos
-- Pégalo en: Supabase > SQL Editor > New query > Run
-- Se puede ejecutar más de una vez: no duplica ni borra datos.
-- Requiere las migraciones 01–05 y la tabla perfiles.
-- =====================================================

-- La tabla nace con los dos destinos posibles. Si ya existía desde la 05,
-- el `if not exists` no la toca y los `alter` de abajo la actualizan.
create table if not exists public.enlaces_cortos (
  codigo   text primary key check (codigo ~ '^[a-z0-9]{4,16}$'),
  obra_id  uuid references public.escritos(id) on delete cascade,
  autor_id uuid references public.perfiles(id) on delete cascade,
  creado   timestamptz not null default now(),
  check ((obra_id is not null) <> (autor_id is not null))
);

alter table public.enlaces_cortos
  add column if not exists autor_id uuid references public.perfiles(id) on delete cascade;

-- Las obras dejan de ser obligatorias para que el mismo código pueda apuntar
-- a un perfil de autor.
alter table public.enlaces_cortos alter column obra_id drop not null;

create index if not exists enlaces_cortos_obra_idx on public.enlaces_cortos (obra_id);
create index if not exists enlaces_cortos_autor_idx on public.enlaces_cortos (autor_id);

create unique index if not exists enlaces_cortos_obra_unico
  on public.enlaces_cortos (obra_id)
  where obra_id is not null;

create unique index if not exists enlaces_cortos_autor_unico
  on public.enlaces_cortos (autor_id)
  where autor_id is not null;

alter table public.enlaces_cortos
  drop constraint if exists enlaces_cortos_un_solo_destino;

alter table public.enlaces_cortos
  add constraint enlaces_cortos_un_solo_destino
  check ((obra_id is not null) <> (autor_id is not null));

-- ---------- Permisos de acceso a la API ----------
grant select, insert on public.enlaces_cortos to anon, authenticated;
grant all on public.enlaces_cortos to service_role;

-- ---------- Seguridad por filas ----------
alter table public.enlaces_cortos enable row level security;

drop policy if exists "Cualquiera lee enlaces cortos" on public.enlaces_cortos;
create policy "Cualquiera lee enlaces cortos"
  on public.enlaces_cortos for select
  to anon, authenticated
  using (true);

-- Se puede acortar una obra publicada, un borrador propio o el perfil de un
-- autor que ya tiene obras publicadas (o el perfil propio).
drop policy if exists "Se acortan destinos visibles" on public.enlaces_cortos;
create policy "Se acortan destinos visibles"
  on public.enlaces_cortos for insert
  to anon, authenticated
  with check (
    (
      obra_id is not null
      and exists (
        select 1 from public.escritos e
        where e.id = obra_id
          and (e.estado = 'publicado' or e.user_id = auth.uid())
      )
    )
    or (
      autor_id is not null
      and (
        autor_id = auth.uid()
        or exists (
          select 1 from public.perfiles p
          where p.id = autor_id
        )
        or exists (
          select 1 from public.escritos e
          where e.user_id = autor_id
            and e.estado = 'publicado'
        )
      )
    )
  );

-- Recarga el esquema de PostgREST para que los cambios aparezcan de inmediato.
notify pgrst, 'reload schema';
