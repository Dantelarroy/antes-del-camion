// Genera supabase/seed.sql: 10 muebles de demo en portales reales, 4 vecinos, 3 recompensas
// «ejemplo» y una búsqueda guardada. Node 24, ESM y sin dependencias.
// Uso: node data/seed/build-seed.mjs   (ver data/seed/README.md)
//
// El día de recogida, las coordenadas, el barrio y el calcid salen de web/public/segments.json
// con findDay (data/lookup.mjs): el mismo cálculo que hace la app con el portal del usuario.
// Los deadlines NO se fijan aquí: el SQL los calcula con now() al aplicarse, así la semilla
// sirve el día que se cargue.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { findDay } from '../lookup.mjs';

const SEGMENTS = fileURLToPath(new URL('../../web/public/segments.json', import.meta.url));
const OUT = fileURLToPath(new URL('../../supabase/seed.sql', import.meta.url));
const segments = JSON.parse(readFileSync(SEGMENTS, 'utf8'));

// UUID fijos: la semilla solo borra y vuelve a crear estas filas.
const uuid = (group, n) => `5eed0000-0000-4000-8000-${String(group).padStart(4, '0')}${String(n).padStart(8, '0')}`;

// Vecinos de demo (usuarios anónimos). portal = dónde vive cada uno.
const USERS = [
  { key: 'marta', alias: 'Marta de Sant Pere', portal: ['Via Laietana', 30], points: 12, items_rescued: 5, pickups_ok: 3, pickups_total: 3 },
  { key: 'jordi', alias: 'Jordi del Raval', portal: ['Carrer de Joaquín Costa', 30], points: 7, items_rescued: 3, pickups_ok: 2, pickups_total: 2 },
  { key: 'aina', alias: 'Aina de Sant Antoni', portal: ['Carrer del Comte Borrell', 45], points: 4, items_rescued: 2, pickups_ok: 1, pickups_total: 1 },
  { key: 'pau', alias: 'Pau, rescatador', portal: ['Carrer de Blai', 21], points: 9, items_rescued: 4, pickups_ok: 4, pickups_total: 5 },
].map((u, i) => ({ ...u, id: uuid(1, i + 1) }));
const userId = Object.fromEntries(USERS.map((u) => [u.key, u.id]));

