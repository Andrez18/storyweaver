-- =====================================================
-- Escritos — migración 04: me gustas, favoritos y escritores seguidos
-- Pégalo en: Supabase > SQL Editor > New query > Run
-- Se puede ejecutar más de una vez: no duplica ni borra datos.
-- Requiere las migraciones 01–03 y las tablas escritos/perfiles.
-- =====================================================

-- ---------- Me gustas ----------
create table if not exists public.me_gustas (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null references auth.users(id) on delete cascade default auth.uid(),
  obra_id  uuid not null references public.escritos(id) on delete cascade,
  creado   timestamptz not null default now(),
  unique (user_id, obra_id)
);

create index if not exists me_gustas_obra_idx on public.me_gustas (obra_id);
create index if not exists me_gustas_user_idx on public.me_gustas (user_id);

-- ---------- Favoritos (privados de cada persona) ----------
create table if not exists public.favoritos (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null references auth.users(id) on delete cascade default auth.uid(),
  obra_id  uuid not null references public.escritos(id) on delete cascade,
  creado   timestamptz not null default now(),
  unique (user_id, obra_id)
);

create index if not exists favoritos_user_idx on public.favoritos (user_id, creado desc);
create index if not exists favoritos_obra_idx on public.favoritos (obra_id);

-- ---------- Escritores seguidos ----------
create table if not exists public.suscripciones (
  id           uuid primary key default gen_random_uuid(),
  seguidor_id  uuid not null references auth.users(id) on delete cascade default auth.uid(),
  autor_id     uuid not null references auth.users(id) on delete cascade,
  creado       timestamptz not null default now(),
  unique (seguidor_id, autor_id),
  check (seguidor_id <> autor_id)
);

create index if not exists suscripciones_seguidor_idx on public.suscripciones (seguidor_id);
create index if not exists suscripciones_autor_idx on public.suscripciones (autor_id);

-- ---------- Totales públicos para las tarjetas y el lector ----------
create or replace view public.me_gustas_por_obra
with (security_invoker = true) as
select obra_id, count(*)::int as total
from public.me_gustas
group by obra_id;

create or replace view public.seguidores_por_autor
with (security_invoker = true) as
select autor_id, count(*)::int as total
from public.suscripciones
group by autor_id;

grant select on public.me_gustas_por_obra to anon, authenticated;
grant select on public.seguidores_por_autor to anon, authenticated;
grant all on public.me_gustas_por_obra to service_role;
grant all on public.seguidores_por_autor to service_role;

-- ---------- Permisos de acceso a la API ----------
grant select on public.me_gustas to anon, authenticated;
grant insert, delete on public.me_gustas to authenticated;
grant all on public.me_gustas to service_role;

grant select, insert, delete on public.favoritos to authenticated;
grant all on public.favoritos to service_role;

grant select on public.suscripciones to anon, authenticated;
grant insert, delete on public.suscripciones to authenticated;
grant all on public.suscripciones to service_role;

-- ---------- Seguridad por filas ----------
alter table public.me_gustas enable row level security;
alter table public.favoritos enable row level security;
alter table public.suscripciones enable row level security;

drop policy if exists "Los me gustas son públicos" on public.me_gustas;
create policy "Los me gustas son públicos"
  on public.me_gustas for select to anon, authenticated using (true);

drop policy if exists "Cada uno da su me gusta" on public.me_gustas;
create policy "Cada uno da su me gusta"
  on public.me_gustas for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.escritos e
      where e.id = obra_id and e.estado = 'publicado'
    )
  );

drop policy if exists "Cada uno quita su me gusta" on public.me_gustas;
create policy "Cada uno quita su me gusta"
  on public.me_gustas for delete to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Cada uno ve sus favoritos" on public.favoritos;
create policy "Cada uno ve sus favoritos"
  on public.favoritos for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Cada uno guarda sus favoritos" on public.favoritos;
create policy "Cada uno guarda sus favoritos"
  on public.favoritos for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.escritos e
      where e.id = obra_id and e.estado = 'publicado'
    )
  );

drop policy if exists "Cada uno quita sus favoritos" on public.favoritos;
create policy "Cada uno quita sus favoritos"
  on public.favoritos for delete to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Las suscripciones son públicas" on public.suscripciones;
create policy "Las suscripciones son públicas"
  on public.suscripciones for select to anon, authenticated using (true);

drop policy if exists "Cada uno sigue a quien quiere" on public.suscripciones;
create policy "Cada uno sigue a quien quiere"
  on public.suscripciones for insert to authenticated
  with check (auth.uid() = seguidor_id and seguidor_id <> autor_id);

drop policy if exists "Cada uno deja de seguir" on public.suscripciones;
create policy "Cada uno deja de seguir"
  on public.suscripciones for delete to authenticated
  using (auth.uid() = seguidor_id);

-- Recarga el esquema de PostgREST para que las tablas y vistas nuevas
-- aparezcan de inmediato en la API.
notify pgrst, 'reload schema';
