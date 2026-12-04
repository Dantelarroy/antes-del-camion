-- Semilla de la demo de Antes del camión (issue #33).
-- GENERADO por data/seed/build-seed.mjs: no editar a mano; cambiá el script y volvé a generarlo.
-- Cómo aplicarla en local y en el proyecto remoto: data/seed/README.md.
--
-- Idempotente y segura sobre una base con datos reales: solo borra y vuelve a crear filas con
-- los UUID fijos de abajo (prefijo 5eed0000-). Nunca trunca ni toca otras filas, salvo las
-- reservas hechas sobre los muebles de la semilla (si no, la reserva activa bloquearía el mueble).
-- Los deadlines se calculan con now() al aplicarla: el próximo día de recogida del portal a las
-- 20:00 de Barcelona. Re-aplicala justo antes de la demo para que las cuentas atrás estén frescas.
--
-- Todo va en un solo bloque DO: es atómico (si algo falla no queda nada a medias) y es una sola
-- sentencia, que es lo que acepta `supabase db query -f` (no admite varios comandos).

do $seed$
begin

-- 1. Borrar lo que dejó una ejecución anterior de la semilla --------------------------------

delete from public.reservations where item in ('5eed0000-0000-4000-8000-000200000001', '5eed0000-0000-4000-8000-000200000002', '5eed0000-0000-4000-8000-000200000003', '5eed0000-0000-4000-8000-000200000004', '5eed0000-0000-4000-8000-000200000005', '5eed0000-0000-4000-8000-000200000006', '5eed0000-0000-4000-8000-000200000007', '5eed0000-0000-4000-8000-000200000008', '5eed0000-0000-4000-8000-000200000009', '5eed0000-0000-4000-8000-000200000010');
delete from public.saved_searches where id in ('5eed0000-0000-4000-8000-000400000001');
delete from public.items where id in ('5eed0000-0000-4000-8000-000200000001', '5eed0000-0000-4000-8000-000200000002', '5eed0000-0000-4000-8000-000200000003', '5eed0000-0000-4000-8000-000200000004', '5eed0000-0000-4000-8000-000200000005', '5eed0000-0000-4000-8000-000200000006', '5eed0000-0000-4000-8000-000200000007', '5eed0000-0000-4000-8000-000200000008', '5eed0000-0000-4000-8000-000200000009', '5eed0000-0000-4000-8000-000200000010');
delete from public.rewards where id in ('5eed0000-0000-4000-8000-000300000001', '5eed0000-0000-4000-8000-000300000002', '5eed0000-0000-4000-8000-000300000003');
delete from public.profiles where id in ('5eed0000-0000-4000-8000-000100000001', '5eed0000-0000-4000-8000-000100000002', '5eed0000-0000-4000-8000-000100000003', '5eed0000-0000-4000-8000-000100000004');
delete from auth.users where id in ('5eed0000-0000-4000-8000-000100000001', '5eed0000-0000-4000-8000-000100000002', '5eed0000-0000-4000-8000-000100000003', '5eed0000-0000-4000-8000-000100000004');

-- 2. Vecinos de demo: usuarios anónimos, como los que crea signInAnonymously() ----------------
-- Los tokens van como '' (no null): GoTrue falla al leer null en esas columnas.

insert into auth.users (
  instance_id, id, aud, role, email, phone, encrypted_password,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token,
  raw_app_meta_data, raw_user_meta_data, is_anonymous, is_sso_user, created_at, updated_at
)
select
  '00000000-0000-0000-0000-000000000000', v.id::uuid, 'authenticated', 'authenticated', null, null, '',
  '', '', '', '',
  '', '', '', '',
  '{}'::jsonb, '{}'::jsonb, true, false, now() - interval '30 days', now()
from (values
    ('5eed0000-0000-4000-8000-000100000001'),
    ('5eed0000-0000-4000-8000-000100000002'),
    ('5eed0000-0000-4000-8000-000100000003'),
    ('5eed0000-0000-4000-8000-000100000004')
) as v(id);

-- Perfiles con puntos y muebles rescatados de partida (incentivos, paso 5).
insert into public.profiles (id, alias, portal_segment_id, points, items_rescued, pickups_ok, pickups_total)
values
    ('5eed0000-0000-4000-8000-000100000001', 'Marta de Sant Pere', '17710100030000300', 12, 5, 3, 3),
    ('5eed0000-0000-4000-8000-000100000002', 'Jordi del Raval', '16770900030000300', 7, 3, 2, 2),
    ('5eed0000-0000-4000-8000-000100000003', 'Aina de Sant Antoni', '08700900045000450', 4, 2, 1, 1),
    ('5eed0000-0000-4000-8000-000100000004', 'Pau, rescatador', '04340000021000210', 9, 4, 4, 5);

-- 3. Muebles: deadline = próximo día D del portal a las 20:00 de Barcelona --------------------
-- Si D es hoy y aún no son las 22:00, es hoy (como nextDeadline() en web/lib/deadline.ts).

insert into public.items (
  id, owner, photo_url, ficha, size, kg, segment_id, lat, lon, barrio, collection_day,
  deadline_at, status, created_at
)
select
  v.id::uuid, v.owner::uuid, v.photo_url, v.ficha, v.size::public.item_size, v.kg,
  v.segment_id, v.lat, v.lon, v.barrio, v.collection_day,
  d.deadline_at,
  case
    when v.status = 'anunciado' and d.deadline_at <= now() then 'en_la_acera'
    else v.status
  end::public.item_status,
  now() - make_interval(hours => v.hours_ago)
from (values
    -- sillas-madera: Via Laietana 30 (Via Laietana 22-30) · jueves · Santa Caterina i la Ribera
    ('5eed0000-0000-4000-8000-000200000001', '5eed0000-0000-4000-8000-000100000001', '/seed/sillas-madera.jpg', '{"que_es":"Cuatro sillas de madera","estado":"bueno","medidas":"45 × 90 × 50 cm","size":"pequeno","personas":1,"kg":16,"texto":{"es":"Cuatro sillas de madera maciza, firmes. Perfectas para estudiar o para la cocina.","ca":"Quatre cadires de fusta massissa, fermes. Perfectes per estudiar o per a la cuina.","en":"Four solid wood chairs, sturdy. Great for studying or for the kitchen."},"publicable":true}'::jsonb, 'pequeno', 16, '17710100030000300', 41.3849, 2.17773, 'Santa Caterina i la Ribera', 'jueves', 4, 'anunciado', 3),
    -- escritorio: Carrer de la Princesa 23 (Carrer de la Princesa 1-55) · jueves · Santa Caterina i la Ribera
    ('5eed0000-0000-4000-8000-000200000002', '5eed0000-0000-4000-8000-000100000001', '/seed/escritorio.jpg', '{"que_es":"Escritorio con cajonera","estado":"usable","medidas":"140 × 75 × 70 cm","size":"grande","personas":2,"kg":35,"texto":{"es":"Escritorio grande de madera oscura con cajonera. Tiene marcas de uso, pero es firme. Hacen falta dos personas.","ca":"Escriptori gran de fusta fosca amb calaixera. Té marques d''ús, però és ferm. Calen dues persones.","en":"Large dark wood desk with drawers. Some wear, but solid. Needs two people."},"publicable":true}'::jsonb, 'grande', 35, '26690400023000230', 41.38528, 2.18026, 'Santa Caterina i la Ribera', 'jueves', 4, 'anunciado', 6),
    -- estanteria-cubos: Via Laietana 18 (Via Laietana 1-18) · martes · Santa Caterina i la Ribera
    ('5eed0000-0000-4000-8000-000200000003', '5eed0000-0000-4000-8000-000100000001', '/seed/estanteria-cubos.jpg', '{"que_es":"Estantería de 16 cubos","estado":"bueno","medidas":"147 × 147 × 39 cm","size":"grande","personas":2,"kg":30,"texto":{"es":"Estantería blanca de 16 cubos. Se desmonta con un destornillador para bajarla.","ca":"Prestatgeria blanca de 16 cubs. Es desmunta amb un tornavís per baixar-la.","en":"White 16-cube shelving unit. Comes apart with a screwdriver to carry it down."},"publicable":true}'::jsonb, 'grande', 30, '17710100016000180', 41.38349, 2.17952, 'Santa Caterina i la Ribera', 'martes', 2, 'anunciado', 9),
    -- lampara-pie: Carrer de la Unió 1 (Carrer de la Unió 1-28) · martes · el Raval
    ('5eed0000-0000-4000-8000-000200000004', '5eed0000-0000-4000-8000-000100000002', '/seed/lampara-pie.jpg', '{"que_es":"Lámpara de pie","estado":"bueno","medidas":"30 × 180 × 30 cm","size":"pequeno","personas":1,"kg":4,"texto":{"es":"Lámpara de pie con brazo de lectura. Funciona y lleva la bombilla.","ca":"Làmpada de peu amb braç de lectura. Funciona i porta la bombeta.","en":"Floor lamp with a reading arm. Works, bulb included."},"publicable":true}'::jsonb, 'pequeno', 4, '34890700001000010', 41.38001, 2.17399, 'el Raval', 'martes', 2, 'anunciado', 12),
    -- mesita-noche: Carrer de Joaquín Costa 30 (Carrer de Joaquín Costa 1-70) · lunes · el Raval
    ('5eed0000-0000-4000-8000-000200000005', '5eed0000-0000-4000-8000-000100000002', '/seed/mesita-noche.jpg', '{"que_es":"Mesita de noche de madera","estado":"usable","medidas":"40 × 70 × 35 cm","size":"pequeno","personas":1,"kg":8,"texto":{"es":"Mesita de noche de madera con estante y puerta. La puerta cierra un poco floja.","ca":"Tauleta de nit de fusta amb prestatge i porta. La porta tanca una mica fluixa.","en":"Wooden bedside table with a shelf and a door. The door is a bit loose."},"publicable":true}'::jsonb, 'pequeno', 8, '16770900030000300', 41.38222, 2.16621, 'el Raval', 'lunes', 1, 'anunciado', 15),
    -- comoda: Carrer del Comte Borrell 45 (Carrer del Comte Borrell 1-185) · lunes · Sant Antoni
    ('5eed0000-0000-4000-8000-000200000006', '5eed0000-0000-4000-8000-000100000003', '/seed/comoda.jpg', '{"que_es":"Cómoda de tres cajones","estado":"bueno","medidas":"100 × 85 × 50 cm","size":"grande","personas":2,"kg":40,"texto":{"es":"Cómoda de madera de tres cajones; todos corren bien. Pesa: mejor entre dos.","ca":"Calaixera de fusta de tres calaixos; tots corren bé. Pesa: millor entre dos.","en":"Wooden chest of three drawers; all slide well. Heavy: better with two people."},"publicable":true}'::jsonb, 'grande', 40, '08700900045000450', 41.37607, 2.16435, 'Sant Antoni', 'lunes', 1, 'anunciado', 18),
    -- espejo: Carrer dels Boters 5 (Carrer dels Boters 1-17) · miercoles · el Gòtic
    ('5eed0000-0000-4000-8000-000200000007', '5eed0000-0000-4000-8000-000100000002', '/seed/espejo.jpg', '{"que_es":"Espejo con marco tallado","estado":"bueno","medidas":"50 × 75 × 4 cm","size":"pequeno","personas":1,"kg":6,"texto":{"es":"Espejo con marco de madera tallada. El cristal tiene alguna mancha antigua.","ca":"Mirall amb marc de fusta tallada. El vidre té alguna taca antiga.","en":"Mirror with a carved wooden frame. The glass has a few old spots."},"publicable":true}'::jsonb, 'pequeno', 6, '04780900005000050', 41.38407, 2.17435, 'el Gòtic', 'miercoles', 3, 'anunciado', 21),
    -- sofa: Carrer de Sant Miquel 1 (Carrer de Sant Miquel 1-135) · viernes · la Barceloneta
    ('5eed0000-0000-4000-8000-000200000008', '5eed0000-0000-4000-8000-000100000003', '/seed/sofa.jpg', '{"que_es":"Sofá de tres plazas","estado":"usable","medidas":"190 × 85 × 90 cm","size":"grande","personas":2,"kg":45,"texto":{"es":"Sofá de tres plazas con cojines. Tapizado gastado, estructura firme. Ya está en la acera.","ca":"Sofà de tres places amb coixins. Tapisseria gastada, estructura ferma. Ja és a la vorera.","en":"Three-seater sofa with cushions. Worn upholstery, solid frame. Already on the sidewalk."},"publicable":true}'::jsonb, 'grande', 45, '30780800001000010', 41.38135, 2.18774, 'la Barceloneta', 'viernes', 5, 'en_la_acera', 24),
    -- silla-oficina: Carrer de la Reina Cristina 5 (Carrer de la Reina Cristina 1-10) · viernes · Santa Caterina i la Ribera
    ('5eed0000-0000-4000-8000-000200000009', '5eed0000-0000-4000-8000-000100000001', '/seed/silla-oficina.jpg', '{"que_es":"Silla de oficina con ruedas","estado":"bueno","medidas":"65 × 120 × 65 cm","size":"pequeno","personas":1,"kg":12,"texto":{"es":"Silla de oficina con ruedas y respaldo de malla. Sube y baja. Ideal para estudiar.","ca":"Cadira d''oficina amb rodes i respatller de malla. Puja i baixa. Ideal per estudiar.","en":"Office chair with wheels and a mesh back. Height adjusts. Ideal for studying."},"publicable":true}'::jsonb, 'pequeno', 12, '27790000005000050', 41.38163, 2.1833, 'Santa Caterina i la Ribera', 'viernes', 5, 'en_la_acera', 27),
    -- mesa-comedor: Carrer de Blai 21 (Carrer de Blai 1-65) · viernes · el Poble-sec
    ('5eed0000-0000-4000-8000-000200000010', '5eed0000-0000-4000-8000-000100000003', '/seed/mesa-comedor.jpg', '{"que_es":"Mesa de comedor de madera","estado":"bueno","medidas":"180 × 76 × 90 cm","size":"grande","personas":2,"kg":35,"texto":{"es":"Mesa de comedor de madera maciza con patas de metal. Caben seis personas.","ca":"Taula de menjador de fusta massissa amb potes de metall. Hi caben sis persones.","en":"Solid wood dining table with metal legs. Seats six."},"publicable":true}'::jsonb, 'grande', 35, '04340000021000210', 41.37351, 2.16484, 'el Poble-sec', 'viernes', 5, 'anunciado', 30)
) as v(id, owner, photo_url, ficha, size, kg, segment_id, lat, lon, barrio, collection_day, dow, status, hours_ago)
cross join lateral (
  select now() at time zone 'Europe/Madrid' as local_now
) as m
cross join lateral (
  select case
    when (v.dow - extract(isodow from m.local_now)::int + 7) % 7 = 0 and extract(hour from m.local_now) >= 22 then 7
    else (v.dow - extract(isodow from m.local_now)::int + 7) % 7
  end as ahead
) as a
cross join lateral (
  select ((m.local_now::date + a.ahead) + time '20:00') at time zone 'Europe/Madrid' as deadline_at
) as d;

-- 4. Recompensas de comercios ficticios, rotuladas «ejemplo» ---------------------------------

insert into public.rewards (id, titulo, comercio, costo_puntos, ejemplo)
values
    ('5eed0000-0000-4000-8000-000300000001', '10 % en muebles de segunda mano', 'Rastre de la Ribera', 5, true),
    ('5eed0000-0000-4000-8000-000300000002', 'Retapizado de una silla a mitad de precio', 'Tapisseria Can Puntades', 10, true),
    ('5eed0000-0000-4000-8000-000300000003', 'Ajuste gratis de una mesa o silla coja', 'Taller Cola i Cargol', 15, true);

-- 5. Búsqueda guardada «silla para estudiar» (de Pau; el móvil real la guarda en la app) -----

insert into public.saved_searches (id, user_id, raw_text, filter)
values
    ('5eed0000-0000-4000-8000-000400000001', '5eed0000-0000-4000-8000-000100000004', 'silla para estudiar', '{"categoria":"silla","personas_max":1,"size":null,"barrio":null,"radio_km":null,"texto":"Silla para estudiar"}'::jsonb);

end
$seed$;
