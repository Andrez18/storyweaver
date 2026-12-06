-- =====================================================
-- Escritos — esquema para Supabase
-- Copia todo este archivo y pégalo en: Supabase > SQL Editor > New query > Run
-- =====================================================

-- =====================================================
-- Tipos de obra: cómo se escribe y se presenta cada obra.
-- Los del sistema llevan `codigo` y no se editan; los de cada
-- persona lo dejan en null y pueden archivarse.
-- =====================================================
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

-- Tipos del sistema con id fijo: la app los usa como respaldo y para migrar
-- las obras que existían antes de los tipos.
insert into public.tipos_obra
  (id, user_id, codigo, nombre, estructura, modo, unidad, icono, fuente, meta_palabras, orden)
values
  ('00000000-0000-0000-0000-000000000001', null, 'escrito', 'Escrito',
   'unico', 'prosa', 'Sección', 'FileText', 'newsreader', 1500, 0),
  ('00000000-0000-0000-0000-000000000002', null, 'novela', 'Novela',
   'capitulos', 'prosa', 'Capítulo', 'BookOpen', 'literata', 40000, 1),
  ('00000000-0000-0000-0000-000000000003', null, 'poema', 'Poema',
   'unico', 'verso', 'Sección', 'Feather', 'lora', 0, 2)
on conflict (id) do nothing;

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

create table if not exists public.escritos (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade default auth.uid(),
  tipo_id       uuid references public.tipos_obra(id)
                default '00000000-0000-0000-0000-000000000001',
  titulo        text not null default '',
  subtitulo     text not null default '',
  contenido     text not null default '',          -- HTML con formato (títulos, citas, resaltado…)
  sinopsis      text not null default '',
  fuente        text not null default 'newsreader',
  etiquetas     text[] not null default '{}',
  estado        text not null default 'borrador' check (estado in ('borrador','publicado')),
  autor         text not null default '',
  creado        timestamptz not null default now(),
  actualizado   timestamptz not null default now(),
  publicado_en  timestamptz,
  meta_palabras integer not null default 0 check (meta_palabras >= 0),
  palabras      integer not null default 0 check (palabras >= 0)
);

create index if not exists escritos_estado_idx on public.escritos (estado, actualizado desc);
create index if not exists escritos_user_idx on public.escritos (user_id);
create index if not exists escritos_tipo_idx on public.escritos (tipo_id);

-- =====================================================
-- OPCIONAL — reglas de servidor
-- La app ya envía estos campos, pero el trigger los garantiza aunque
-- se escriba a mano desde el SQL Editor u otra sesión:
--   · actualizado  = reloj de la base (no del navegador)
--   · publicado_en = se rellena al publicar y se limpia al despublicar
-- =====================================================
create or replace function public.escritos_antes_de_cambiar()
returns trigger language plpgsql as $$
begin
  new.actualizado := now();
  if new.estado = 'publicado' then
    new.publicado_en := coalesce(new.publicado_en, now());
  else
    new.publicado_en := null;
  end if;
  return new;
end $$;

drop trigger if exists escritos_antes_de_cambiar on public.escritos;
create trigger escritos_antes_de_cambiar
  before insert or update on public.escritos
  for each row execute function public.escritos_antes_de_cambiar();

-- Permisos de acceso a la API
grant select on public.escritos to anon;
grant select, insert, update, delete on public.escritos to authenticated;
grant all on public.escritos to service_role;

-- Seguridad por filas
alter table public.escritos enable row level security;

drop policy if exists "Cualquiera lee obras publicadas" on public.escritos;
create policy "Cualquiera lee obras publicadas"
  on public.escritos for select
  to anon, authenticated
  using (estado = 'publicado');

drop policy if exists "El autor lee sus escritos" on public.escritos;
create policy "El autor lee sus escritos"
  on public.escritos for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "El autor crea" on public.escritos;
create policy "El autor crea"
  on public.escritos for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "El autor edita" on public.escritos;
create policy "El autor edita"
  on public.escritos for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "El autor borra" on public.escritos;
create policy "El autor borra"
  on public.escritos for delete
  to authenticated
  using (auth.uid() = user_id);

