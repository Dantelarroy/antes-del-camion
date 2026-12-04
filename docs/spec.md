# Spec: Antes del camión

Texto en lenguaje natural para pegar en Claude Code. Fuente: [`propuesta-antes-del-camion.pdf`](propuesta-antes-del-camion.pdf).

## Producto

Una web mobile-first que avisa a los vecinos de Barcelona qué muebles van a tirarse cerca, **antes** de que pase el camión municipal. No es un tablón de anuncios: es un calendario vivo de la ciudad.

## Hallazgo clave

El día de recogida de muebles no depende del barrio ni de la calle: depende del **número de portal**.

- 53 de 57 barrios mezclan varios días.
- 493 de 4.168 calles tienen más de un día según el número.
- ~1.500 tramos son «a demanda»: hay que llamar al 010.
- Tramos por día: lunes 5.699 · martes 5.408 · miércoles 5.084 · jueves 5.536 · viernes 5.808.
- Ejemplo del venue, Via Laietana: 1-18 martes; 22-30 jueves (n.º 26, Pier 07); 35-63 miércoles.
- Franja para bajar trastos: 20-22 h, un solo día por semana.

## Ciclo de vida de un mueble

Estados: `anunciado` → `reservado` → `rescatado`, o `anunciado` → `en_la_acera` → `camion`.

- **Anunciado**: en el portal. Reservable desde que se publica hasta el día D a las 20:00.
- **Reservado**: retención de 2 h. Si nadie retira, vuelve a anunciado y pasa al siguiente de la cola.
- **Rescatado**: el rescatador dice un código de 4 dígitos y el donante lo valida. Suman kg el donante, el rescatador y el barrio.
- **En la acera**: el día D a las 20:00 sin reserva, el dueño toca «Ya lo bajé». De 20 a 22 h, para el primero que llegue.
- **Se lo llevó el camión**: sin penalidad.

### Reglas derivadas del portal

- El donante no elige el día. La app calcula el próximo día D de su tramo, a las 20:00 (`deadline_at`).
- Si D es hoy y ya pasaron las 20:00, entra directo como «en la acera».
- Tramos «a demanda»: mostrar «Llamá al 010 (gratis) y sacalo el martes» y guardar el aviso.
- Enlace al servicio de pago fuera de día (recogida en menos de 36 h).

### Avisos

- Donante, día D 19:30: «Nadie lo reservó: bajalo entre las 20 y las 22 h.»
- Rescatador, al instante: match con una búsqueda guardada cerca → toast en tiempo real.
- Rescatador, por la noche: «Esta noche se enciende tu zona: N cosas en la acera a menos de 1 km.»

## Flujos

### Onboarding (1 pantalla, sin muro de registro)

1. La app abre sobre el mapa mosaico con una animación de lunes a viernes.
2. Un solo campo: «¿Dónde está tu portal?». Autocompleta las 4.168 calles y pide el número; o «usar mi ubicación».
3. El mapa vuela al portal y su celda se ilumina: «Tu portal saca trastos los JUEVES», con link oficial para verificar.
4. Sign-in anónimo de Supabase, invisible. Alias al primer publicar o reservar. Email opcional.

### Donante (Marta)

1. Botón de cámara. Foto comprimida en el cliente a ~1024 px.
2. La ficha se arma en streaming: qué es, estado, medidas, kg, 1 o 2 personas, texto ES/CA/EN. Cada dato es un chip editable.
3. Filtro: nevera, aire acondicionado, escombros o sanitarios no se publican: «Esto no va a la calle», con el punto verde más cercano.
4. Un toque para publicar. Cuenta atrás hasta el día D con barra de 3 fases (portal → acera → camión).
5. El pin aparece en todos los mapas en tiempo real.

### Rescatador (Pau)

1. Mapa con bottom sheet ordenado por urgencia y cercanía.
2. Búsqueda en lenguaje natural («un escritorio que pueda cargar solo, cerca de Gràcia») convertida en filtro por IA.
3. «Lo quiero»: reserva de 2 h, mensaje de coordinación redactado por IA, código de 4 dígitos. Sin exponer teléfonos.
4. En el portal, el código valida el rescate y suman los kg.
5. Modo «esta noche» (20-22 h): solo lo que está en la acera en las celdas del día, ordenado como ruta a pie.

