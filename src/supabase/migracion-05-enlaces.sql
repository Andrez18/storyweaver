-- =====================================================
-- Escritos — migración 05: enlaces cortos para compartir obras
-- Pégalo en: Supabase > SQL Editor > New query > Run
-- Se puede ejecutar más de una vez: no duplica ni borra datos.
-- Requiere la tabla escritos.
-- =====================================================

create table if not exists public.enlaces_cortos (
  codigo   text primary key check (codigo ~ '^[a-z0-9]{4,16}$'),
  obra_id  uuid not null unique references public.escritos(id) on delete cascade,
  creado   timestamptz not null default now()
);

create index if not exists enlaces_cortos_obra_idx on public.enlaces_cortos (obra_id);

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

-- Se puede acortar una obra publicada o un borrador propio.
drop policy if exists "Se acortan obras visibles" on public.enlaces_cortos;
create policy "Se acortan obras visibles"
  on public.enlaces_cortos for insert
  to anon, authenticated
  with check (
    exists (
      select 1 from public.escritos e
      where e.id = obra_id
        and (e.estado = 'publicado' or e.user_id = auth.uid())
    )
  );

-- Recarga el esquema de PostgREST para que la tabla nueva aparezca de inmediato.
notify pgrst, 'reload schema';
