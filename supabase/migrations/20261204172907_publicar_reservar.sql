-- Antes del camión: reservar, validar el rescate y «Ya lo bajé» (feat/a-publicar-reservar).
-- Ver docs/spec.md («Ciclo de vida del mueble», «Incentivos», «Confianza»).
-- Todo cambio de estado sensible pasa por funciones `security definer`:
-- el dueño nunca ve el código de la reserva y nadie se suma puntos a mano.

-- Reservas: datos para puntos y antifraude ------------------------------------

-- true si el mueble ya estaba en la acera al reservarlo: suma +1 punto.
alter table public.reservations add column from_acera boolean not null default false;
-- Momento en que el dueño validó el código (tope de rescates por día).
alter table public.reservations add column completed_at timestamptz;

-- Una sola reserva activa por mueble, aunque dos personas toquen «Lo quiero» a la vez.
create unique index reservations_one_active_per_item on public.reservations (item) where status = 'activa';
create index reservations_collector_status_idx on public.reservations (collector, status);

-- Perfiles: los contadores solo los cambian las funciones -----------------------

revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, alias, portal_segment_id) on public.profiles to authenticated;
grant update (alias, portal_segment_id) on public.profiles to authenticated;

-- liberar_vencidas: reservas pasadas de las 2 h vuelven a estar disponibles -----

create or replace function public.liberar_vencidas()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  with vencidas as (
    update public.reservations r
    set status = 'vencida'
    where r.status = 'activa' and r.expires_at <= now()
    returning r.item, r.from_acera
  )
  update public.items i
  set status = case when v.from_acera then 'en_la_acera'::public.item_status else 'anunciado'::public.item_status end
  from vencidas v
  where i.id = v.item and i.status = 'reservado';
  get diagnostics n = row_count;
  return n;
end;
$$;

-- reservar: «Lo quiero» → código de 4 dígitos, retención de 2 h ---------------