## Mapa

Base oscura y desaturada; el color solo para el calendario y los muebles. Paleta de 5 días Okabe-Ito (apta para daltonismo).

| Capa | Qué muestra | Cómo |
|---|---|---|
| Base | Calles en grises cálidos, sin POI | MapLibre GL JS + OpenFreeMap |
| Mosaico | Cada portal por su día; «a demanda» rayado gris | Voronoi (d3-delaunay) recortado con turf, opacidad 0,25 |
| Selector de días | Chips Lun-Vie + «Hoy» + play | Día elegido 0,6; resto 0,08 |
| Esta noche | Brillo pulsante en celdas de hoy, 19:30-22:00 | Animación de opacidad |
| Muebles | Clusters / pins / miniatura con anillo de cuenta atrás | Verde >24 h · ámbar <24 h · rojo pulsante en la acera |
| Mi portal | Marcador y celda contorneada | Capa de línea |
| Extra | Edificios 3D a zoom 16+ | fill-extrusion, solo si sobra tiempo |

- Tocar celda: «Via Laietana 22-30 · jueves 20-22 h» + link oficial.
- Tocar pin: bottom sheet con la ficha.
- Leyenda: «Días aproximados por proximidad. Confirmá en el link oficial.»
- El Voronoi se precalcula y se guarda como `calendar.geojson` simplificado (<3 MB; si no, PMTiles).

## Reputación

- Solo cuenta lo verificado con el código de 4 dígitos.
- Kg rescatados para donante, rescatador y barrio.
- Fiabilidad = retiros completados / reservas. Cuenta nueva: 1 reserva activa; fiabilidad ≥80%: hasta 3.
- Insignias: Rescatador nocturno, Vecino del jueves, Cero camión.
- Para hoy: código, contador de kg y una insignia.

## Stack

- Front: Vite + React + TypeScript + Tailwind, SPA estática.
- Mapa: maplibre-gl + OpenFreeMap + d3-delaunay + @turf/turf.
- Backend: Supabase (Postgres, Storage, Realtime, auth anónima, Edge Function de la ficha).
- Visión: OpenAI `gpt-6.1-terra` vía Responses API, imagen + Structured Outputs (`json_schema` strict), `reasoning.effort: "none"`. Objetivo <5 s.
- Texto: `gpt-6-luna` (parsear búsquedas, redactar mensajes). Respaldo de la ficha: `gpt-6.2-sol`.
- No usar `gpt-5`, `gpt-5-mini`, `gpt-5-nano` ni `o3` (se apagan el 11/12/2026).
- Hosting: Cloudflare Pages o Netlify.

### Tablas mínimas

- `profiles` (alias, portal_segment_id, kg_rescued, pickups_ok, pickups_total)
- `items` (owner, photo_url, ficha jsonb, kg, segment_id, lat, lon, collection_day, deadline_at, status)
- `reservations` (item, collector, code, expires_at, status)
- `saved_searches` (user, raw_text, filter jsonb)

El match de búsquedas se hace en el cliente que publica y se emite por Realtime.

## Orden de recorte

Nunca se recorta: foto → ficha, mosaico por día, fecha límite por portal.
Si falta tiempo: 1) búsqueda en lenguaje natural, 2) modo «esta noche», 3) reputación (queda el contador de kg), 4) Realtime (el aviso se simula).

## Demo (2 min)

- 0:00 El mosaico recorre la semana y para en viernes: 5.808 tramos esta noche; Via Laietana 26 es jueves, cuatro portales más abajo martes.
- 0:20 Foto en vivo de una silla: ficha en streaming «~6 kg · 1 persona · ES/CA/EN», cuenta atrás.
- 0:45 Suena el móvil del compañero (buscaba «silla para estudiar»): «Lo quiero», código, rescatado, +6 kg.
- 1:10 Foto de una nevera: «Esto no va a la calle. Punto verde más cercano…»
- 1:25 QR: el público escanea y sus portales se encienden.
- 1:45 Cierre: «8.541 toneladas… falta un reloj compartido. Antes del camión es ese reloj.»
