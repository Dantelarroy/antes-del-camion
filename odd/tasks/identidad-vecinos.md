# Identidad con nombre: «Yo soy Nico, él es Dante» (ODD)

Locator: `odd/tasks/identidad-vecinos.md` · Mirror en Engram: `odd/identidad-vecinos/tasks` (proyecto `hackaton-2026-12-04`).
Plan aprobado: el de la sesión del 2026-12-04, ~19:45.

## Objetivo
Que cada vecino que entra por el QR tenga un nombre visible, y que cada mueble diga quién lo publicó y quién lo reservó.

## Problema y porqué
- Ya hay usuarios: cada navegador recibe un usuario anónimo de Supabase. Prod usa Supabase real.
- Pero nadie tiene nombre (`profiles.alias` nunca se pide). Entonces no se ve la diferencia entre personas.
- Dante probó y creyó que todos veían «la reserva». Lo que todos ven es el mueble con «Ya está reservado», como pide la spec. El código de 4 dígitos solo lo ve quien reservó.
- Dante decidió: los reservados se siguen viendo igual. Lo que falta es la identidad con nombre.

## Alcance autorizado
- Pedir y mostrar el nombre.
- «Publicado por X» y «Reservado por Y» en el detalle.
- Aviso «X publicó …» cuando aparece un mueble nuevo.
- El flujo de foto no cambia: primero el portal, como hoy.
- Pasos remotos (`supabase db push`, `git push`, PR): solo con OK de Dante en el momento.

## Configuración
- Rama: `feat/a-identidad`, desde `main` en `0ef83f7`.
- TDD: **apagado**. No hay configuración en el proyecto ni pedido explícito. No hay runner de tests. Los checks son `npm run lint`, `npm run build` y pruebas funcionales con Playwright.
- RDD: activo por defecto (`gentle-ai review mode status` → default). Se corre `review assess` después de cada commit.
- Entrega: `ask-on-risk`. Pronóstico: unas 300 líneas, un solo PR.
- Commits sin trailer de Claude.

## Tareas

- [x] **T1 · Pedir y mostrar el nombre** · commit `9887935`
  - Ruta: delegada (writer). Disparador: 3 archivos no triviales (`useProfile.ts`, `AliasSheet.tsx` nuevo, `Explorer.tsx`).
  - Detalle:
    - `setAlias` en `useProfile` (upsert `profiles (id, alias)`).
    - Hoja «¿Cómo te llamás?» si hay sesión y no hay alias.
    - Ficha «Sos X» arriba; tocarla permite cambiar el nombre.
  - Checks: lint y build OK. Playwright: tres contextos separados ven «Eres Nico», «Eres Dante» y «Eres Ana».
  - Decisiones del writer:
    - Textos en castellano de España con «tú» («¿Cómo te llamas?», «Eres X»). Sigue el cambio de `main` (aaedaae, «sin voseo»).
    - La hoja del nombre aparece después del onboarding del portal.
    - Botón «Ahora no».
    - `setAlias` hace update y después insert, no upsert: `authenticated` no puede escribir `id`.
- [x] **T2 · «Publicado por» y «Reservado por»** · commit `ee52964`
  - Ruta: delegada (writer). Disparador: migración más 3 o 4 archivos no triviales.
  - Detalle:
    - Migración `supabase/migrations/20261204193000_identidad.sql`:
      - check de largo del alias (1-20).
      - RPC `security definer` `reservas_activas()` → `(item, alias)`, sin código ni uid.
    - `useItems` carga los alias de dueños y reservadores. `types.ts` suma los campos.
    - `ItemActions` o `ItemSheet` muestran los textos.
  - Checks:
    - Lint y build OK.
    - `supabase db reset` local OK, con la migración aplicada.
    - Script con supabase-js: `reservas_activas()` devuelve `[{item, alias:"Dante"}]`, sin `code` ni uids. Un tercero lee 0 filas de `reservations`. Un alias de 21 caracteres o vacío viola `profiles_alias_len`.
  - Para levantar Supabase local hubo que apartar `supabase/.temp/rest-version` (fijaba la imagen `postgrest:v17.1`, que no existe). Se restauró al terminar.
- [x] **T3 · Aviso «X publicó …»** · commit `29923f5`
  - Ruta: delegada, dentro del mismo writer de T1 y T2. Tocó 4 archivos (`realtime.ts`, `Toast.tsx`, `Explorer.tsx`, `strings.ts`).
  - Checks: lint y build OK. Playwright: Dante y Ana ven «Nico ha publicado Silla de madera · a 30 m». Nico no ve su propio aviso.
- [x] **T4 · Verificación de punta a punta**
  - Playwright con tres contextos separados contra Supabase local (`next dev` con las variables apuntando a local).
  - Nico publica y Dante reserva. Resultado:
    - Dante ve «Publicado por Nico», «Reservado por ti» y TU CÓDIGO 4767.
    - Nico ve «Publicado por ti», «Reservado por Dante» y el campo para validar.
    - Ana ve «Publicado por Nico», «Reservado por Dante» y «Ya está reservado», sin código.
  - Nota: la publicación se simuló con un insert REST usando la sesión de Nico. El flujo de foto e IA no cambió.

## Criterios de aceptación
- Dos navegadores distintos ponen «Nico» y «Dante». Cada uno ve su nombre.
- A publica: B ve el pin, el aviso y «Publicado por Nico».
- B reserva: A ve «Reservado por Dante». Un tercero ve «Reservado por Dante» y nunca ve el código.

## Progreso
- 2026-12-04: T1 a T4 hechas. Unas 403 líneas en 10 archivos.
- RDD: `review assess` da riesgo medio (`executable_change` en la migración), con `review_due=true` por `slice_budget_reached`. `review status` pide elegir los archivos sin seguimiento. Falta el consentimiento de Dante para la revisión.

## Próximo paso
Con OK de Dante:
1. Revisión RDD, o declinarla.
2. `supabase db push` de `20261204193000_identidad.sql` a remoto. Antes, comprobar que ningún alias remoto pase de 20 caracteres.
3. `git push` y PR.