create or replace function public.reservar(p_item uuid)
returns table (code text, expires_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_item public.items%rowtype;
  v_prof public.profiles%rowtype;
  v_activas integer;
  v_limite integer;
  v_acera boolean;
  v_code text;
  v_exp timestamptz;
begin
  if v_uid is null then
    raise exception 'Necesitás iniciar sesión para reservar.';
  end if;

  perform public.liberar_vencidas();

  select * into v_item from public.items where id = p_item for update;
  if not found then
    raise exception 'Ese mueble no existe.';
  end if;
  if v_item.owner = v_uid then
    raise exception 'No podés reservar tu propio mueble.';
  end if;
  if v_item.status not in ('anunciado', 'en_la_acera') then
    raise exception 'Este mueble ya no está disponible.';
  end if;

  -- Fiabilidad (spec): cuenta nueva, 1 reserva activa; ≥80 % de retiros, hasta 3.
  insert into public.profiles (id) values (v_uid) on conflict (id) do nothing;
  select * into v_prof from public.profiles where id = v_uid for update;
  v_limite := case
    when v_prof.pickups_total >= 3 and v_prof.pickups_ok * 5 >= v_prof.pickups_total * 4 then 3
    else 1
  end;
  select count(*) into v_activas
  from public.reservations r
  where r.collector = v_uid and r.status = 'activa';
  if v_activas >= v_limite then
    raise exception 'Ya tenés una reserva activa. Retirala o esperá a que venza.';
  end if;

  -- Pasado el día D a las 20:00 el mueble está en la acera aunque nadie tocara «Ya lo bajé».
  v_acera := v_item.status = 'en_la_acera'
    or (v_item.deadline_at is not null and v_item.deadline_at <= now());
  v_code := lpad(floor(random() * 10000)::integer::text, 4, '0');
  v_exp := now() + interval '2 hours';

  insert into public.reservations (item, collector, code, expires_at, from_acera)
  values (p_item, v_uid, v_code, v_exp, v_acera);
  update public.items set status = 'reservado' where id = p_item;
  update public.profiles set pickups_total = pickups_total + 1 where id = v_uid;

  return query select v_code, v_exp;
end;
$$;

-- validar_rescate: el dueño escribe el código y ambos suman puntos -------------

create or replace function public.validar_rescate(p_item uuid, p_code text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_item public.items%rowtype;
  v_res public.reservations%rowtype;
  v_hoy integer;
  v_puntos integer;
begin
  if v_uid is null then
    raise exception 'Necesitás iniciar sesión para validar el rescate.';
  end if;

  perform public.liberar_vencidas();

  select * into v_item from public.items where id = p_item for update;
  if not found then
    raise exception 'Ese mueble no existe.';
  end if;
  if v_item.owner <> v_uid then
    raise exception 'Solo quien publicó el mueble puede validar el código.';
  end if;

  select * into v_res
  from public.reservations r
  where r.item = p_item and r.status = 'activa' and r.expires_at > now()
  for update;
  if not found then
    raise exception 'Este mueble no tiene una reserva activa (puede haber vencido).';
  end if;
  if coalesce(trim(p_code), '') <> v_res.code::text then
    raise exception 'Código incorrecto. Pedile al rescatador que te lo repita.';
  end if;

  -- Antifraude: máximo 10 rescates validados por rescatador y día (hora de Barcelona).
  select count(*) into v_hoy
  from public.reservations r
  where r.collector = v_res.collector
    and r.status = 'completada'
    and r.completed_at >= (date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid');
  if v_hoy >= 10 then
    raise exception 'Este rescatador ya llegó al máximo de 10 rescates por hoy.';
  end if;

  -- Puntos por tamaño: pequeño 1, grande 3; +1 si se rescató en la acera.
  v_puntos := (case when v_item.size = 'grande' then 3 else 1 end)
    + (case when v_res.from_acera then 1 else 0 end);

  update public.reservations set status = 'completada', completed_at = now() where id = v_res.id;
  update public.items set status = 'rescatado' where id = p_item;

  insert into public.profiles (id) values (v_uid), (v_res.collector) on conflict (id) do nothing;
  update public.profiles
  set points = points + v_puntos, items_rescued = items_rescued + 1
  where id = v_uid;
  update public.profiles
  set points = points + v_puntos, items_rescued = items_rescued + 1, pickups_ok = pickups_ok + 1
  where id = v_res.collector;

  return v_puntos;
end;
$$;

-- ya_lo_baje: el día D desde las 20:00 (o en tramos a demanda) ------------------

create or replace function public.ya_lo_baje(p_item uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_item public.items%rowtype;
begin
  if v_uid is null then
    raise exception 'Necesitás iniciar sesión.';
  end if;

  select * into v_item from public.items where id = p_item for update;
  if not found then
    raise exception 'Ese mueble no existe.';
  end if;
  if v_item.owner <> v_uid then
    raise exception 'Solo quien publicó el mueble puede bajarlo a la acera.';
  end if;
  if v_item.status <> 'anunciado' then
    raise exception 'Solo se puede bajar un mueble anunciado y sin reserva.';
  end if;
  if v_item.deadline_at is not null and v_item.deadline_at > now() then
    raise exception 'Todavía no: bajalo el % a partir de las 20:00.',
      to_char(v_item.deadline_at at time zone 'Europe/Madrid', 'DD/MM');
  end if;

  update public.items set status = 'en_la_acera' where id = p_item;
end;
$$;

-- Permisos -----------------------------------------------------------------------
-- Los usuarios anónimos de Supabase tienen el rol "authenticated".

revoke execute on function public.liberar_vencidas() from public;
revoke execute on function public.reservar(uuid) from public, anon;
revoke execute on function public.validar_rescate(uuid, text) from public, anon;
revoke execute on function public.ya_lo_baje(uuid) from public, anon;

-- liberar_vencidas no expone datos: también la llama el mapa antes de iniciar sesión.
grant execute on function public.liberar_vencidas() to anon, authenticated;
grant execute on function public.reservar(uuid) to authenticated;
grant execute on function public.validar_rescate(uuid, text) to authenticated;
grant execute on function public.ya_lo_baje(uuid) to authenticated;

-- El dueño solo puede editar la ficha, la foto y los kg. Estado y tamaño cambian
-- solo por las funciones de arriba: así nadie se suma puntos subiendo el tamaño
-- ni saltea una reserva tocando el estado.
revoke update on public.items from anon, authenticated;
grant update (ficha, photo_url, kg) on public.items to authenticated;
