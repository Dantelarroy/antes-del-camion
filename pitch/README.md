# Pitch · Antes del camión

Seis slides en español para la demo de 2 minutos del Hacksprint AI for Barcelona.
No usa CDNs ni fuentes externas: funciona sin conexión en el venue.

| Archivo | Qué es |
|---|---|
| `index.html` | El pitch: un solo archivo, slides de 16:9 a pantalla completa. |
| `antes-del-camion-pitch.pdf` | El mismo pitch exportado: 6 páginas de 16:9, una slide por página. |
| `logo.svg` | Logo: un portal hecho con las 5 franjas de los días (Okabe-Ito, igual que `web/lib/days.ts`). Copia en `web/public/logo.svg`. |

## Slides

1. Portada: logo y frase.
2. El problema en cifras: 26.600 t, 8.541 t (32%), franja de 20 a 22 h.
3. Por qué pasa: el día depende del portal (53 de 57 barrios, 493 de 4.168 calles, Via Laietana).
4. La solución: «No falta gente que lo quiera: falta un reloj compartido» y las 6 piezas de la app.
5. El incentivo: puntos por rescate y la propuesta al Ajuntament (Punt Verd).
6. Cierre: frase final, URL y QR a <https://antes-del-camion.vercel.app>.

## Cómo presentar

1. Abrí `pitch/index.html` en Chrome (doble clic o arrastrarlo a la ventana).
2. Pulsá `F` para pantalla completa.
3. Navegá con las teclas:
   - `→`, `Espacio` o `Enter`: siguiente slide.
   - `←` o `Retroceso`: slide anterior.
   - `Inicio` y `Fin`: primera y última slide.
4. También podés hacer clic: en el 70% derecho de la pantalla avanza, en el 30% izquierdo vuelve.

Para abrir una slide concreta, agregá su número a la URL: `index.html#6` abre el cierre con el QR.
Si el portátil falla, usá el PDF.

## Cómo volver a exportar el PDF

Exportá con Chrome sin interfaz, desde la raíz del repo:

```sh
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --no-pdf-header-footer \
  --print-to-pdf="$PWD/pitch/antes-del-camion-pitch.pdf" "file://$PWD/pitch/index.html"
```

El CSS de impresión fija la página en 1920×1080 px, una slide por página.
Desde Chrome también sirve **Imprimir → Guardar como PDF**, con «Gráficos de fondo» activado.

## El QR

El QR es un SVG dentro de `index.html`, generado con el paquete `qrcode` (nivel de corrección M).
Apunta a `https://antes-del-camion.vercel.app`. Se verificó leyéndolo con `BarcodeDetector` de Chrome.
Si cambia la URL, regeneralo así, desde `web/` y con las dependencias instaladas (`npm ci`):

```sh
node -e "require('qrcode').toString('https://antes-del-camion.vercel.app',{type:'svg',errorCorrectionLevel:'M',margin:2,color:{dark:'#0a0a0a',light:'#ededed'}},(e,s)=>console.log(s))"
```

Después reemplazá el `<svg>` dentro de `<div class="qr">` en `index.html`.

## Fuentes

Cada cifra lleva su fuente en la misma slide.

| Dato | Fuente | Estado |
|---|---|---|
| 26.600 t recogidas en 2026; 8.541 t (32%) abandonadas fuera de día | 20minutos (02/11/2026), con datos municipales, según la propuesta del proyecto | Atribuido, no verificado: no pudimos leer el artículo en línea |
| Franja de 20 a 22 h, un día fijo por semana según la calle | [Ajuntament de Barcelona: recogida de muebles y trastos viejos](https://ajuntament.barcelona.cat/neteja-i-residus/en/household-waste-collection/other-types-waste-collection-system/old-furniture-and-junk-collection) | Verificado |
| 4.168 calles; Via Laietana 1-18 martes, 22-30 jueves, 35-63 miércoles | [jruizcabrejos/barcelona_trastos_eng](https://github.com/jruizcabrejos/barcelona_trastos_eng) (GPL-3.0), `outdata/geocoded_scrapped_data20260408.csv` | Verificado con `web/public/segments.json` |
| 493 de 4.168 calles con más de un día | Mismo dataset | Recuento propio: 492 contando «a demanda» y 445 sin contarlo |
| 53 de 57 barrios mezclan varios días | Mismo dataset, según la propuesta | No reproducido: `segments.json` trae 74 nombres de barrio por geocodificación |
| Punt Verd: bonificación del 1% (2 usos al año) al 14% (15 usos o más) de la tasa de recogida de residuos | [Ajuntament de Barcelona: Xarxa de punts verds](https://ajuntament.barcelona.cat/neteja-i-residus/ca/recollida-domestica/xarxa-de-punts-verds) | Verificado |

Que un rescate verificado cuente como uso de Punt Verd es **una propuesta nuestra**, no algo que exista hoy.
Las recompensas de la app son de ejemplo: no hay acuerdos con comercios ni se usan marcas reales.
