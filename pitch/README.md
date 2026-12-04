# Pitch · Antes del camión

Tres pósters de 16:9 para la demo del Hacksprint AI for Barcelona (Pier 07).
**El entregable es el PDF.** El HTML es solo la fuente para imprimirlo: no tiene navegación, JS ni animaciones.

| Archivo | Qué es |
|---|---|
| `antes-del-camion-pitch.pdf` | El pitch: 3 páginas de 1920×1080. Se presenta desde aquí. |
| `index.html` | La fuente de impresión: 3 secciones de 1920×1080 con `@page { size: 1920px 1080px }`. |
| `logo.svg` | Isotipo: un vecino salva una silla mientras el camión se va. Copia en `web/public/logo.svg`. |
| `logo-wordmark.svg`, `logo-wordmark-dark.svg` | Isotipo + «*antes* del camión», sobre papel y sobre oscuro. |
| `img/` | Imágenes generadas con IA, capturas de la app, textura de papel y QR. |
| `scripts/` | Los scripts para regenerar imágenes, capturas y PDF. |

## Las 3 páginas

La dirección es «póster de calle»: papel crema con la baldosa panot de fondo, tipografía grande,
recortes con sombra dura y anotaciones a mano. Cada página tiene su día dominante, así que el
deck recorre la semana con los colores de `web/lib/days.ts`.

1. **El problema** (lunes, naranja): 8.541 t tiradas fuera de su día, la regla de 26.600 t,
   y Via Laietana como ejemplo de que el día depende del portal (20-22 h, un solo día).
2. **La solución** (miércoles, verde): «No falta gente que lo quiera. Falta un *reloj* compartido.»
   Tres móviles con capturas reales: foto → ficha con IA, el mapa de los días, reserva con código.
   La nevera: «Esto no va a la calle».
3. **El incentivo y el cierre** (viernes, rosa): puntos 1 · 3 · +1, la propuesta al Ajuntament
   (Punt Verd) y el cierre «Antes del camión es ese *reloj*», con el QR a producción.

## Cómo regenerar

Todo se corre desde la raíz del repo. Los scripts de Playwright necesitan `playwright-core`, que
**no** está en el repo, y Google Chrome en `/Applications`. Instalalo en una carpeta temporal:

```sh
mkdir -p /tmp/pw && npm --prefix /tmp/pw i playwright-core
export PW=/tmp/pw/node_modules/playwright-core
```

### 1. Imágenes generadas con IA (`scripts/gen-images.mjs`)

Genera los recortes de muebles, las fotos de ambiente y las 6 propuestas de logo con la API de
imágenes de OpenAI. Lee la key de `web/.env.local` y nunca la imprime. Gasta saldo (unos US$ 3-4).

```sh
node --env-file=web/.env.local pitch/scripts/gen-images.mjs           # todo
node --env-file=web/.env.local pitch/scripts/gen-images.mjs cut-silla  # una sola pieza
```

Las piezas que ya existen se saltean. Después de generarlas, se reducen para que el PDF pese poco:

```sh
sips -Z 1100 pitch/img/cut-sofa.png
sips -Z 820 pitch/img/cut-{silla,colchon,escritorio,estanteria}.png
sips -Z 1000 pitch/img/cut-{lampara,nevera}.png
for f in pitch/img/scene-*.png; do sips -s format jpeg -s formatOptions 84 -Z 1400 "$f" --out "${f%.png}.jpg" && rm "$f"; done
```

Del logo quedó elegida la propuesta 3 (`img/logo-3.png`, solo como referencia). Los SVG están
redibujados a mano sobre esa idea: trazo redondo, verde #009E73 para el vecino y el suelo,
naranja #E69F00 para la silla, celeste #56B4E9 para el camión y amarillo #F0E442 para la velocidad.

### 2. Capturas de la app (`scripts/capture-app.mjs`)

