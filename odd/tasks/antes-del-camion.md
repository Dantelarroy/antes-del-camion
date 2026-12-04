# Antes del camión: tareas del hacking (ODD)

Locator: `odd/tasks/antes-del-camion.md` · Mirror en Engram: `odd/antes-del-camion/tasks` (proyecto `hackaton-2026-12-04`).

## Objetivo
Llegar a una demo de 2 minutos de «Antes del camión» (Hacksprint AI for Barcelona, 4/12/2026, 17:45-20:15). Spec: `docs/spec.md`.

## Alcance autorizado
Los PRs de Dante (frente A, IA y backend; frente C, datos y pitch), en el orden de abajo. Cada uno se hace en su propio worktree, `../antes-del-camion-wt/<slug>`, sobre la rama `feat/<slug>`, con push normal (nunca force). Los PRs de Nico (frente B) no entran en este documento.

## Configuración
- TDD: **apagado**. No hay configuración en el proyecto ni pedido explícito. Los checks son funcionales, contra Supabase local (`supabase start`) con curl.
- RDD: activo por defecto (`gentle-ai review mode status` → `default`). Se corre `review assess` después de cada commit de trabajo.
- Entrega: `ask-on-risk`. Un PR por tarea, ya creados en borrador.
- Commits sin trailer de Claude.

## Tareas

- [x] **T1 · #39 `a-supabase`**: esquema, RLS, bucket `fotos`, auth anónima y Realtime con la CLI de Supabase.
  - Ruta: inline. Un archivo no trivial (la migración) más config mecánica.
  - Evidencia (local):
    - `supabase start` aplicó `20261204164723_init.sql`.
    - Login anónimo OK (`is_anonymous=true`).
    - Insert propio OK; insert con `owner` ajeno → `42501`.
    - Lectura pública OK.
    - Subida a `fotos/<uid>/` → URL pública 200; subida a carpeta ajena → 403.
    - Publicación de Realtime = `items`, `reservations`.
    - `supabase db lint` sin errores.
  - Pendiente: `supabase db push` al proyecto remoto. Dante corre antes `supabase login` y `supabase link --project-ref <ref>`.
- [ ] **T2 · #51 `c-segments`**: CSV → `segments.json`.
- [ ] **T3 · #40 `a-ficha`**: route handler de la ficha + `web/lib/supabase.ts` y `web/.env.example`. Se movieron acá desde T1 para no chocar con el `create-next-app` de Nico (#46).
- [ ] **T4 · #52 `c-mosaico`**: puntos por día primero; Voronoi si sobra tiempo.
- [ ] **T5 · #41 `a-publicar-reservar`**: RPCs para reservar y validar el código, y sumar puntos.
- [ ] **T6 · #53 `c-no-recogibles`**
- [ ] **T7 · #54 `c-semilla`**
- [ ] **T8 · #45 `a-deploy-final`**
- [ ] **T9 · #55 `c-pitch`**, después #37 (video) y #38 (ensayo).
- Si sobra tiempo: #42 Realtime → #44 puntos y canje → #43 búsqueda en lenguaje natural.

## Decisiones
- La config de Supabase es `supabase/config.jsonc` (CLI 3.5). `project_id` = `antes-del-camion`, así todos los worktrees comparten el mismo stack local.
- `anonymous_users` sube de 30 a 300 por hora por IP: en la demo, todo el público escanea el QR desde la misma red. Al pasar al remoto, aplicar con `supabase config push` o desde el dashboard.
- Las reservas solo las ve quien reserva, así el dueño nunca ve el código. La validación será una RPC en T5.

## Próximo paso
T2 (`c-segments`). Dante puede pasar T1 a ready y mergearlo cuando quiera; el push al remoto va cuando haga el link.
