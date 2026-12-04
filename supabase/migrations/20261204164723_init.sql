-- Antes del camión: esquema inicial.
-- Ver docs/spec.md (ciclo de vida del mueble, tablas mínimas e incentivos).

-- Tipos -----------------------------------------------------------------------

create type public.item_status as enum ('anunciado', 'reservado', 'rescatado', 'en_la_acera', 'camion');
create type public.item_size as enum ('pequeno', 'grande');
create type public.reservation_status as enum ('activa', 'completada', 'vencida');

-- Tablas ----------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  alias text,
  portal_segment_id text,
  points integer not null default 0,
  items_rescued integer not null default 0,
  pickups_ok integer not null default 0,
  pickups_total integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  photo_url text,
  ficha jsonb not null default '{}'::jsonb,
  -- El tamaño define los puntos: pequeño (1 persona) = 1, grande (2 personas) = 3.
  size public.item_size not null,
  -- Solo informativo: no cuenta para puntos ni métricas.
  kg numeric,
  -- calcid del Ajuntament (data/out/segments.json), único por tramo.
  segment_id text not null,
  lat double precision not null,
  lon double precision not null,
  barrio text,
  -- 'lunes'..'viernes' o 'a_demanda'.
  collection_day text not null,
  -- Día D a las 20:00; null en tramos «a demanda».
  deadline_at timestamptz,
  status public.item_status not null default 'anunciado',
  created_at timestamptz not null default now()
);

create index items_status_deadline_idx on public.items (status, deadline_at);
create index items_owner_idx on public.items (owner);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  item uuid not null references public.items (id) on delete cascade,
  collector uuid not null default auth.uid() references auth.users (id) on delete cascade,
  code char(4) not null,
  expires_at timestamptz not null default now() + interval '2 hours',
  status public.reservation_status not null default 'activa',
  created_at timestamptz not null default now()
);

create index reservations_item_idx on public.reservations (item);
create index reservations_collector_idx on public.reservations (collector);

create table public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  raw_text text not null,
  filter jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index saved_searches_user_idx on public.saved_searches (user_id);

create table public.rewards (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  comercio text not null,
  costo_puntos integer not null check (costo_puntos > 0),
  -- Las recompensas de la demo son de comercios ficticios y se rotulan «ejemplo».
  ejemplo boolean not null default true,
  created_at timestamptz not null default now()
);

-- Seguridad (RLS) -------------------------------------------------------------
-- Los usuarios anónimos de Supabase tienen el rol "authenticated".

alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.reservations enable row level security;
alter table public.saved_searches enable row level security;
alter table public.rewards enable row level security;

-- Perfiles: lectura pública (ranking); cada uno crea y edita el suyo.
create policy "profiles_select_all" on public.profiles
  for select using (true);
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Muebles: todos los ven; solo el dueño publica, edita o borra.
create policy "items_select_all" on public.items
  for select using (true);
create policy "items_insert_own" on public.items
  for insert to authenticated with check (owner = (select auth.uid()));
create policy "items_update_own" on public.items
  for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "items_delete_own" on public.items
  for delete to authenticated using (owner = (select auth.uid()));

-- Reservas: solo las ve quien reserva, así el dueño no conoce el código.
-- Reservar y validar el rescate se hace con funciones (RPC) en feat/a-publicar-reservar.
create policy "reservations_select_own" on public.reservations
  for select to authenticated using (collector = (select auth.uid()));

-- Búsquedas guardadas: privadas de cada usuario.
create policy "saved_searches_all_own" on public.saved_searches
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Recompensas: lectura pública; se cargan con la semilla.
create policy "rewards_select_all" on public.rewards
  for select using (true);

-- Storage: fotos de muebles -----------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

-- Cada usuario sube solo dentro de su carpeta: fotos/<user_id>/<archivo>.
create policy "fotos_insert_own_folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Realtime -----------------------------------------------------------------------

alter publication supabase_realtime add table public.items, public.reservations;
