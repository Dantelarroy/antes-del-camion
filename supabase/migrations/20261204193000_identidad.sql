-- Identidad con nombre: cada vecino tiene un alias visible (profiles.alias, lectura pública)
-- y el detalle de un mueble dice quién lo publicó y quién lo reservó.
--
-- `reservations` es privada por RLS (solo la ve quien reservó, con su código). Para mostrar
-- «Reservado por X» a todos, esta función devuelve SOLO el mueble y el alias de quien lo
-- reservó: nunca el código ni ningún uid.

alter table public.profiles
  add constraint profiles_alias_len check (alias is null or char_length(alias) between 1 and 20);

create or replace function public.reservas_activas()
returns table (item uuid, alias text)
language sql
stable
security definer
set search_path = ''
as $$
  select r.item, p.alias
  from public.reservations r
  left join public.profiles p on p.id = r.collector
  where r.status = 'activa';
$$;

revoke execute on function public.reservas_activas() from public;
grant execute on function public.reservas_activas() to anon, authenticated;