// estado: los mismos valores que escribe la app al publicar (lib/ficha.ts: bueno | usable | roto).
// status: 'anunciado' o 'en_la_acera'. Un 'anunciado' cuyo día D ya pasó las 20:00 entra
// «en la acera», igual que nextDeadline() en web/lib/deadline.ts.
const ITEMS = [
  {
    slug: 'sillas-madera', owner: 'marta', portal: ['Via Laietana', 30], status: 'anunciado', size: 'pequeno', kg: 16,
    que_es: 'Cuatro sillas de madera', estado: 'bueno', medidas: '45 × 90 × 50 cm',
    texto: {
      es: 'Cuatro sillas de madera maciza, firmes. Perfectas para estudiar o para la cocina.',
      ca: 'Quatre cadires de fusta massissa, fermes. Perfectes per estudiar o per a la cuina.',
      en: 'Four solid wood chairs, sturdy. Great for studying or for the kitchen.',
    },
  },
  {
    slug: 'escritorio', owner: 'marta', portal: ['Carrer de la Princesa', 23], status: 'anunciado', size: 'grande', kg: 35,
    que_es: 'Escritorio con cajonera', estado: 'usable', medidas: '140 × 75 × 70 cm',
    texto: {
      es: 'Escritorio grande de madera oscura con cajonera. Tiene marcas de uso, pero es firme. Hacen falta dos personas.',
      ca: "Escriptori gran de fusta fosca amb calaixera. Té marques d'ús, però és ferm. Calen dues persones.",
      en: 'Large dark wood desk with drawers. Some wear, but solid. Needs two people.',
    },
  },
  {
    slug: 'estanteria-cubos', owner: 'marta', portal: ['Via Laietana', 18], status: 'anunciado', size: 'grande', kg: 30,
    que_es: 'Estantería de 16 cubos', estado: 'bueno', medidas: '147 × 147 × 39 cm',
    texto: {
      es: 'Estantería blanca de 16 cubos. Se desmonta con un destornillador para bajarla.',
      ca: 'Prestatgeria blanca de 16 cubs. Es desmunta amb un tornavís per baixar-la.',
      en: 'White 16-cube shelving unit. Comes apart with a screwdriver to carry it down.',
    },
  },
  {
    slug: 'lampara-pie', owner: 'jordi', portal: ['Carrer de la Unió', 1], status: 'anunciado', size: 'pequeno', kg: 4,
    que_es: 'Lámpara de pie', estado: 'bueno', medidas: '30 × 180 × 30 cm',
    texto: {
      es: 'Lámpara de pie con brazo de lectura. Funciona y lleva la bombilla.',
      ca: 'Làmpada de peu amb braç de lectura. Funciona i porta la bombeta.',
      en: 'Floor lamp with a reading arm. Works, bulb included.',
    },
  },
  {
    slug: 'mesita-noche', owner: 'jordi', portal: ['Carrer de Joaquín Costa', 30], status: 'anunciado', size: 'pequeno', kg: 8,
    que_es: 'Mesita de noche de madera', estado: 'usable', medidas: '40 × 70 × 35 cm',
    texto: {
      es: 'Mesita de noche de madera con estante y puerta. La puerta cierra un poco floja.',
      ca: 'Tauleta de nit de fusta amb prestatge i porta. La porta tanca una mica fluixa.',
      en: 'Wooden bedside table with a shelf and a door. The door is a bit loose.',
    },
  },
  {
    slug: 'comoda', owner: 'aina', portal: ['Carrer del Comte Borrell', 45], status: 'anunciado', size: 'grande', kg: 40,
    que_es: 'Cómoda de tres cajones', estado: 'bueno', medidas: '100 × 85 × 50 cm',
    texto: {
      es: 'Cómoda de madera de tres cajones; todos corren bien. Pesa: mejor entre dos.',
      ca: 'Calaixera de fusta de tres calaixos; tots corren bé. Pesa: millor entre dos.',
      en: 'Wooden chest of three drawers; all slide well. Heavy: better with two people.',
    },
  },
  {
    slug: 'espejo', owner: 'jordi', portal: ['Carrer dels Boters', 5], status: 'anunciado', size: 'pequeno', kg: 6,
    que_es: 'Espejo con marco tallado', estado: 'bueno', medidas: '50 × 75 × 4 cm',
    texto: {
      es: 'Espejo con marco de madera tallada. El cristal tiene alguna mancha antigua.',
      ca: 'Mirall amb marc de fusta tallada. El vidre té alguna taca antiga.',
      en: 'Mirror with a carved wooden frame. The glass has a few old spots.',
    },
  },
  {
    slug: 'sofa', owner: 'aina', portal: ['Carrer de Sant Miquel', 1], status: 'en_la_acera', size: 'grande', kg: 45,
    que_es: 'Sofá de tres plazas', estado: 'usable', medidas: '190 × 85 × 90 cm',
    texto: {
      es: 'Sofá de tres plazas con cojines. Tapizado gastado, estructura firme. Ya está en la acera.',
      ca: 'Sofà de tres places amb coixins. Tapisseria gastada, estructura ferma. Ja és a la vorera.',
      en: 'Three-seater sofa with cushions. Worn upholstery, solid frame. Already on the sidewalk.',
    },
  },
  {
    slug: 'silla-oficina', owner: 'marta', portal: ['Carrer de la Reina Cristina', 5], status: 'en_la_acera', size: 'pequeno', kg: 12,
    que_es: 'Silla de oficina con ruedas', estado: 'bueno', medidas: '65 × 120 × 65 cm',
    texto: {
      es: 'Silla de oficina con ruedas y respaldo de malla. Sube y baja. Ideal para estudiar.',
      ca: "Cadira d'oficina amb rodes i respatller de malla. Puja i baixa. Ideal per estudiar.",
      en: 'Office chair with wheels and a mesh back. Height adjusts. Ideal for studying.',
    },
  },
  {
    slug: 'mesa-comedor', owner: 'aina', portal: ['Carrer de Blai', 21], status: 'anunciado', size: 'grande', kg: 35,
    que_es: 'Mesa de comedor de madera', estado: 'bueno', medidas: '180 × 76 × 90 cm',
    texto: {
      es: 'Mesa de comedor de madera maciza con patas de metal. Caben seis personas.',
      ca: 'Taula de menjador de fusta massissa amb potes de metall. Hi caben sis persones.',
      en: 'Solid wood dining table with metal legs. Seats six.',
    },
  },
].map((it, i) => ({ ...it, id: uuid(2, i + 1) }));

// Comercios ficticios de barrio (spec, «Incentivos»): la UI les añade la etiqueta «ejemplo».
const REWARDS = [
  { titulo: '10 % en muebles de segunda mano', comercio: 'Rastre de la Ribera', costo_puntos: 5 },
  { titulo: 'Retapizado de una silla a mitad de precio', comercio: 'Tapisseria Can Puntades', costo_puntos: 10 },
  { titulo: 'Ajuste gratis de una mesa o silla coja', comercio: 'Taller Cola i Cargol', costo_puntos: 15 },
].map((r, i) => ({ ...r, id: uuid(3, i + 1) }));

