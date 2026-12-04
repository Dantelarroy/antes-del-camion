-- Canje de puntos por recompensas (issue #13).
-- Igual que reservar/validar: el saldo solo cambia dentro de una función
-- `security definer`; los clientes no pueden escribir `profiles.points`.

create table if not exists public.redemptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reward uuid not null references public.rewards (id) on delete cascade,
  code text not null unique,
  costo_puntos integer not null,
  created_at timestamptz not null default now()
);

create index if not exists redemptions_user_idx on public.redemptions (user_id);

alter table public.redemptions enable row level security;

-- Cada uno ve solo sus canjes; se crean únicamente con canjear().
drop policy if exists "redemptions_select_own" on public.redemptions;
create policy "redemptions_select_own" on public.redemptions
  for select to authenticated using (user_id = (select auth.uid()));

-- canjear: descuenta los puntos y devuelve un código para mostrar en el comercio.
create or replace function public.canjear(p_reward uuid)
returns table (code text, puntos_restantes integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_reward public.rewards%rowtype;
  v_points integer;
  v_code text;
begin
  if v_uid is null then
    raise exception 'Tienes que iniciar sesión para canjear.';
  end if;

  select * into v_reward from public.rewards where id = p_reward;
  if not found then
    raise exception 'Esa recompensa no existe.';
  end if;

  insert into public.profiles (id) values (v_uid) on conflict (id) do nothing;
  select points into v_points from public.profiles where id = v_uid for update;
  if v_points < v_reward.costo_puntos then
    raise exception 'Te faltan % puntos para este canje.', v_reward.costo_puntos - v_points;
  end if;

  -- Código corto y único: ADC-1234.
  loop
    v_code := 'ADC-' || lpad((floor(random() * 10000))::int::text, 4, '0');
    exit when not exists (select 1 from public.redemptions r where r.code = v_code);
  end loop;

  update public.profiles set points = points - v_reward.costo_puntos where id = v_uid;
  insert into public.redemptions (user_id, reward, code, costo_puntos)
  values (v_uid, p_reward, v_code, v_reward.costo_puntos);

  return query select v_code, v_points - v_reward.costo_puntos;
end;
$$;

revoke all on function public.canjear(uuid) from public;
grant execute on function public.canjear(uuid) to authenticated;