-- =====================================================
-- Perfiles de escritores: lo público del autor.
-- OJO: el correo vive solo en auth.users y NUNCA se guarda aquí.
-- =====================================================
create table if not exists public.perfiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  nombre      text not null default '',          -- nombre público elegido por la persona
  biografia   text not null default '',
  ubicacion   text not null default '',
  enlace      text not null default '',          -- web / red social
  avatar_url  text not null default '',          -- URL de la foto
  creado      timestamptz not null default now(),
  actualizado timestamptz not null default now()
);

grant select on public.perfiles to anon, authenticated;
grant insert, update on public.perfiles to authenticated;
grant all on public.perfiles to service_role;

alter table public.perfiles enable row level security;

drop policy if exists "Perfiles visibles para todos" on public.perfiles;
create policy "Perfiles visibles para todos"
  on public.perfiles for select to anon, authenticated using (true);

drop policy if exists "Cada uno crea su perfil" on public.perfiles;
create policy "Cada uno crea su perfil"
  on public.perfiles for insert to authenticated
  with check (auth.uid() = id);

drop policy if exists "Cada uno edita su perfil" on public.perfiles;
create policy "Cada uno edita su perfil"
  on public.perfiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

-- Crea el perfil automáticamente al registrarse (nombre = nombre público
-- elegido en el formulario; si no, queda vacío: nunca el correo).
create or replace function public.crear_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfiles (id, nombre)
  values (new.id, coalesce(new.raw_user_meta_data->>'nombre', ''));
  return new;
end $$;

drop trigger if exists al_registrarse on auth.users;
create trigger al_registrarse after insert on auth.users
  for each row execute function public.crear_perfil();

-- =====================================================
-- Fase 4 — me gustas, favoritos y escritores seguidos
-- =====================================================
create table if not exists public.me_gustas (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null references auth.users(id) on delete cascade default auth.uid(),
  obra_id  uuid not null references public.escritos(id) on delete cascade,
  creado   timestamptz not null default now(),
  unique (user_id, obra_id)
);
create index if not exists me_gustas_obra_idx on public.me_gustas (obra_id);
create index if not exists me_gustas_user_idx on public.me_gustas (user_id);

create table if not exists public.favoritos (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null references auth.users(id) on delete cascade default auth.uid(),
  obra_id  uuid not null references public.escritos(id) on delete cascade,
  creado   timestamptz not null default now(),
  unique (user_id, obra_id)
);
create index if not exists favoritos_user_idx on public.favoritos (user_id, creado desc);
create index if not exists favoritos_obra_idx on public.favoritos (obra_id);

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

grant select on public.me_gustas to anon, authenticated;
grant insert, delete on public.me_gustas to authenticated;
grant all on public.me_gustas to service_role;

grant select, insert, delete on public.favoritos to authenticated;
grant all on public.favoritos to service_role;

grant select on public.suscripciones to anon, authenticated;
grant insert, delete on public.suscripciones to authenticated;
grant all on public.suscripciones to service_role;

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

-- =====================================================
-- Enlaces cortos para compartir obras y perfiles de autor
-- =====================================================
create table if not exists public.enlaces_cortos (
  codigo   text primary key check (codigo ~ '^[a-z0-9]{4,16}$'),
  obra_id  uuid references public.escritos(id) on delete cascade,
  autor_id uuid references public.perfiles(id) on delete cascade,
  creado   timestamptz not null default now(),
  check ((obra_id is not null) <> (autor_id is not null))
);

create index if not exists enlaces_cortos_obra_idx on public.enlaces_cortos (obra_id);
create index if not exists enlaces_cortos_autor_idx on public.enlaces_cortos (autor_id);

create unique index if not exists enlaces_cortos_obra_unico
  on public.enlaces_cortos (obra_id)
  where obra_id is not null;

create unique index if not exists enlaces_cortos_autor_unico
  on public.enlaces_cortos (autor_id)
  where autor_id is not null;

grant select, insert on public.enlaces_cortos to anon, authenticated;
grant all on public.enlaces_cortos to service_role;

alter table public.enlaces_cortos enable row level security;

drop policy if exists "Cualquiera lee enlaces cortos" on public.enlaces_cortos;
create policy "Cualquiera lee enlaces cortos"
  on public.enlaces_cortos for select
  to anon, authenticated
  using (true);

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

-- Recarga el esquema de PostgREST para que las tablas y vistas nuevas
-- aparezcan de inmediato en la API.
notify pgrst, 'reload schema';
