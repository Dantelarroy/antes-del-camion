# Antes del camión

> Cada noche, una Barcelona distinta saca sus trastos. Avisamos antes, para que un vecino lo rescate antes de que llegue a la acera.

Proyecto para el **Hacksprint AI for Barcelona** (Tech Barcelona, Pier 07 · vie 4 dic 2026 · hacking 17:45-20:15 · demo de 2 min).

- **App en vivo:** https://antes-del-camion.vercel.app (Vercel `dantelarroys-projects`, Supabase `crelmvpchypvkbujahtq` en Fráncfort). Cada merge a `main` despliega solo.
- Propuesta completa: [`docs/propuesta-antes-del-camion.pdf`](docs/propuesta-antes-del-camion.pdf) · [versión online](https://files.instinct.com/j11qo0gtauzx-antes-del-camion-el-proyecto?via=wa)
- Spec en texto para pegar en Claude Code: [`docs/spec.md`](docs/spec.md)

## El problema en una línea

Barcelona recogió **26.600 t** de muebles y trastos en 2026; **8.541 t (32%)** se abandonaron fuera del día que le toca a cada portal. No falta gente que los quiera: falta un reloj compartido.

## Regla del evento

**No hay código en este repo antes de las 17:45.** Hasta entonces solo hay documentos, issues y PRs en borrador vacíos. El código se escribe cuando arranca el reloj.

## Equipo y reparto

| Frente | Qué cubre | Quién |
|---|---|---|
| A · IA y backend | Supabase, route handlers de IA (ficha y búsqueda), publicar/reservar, puntos y canje, Realtime | @Dantelarroy |
| B · Mapa y UI | Next.js + MapLibre, pins, onboarding, modo «esta noche», pulido | @Nicopiwi |
| C · Datos y pitch | CSV → `segments.json`, Voronoi → `calendar.geojson`, filtro, semilla, pitch, video | @Dantelarroy |

Etiquetas: `frente:*`, `owner:*`, `nunca-recortar`, `recorte-1..4` (orden en que se recorta si falta tiempo).
Milestones: bloques de minutos del plan (`00-15`, `15-50`, `50-90`, `90-110`, `110-150`) y `pre-1745`.

## Cómo trabajamos a las 17:45

1. Cada PR en borrador corresponde a un issue y ya tiene su rama `feat/<frente>-<slug>`.
2. `git fetch && git checkout feat/...` y abrir Claude Code en esa rama. La descripción del PR es la spec de la tarea.
3. Al terminar: sacar el PR de borrador, el otro le da un vistazo rápido y se mergea a `main`.

### Orden de merge

1. `feat/b-esqueleto` (Next.js + MapLibre + deploy en Vercel) y `feat/a-supabase` (tablas, bucket, auth, puntos).
2. `feat/c-segments` antes que `feat/c-mosaico` y que el onboarding.
3. `feat/a-ficha` antes que `feat/a-publicar-reservar`.
4. Lo demás, en el orden de los milestones.

El incentivo por puntos viaja ordenado en los PRs: `a-supabase` (columnas y `rewards`) → `a-ficha` (tamaño) → `a-publicar-reservar` (sumar puntos) → `a-reputacion` (saldo y canje) → `c-semilla` (recompensas de ejemplo) → `c-pitch` (slide).

## Estructura prevista

```
/web        Next.js (App Router + TS + Tailwind + MapLibre) y API de IA en app/api
/data       script CSV → segments.json + calendar.geojson
/supabase   schema.sql (tablas, bucket, Realtime)
/pitch      pitch en HTML exportado a PDF
/docs       propuesta y spec
```

## Antes de las 17:45 (sin código)

- [ ] Proyecto vacío en Supabase.
- [ ] API key de OpenAI con saldo y acceso verificado a `gpt-6.1-terra` y `gpt-6-luna`.
- [ ] Cuenta de Vercel (Hobby, gratis) y CLI logueada: `npm i -g vercel && vercel login`.
- [ ] Node 22+ en cada laptop.
- [ ] CSV del dataset descargado.

## Datos y licencia

Día de recogida por portal: dataset comunitario [`jruizcabrejos/barcelona_trastos`](https://github.com/jruizcabrejos/barcelona_trastos_eng) (GPL-3.0), extraído del buscador oficial del Ajuntament de Barcelona en abril de 2026. Se cita en la demo.
Cifras: 20minutos (02/11/2026), con datos municipales.