// Búsqueda guardada de Pau. El móvil real del compañero es otro usuario anónimo:
// esa búsqueda se guarda en la app (feature #43), no aquí. El formato de `filter` lo define #43.
const SAVED_SEARCHES = [
  {
    id: uuid(4, 1),
    user: 'pau',
    raw_text: 'silla para estudiar',
    filter: { categoria: 'silla', personas_max: 1, size: null, barrio: null, radio_km: null, texto: 'Silla para estudiar' },
  },
];

const DOW = { lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5 };
const q = (s) => (s === null || s === undefined ? 'null' : `'${String(s).replaceAll("'", "''")}'`);
const json = (o) => `${q(JSON.stringify(o))}::jsonb`;

function portalOf([street, number]) {
  const p = findDay(segments, street, number);
  if (!p) throw new Error(`Portal no encontrado: ${street} ${number}`);
  if (!(p.day in DOW)) throw new Error(`${street} ${number} es «${p.day}»: la semilla solo usa lunes-viernes`);
  if (p.lat === null || p.lon === null || !p.calcid) throw new Error(`${street} ${number} sin coordenadas o calcid`);
  return p;
}

const itemRows = ITEMS.map((it, i) => {
  const p = portalOf(it.portal);
  const ficha = {
    que_es: it.que_es,
    estado: it.estado,
    medidas: it.medidas,
    size: it.size,
    personas: it.size === 'grande' ? 2 : 1,
    kg: it.kg,
    texto: it.texto,
    publicable: true,
  };
  const comment = `-- ${it.slug}: ${it.portal[0]} ${it.portal[1]} (${p.matched}) · ${p.day} · ${p.barrio}`;
  const values = [
    q(it.id), q(userId[it.owner]), q(`/seed/${it.slug}.jpg`), json(ficha), q(it.size), it.kg,
    q(p.calcid), p.lat, p.lon, q(p.barrio), q(p.day), DOW[p.day], q(it.status), `${(i + 1) * 3}`,
  ];
  return `    ${comment}\n    (${values.join(', ')})`;
});

const userRows = USERS.map((u) => `    (${q(u.id)})`);
const profileRows = USERS.map((u) => {
  const p = portalOf(u.portal);
  return `    (${[q(u.id), q(u.alias), q(p.calcid), u.points, u.items_rescued, u.pickups_ok, u.pickups_total].join(', ')})`;
});
const rewardRows = REWARDS.map((r) => `    (${[q(r.id), q(r.titulo), q(r.comercio), r.costo_puntos, 'true'].join(', ')})`);
const searchRows = SAVED_SEARCHES.map((s) => `    (${[q(s.id), q(userId[s.user]), q(s.raw_text), json(s.filter)].join(', ')})`);
const ids = (rows) => rows.map((r) => q(r.id)).join(', ');

const sql = `-- Semilla de la demo de Antes del camión (issue #33).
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
-- sentencia, que es lo que acepta \`supabase db query -f\` (no admite varios comandos).

do $seed$
begin

-- 1. Borrar lo que dejó una ejecución anterior de la semilla --------------------------------

delete from public.reservations where item in (${ids(ITEMS)});
delete from public.saved_searches where id in (${ids(SAVED_SEARCHES)});
delete from public.items where id in (${ids(ITEMS)});
delete from public.rewards where id in (${ids(REWARDS)});
delete from public.profiles where id in (${ids(USERS)});
delete from auth.users where id in (${ids(USERS)});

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
${userRows.join(',\n')}
) as v(id);

-- Perfiles con puntos y muebles rescatados de partida (incentivos, paso 5).
insert into public.profiles (id, alias, portal_segment_id, points, items_rescued, pickups_ok, pickups_total)
values
${profileRows.join(',\n')};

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
${itemRows.join(',\n')}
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
${rewardRows.join(',\n')};

-- 5. Búsqueda guardada «silla para estudiar» (de Pau; el móvil real la guarda en la app) -----

insert into public.saved_searches (id, user_id, raw_text, filter)
values
${searchRows.join(',\n')};

end
$seed$;
`;

writeFileSync(OUT, sql);
console.log(`supabase/seed.sql: ${ITEMS.length} muebles, ${USERS.length} vecinos, ${REWARDS.length} recompensas`);
for (const it of ITEMS) {
  const p = portalOf(it.portal);
  console.log(`  ${it.slug.padEnd(16)} ${`${it.portal[0]} ${it.portal[1]}`.padEnd(30)} ${p.day.padEnd(9)} ${it.status.padEnd(11)} ${p.barrio}`);
}
