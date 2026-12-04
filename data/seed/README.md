# Semilla de la demo

`supabase/seed.sql` carga los datos de la demo (issue #33):

- **10 muebles** con foto real, en portales reales de los 5 días (lunes a viernes) y de 6 barrios:
  Santa Caterina i la Ribera, el Raval, Sant Antoni, el Gòtic, la Barceloneta y el Poble-sec.
  Tres están junto al portal de la demo (Via Laietana 26): Via Laietana 30 y Carrer de la
  Princesa 23 (jueves) y Via Laietana 18 (martes, «cuatro portales más abajo»).
- **4 vecinos** anónimos (`auth.users` + `profiles`) con alias, puntos y muebles rescatados.
- **3 recompensas** de comercios ficticios, con `ejemplo = true`.
- **1 búsqueda guardada** «silla para estudiar», del vecino Pau.

Las fotos viven en `web/public/seed/` (créditos y licencias en `CREDITS.md`) y se sirven como
`/seed/<archivo>.jpg`, en local y en Vercel.

## Regenerar el SQL

```sh
node data/seed/build-seed.mjs
```

El script (sin dependencias) resuelve cada portal con `findDay` sobre `web/public/segments.json`
y escribe `supabase/seed.sql`. Para cambiar muebles, vecinos o recompensas, editá el script, no el SQL.

## Cuentas atrás

El SQL no guarda fechas fijas: al aplicarse calcula, con `now()`, el próximo día de recogida de
cada portal a las 20:00 de Barcelona (`at time zone 'Europe/Madrid'`), con la misma regla que
`nextDeadline()` en `web/lib/deadline.ts`. Por eso conviene **re-aplicarla justo antes de la
demo**: los muebles del viernes quedan con deadline «hoy a las 20:00».

- Viernes: el sofá (Barceloneta) y la silla de oficina (Santa Caterina) están `en_la_acera`; la
  mesa de comedor (Poble-sec) está `anunciado`. Antes de las 20:00 se ve ámbar (<24 h); desde las
  20:00 la app la cuenta «en la acera», y si la semilla se aplica pasadas las 20:00 ya entra así.
- Lunes a jueves: verdes (>24 h) si se aplica el viernes. Los ámbar dependen del día en que se
  aplique: el viernes por la tarde solo pueden ser los del propio viernes.
- Aplicada otro día que no sea viernes, los muebles «en la acera» quedan con el deadline del
  viernes siguiente: para la demo, aplicala el mismo viernes.

## Aplicarla

### Local

`supabase db reset` aplica las migraciones y después `supabase/seed.sql` (ver `db.seed` en
`supabase/config.jsonc`). Para re-aplicar solo la semilla, sin borrar nada más:

```sh
supabase db query -f supabase/seed.sql
```

### Proyecto remoto

Con el proyecto enlazado (`supabase link`) y las migraciones ya aplicadas:

```sh
supabase db query --remote -f supabase/seed.sql
```

Sin enlazar, `--remote=<project-ref>` apunta a un proyecto concreto. Contra un proyecto alojado,
la CLI pide confirmación (o `--yes`).

Es segura sobre una base con datos reales: va en una transacción y solo borra y vuelve a crear
las filas con sus UUID fijos (prefijo `5eed0000-`). No trunca tablas. La única excepción son las
reservas hechas sobre los muebles de la semilla (por ejemplo, en un ensayo): se borran, porque una
reserva activa dejaría el mueble bloqueado. Los puntos que esos ensayos sumaron a usuarios reales
no se tocan.

## Búsqueda «silla para estudiar»

`saved_searches` es privada de cada usuario. El móvil del compañero en la demo será un usuario
anónimo nuevo, así que esa búsqueda **no se puede precargar**: hay que guardarla desde la app
(feature #43) en ese móvil antes de la demo. La semilla solo trae una de ejemplo para Pau, con un
`filter` con el formato de #43 (`{"categoria":"silla","personas_max":1,...}`). El móvil del compañero es un usuario anónimo nuevo: tiene que guardar la búsqueda desde la app (🔍 → «Guardar búsqueda»).