Captura producción (<https://antes-del-camion.vercel.app>) en un iPhone de 390×844 a escala 3:

```sh
PW=$PW node pitch/scripts/capture-app.mjs                 # mapa, ficha, codigo y noche
PW=$PW node pitch/scripts/capture-app.mjs ficha codigo    # solo algunas
```

| Captura | Qué muestra |
|---|---|
| `app-mapa.png` | Onboarding con Via Laietana 26 y el mapa con el mosaico de días y los pines. |
| `app-ficha.png` | «Publicar un trasto» con la foto de la silla y la ficha real de `/api/ficha`. No se publica. |
| `app-codigo.png` | «Cuatro sillas de madera» → «Lo quiero» → el código de 4 cifras. |
| `app-noche.png` | El modo «🌙 Esta noche» con la ruta (queda de reserva: no entra en el PDF). |

**Ojo: el script escribe en la base remota.** Cada corrida crea un usuario anónimo de Supabase y
«codigo» hace una reserva real. Al final imprime el id del usuario anónimo: borrá sus filas
después para que quede solo la semilla. `DEBUG_DIR=<carpeta>` guarda una captura de cada paso.

### 3. El QR

`img/qr.svg` apunta a `https://antes-del-camion.vercel.app` (nivel de corrección M).
Se verificó leyendo la página 3 con `BarcodeDetector` de Chrome. Para regenerarlo, desde `web/`:

```sh
node -e "require('qrcode').toString('https://antes-del-camion.vercel.app',{type:'svg',errorCorrectionLevel:'M',margin:0,color:{dark:'#141414',light:'#0000'}},(e,s)=>require('fs').writeFileSync('../pitch/img/qr.svg',s))"
```

### 4. El PDF (`scripts/export-pdf.mjs`)

```sh
PW=$PW node pitch/scripts/export-pdf.mjs
```

Usa Chrome sin interfaz (`page.pdf` con `printBackground` y `preferCSSPageSize`). Sale en 3 páginas
de 1920×1080 y pesa unos 8 MB. Usa solo fuentes de macOS: Helvetica Neue (Condensed Black para
los titulares), Iowan Old Style itálica y SignPainter para las notas a mano. En otro sistema operativo
el PDF sale con fuentes de reemplazo: exportalo desde un Mac.

## Fuentes

| Dato | Fuente | Estado |
|---|---|---|
| 26.600 t de muebles y trastos recogidas en 2026; 8.541 t (32%) abandonadas fuera de su día | 20minutos (02/11/2026), con datos municipales | **Sin confirmar**: no pudimos leer el artículo en línea |
| Franja de 20 a 22 h, un solo día por semana según el portal | [Ajuntament de Barcelona: recogida de muebles y trastos viejos](https://ajuntament.barcelona.cat/neteja-i-residus/en/household-waste-collection/other-types-waste-collection-system/old-furniture-and-junk-collection) | Confirmado |
| Via Laietana: 1-18 martes, 22-30 jueves, 35-63 miércoles; 29.449 tramos de portales en 4.168 calles | [jruizcabrejos/barcelona_trastos_eng](https://github.com/jruizcabrejos/barcelona_trastos_eng) (GPL-3.0) | Confirmado con `web/public/segments.json` |
| Ficha con IA en 3,9 s con gpt-6.1-terra (Structured Outputs); aviso de búsqueda guardada en 1,1 s | Medido en la app | Medición propia (la captura de la ficha marca 3,8 s en esa corrida) |
| Punt Verd: bonifica del 1% al 14% de la tasa de recogida de residuos | [Ajuntament de Barcelona: Xarxa de punts verds](https://ajuntament.barcelona.cat/neteja-i-residus/ca/recollida-domestica/xarxa-de-punts-verds) | Confirmado |

Que un rescate cuente como uso de Punt Verd es **una propuesta nuestra al Ajuntament**, no algo que exista hoy.
Las fotos de ambiente y los recortes de muebles son **imágenes generadas con IA**; cada página lo dice en el pie.
