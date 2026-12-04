# Datos: día de recogida por calle y portal

En Barcelona el día de recogida de muebles depende de la calle **y del número de portal**.
Estos scripts convierten el CSV de origen en un JSON compacto que la app consulta sin servidor.
Node 24, ESM y sin dependencias.

## Cómo se ejecuta

```sh
node data/build-segments.mjs && node data/check.mjs
```

| Script | Qué hace |
|---|---|
| `build-segments.mjs` | Descarga `raw/geocoded.csv` si falta, lo parsea (RFC 4180) y escribe `out/segments.json`. Imprime los tramos por día y el tamaño. |
| `lookup.mjs` | Funciones puras `findDay` y `searchStreets`, importables desde la app Next.js. |
| `check.mjs` | Comprobaciones funcionales: tramos por día (±1 %), Via Laietana, autocompletado y tamaño < 3 MB. Sale con código 1 si algo falla. |

`raw/` no se versiona (ver `.gitignore`).

## Formato de `out/segments.json`

```json
{
  "source": "...", "license": "GPL-3.0", "generated": "2026-12-04T...",
  "calcUrl": "https://ajuntament.barcelona.cat/cercador-de-residus/es/calcid/",
  "days": ["lunes", "martes", "miercoles", "jueves", "viernes", "a_demanda"],
  "barrios": ["el Carmel", "..."],
  "streets": {
    "Via Laietana": [[22, 22, null, 3, null, 41.38414, 2.17866, 7, "17710100022000220"], "..."]
  }
}
```

Cada fila de una calle es `[from, to, suffix, dayIdx, sacarDayIdx, lat, lon, barrioIdx, calcid]`:

- `from`/`to`: portales del tramo (`to = from` si es un solo número). Son **muestras** cada pocos
  portales, no rangos exhaustivos.
- `suffix`: letra del portal (`"B"`, `"X"`…) o `null`.
- `dayIdx`: índice en `days`; `5` = «a demanda» (hay que llamar al 010).
- `sacarDayIdx`: en las filas «a demanda», el día en que se sacan los trastos (si el texto lo dice).
- `lat`/`lon`: 5 decimales, o `null` si no hay geocodificación o cae fuera de Barcelona
  (lat 41.31–41.47, lon 2.05–2.24). Esas filas se conservan: el horario es válido, solo falla el punto.
- `barrioIdx`: índice en `barrios`, o `null` si la dirección geocodificada no trae barrio.
- `calcid`: id del calendario oficial; enlace de verificación = `calcUrl + calcid`.

Las filas de cada calle van ordenadas por `from`.

## Regla de búsqueda (`findDay`)

```js
import { findDay, searchStreets } from './lookup.mjs';
findDay(segments, 'Via Laietana', 26);
// { day: 'jueves', sacarDay: null, lat, lon, barrio, calcid, url, matched: 'Via Laietana 22-30' }
```

1. Calle: nombre exacto; si no, comparación sin mayúsculas ni tildes.
2. Lado de la calle: primero los tramos con la misma paridad que el número (pares e impares van
   en aceras distintas). Si no hay ninguno, se usan todos.
3. Tramo: el que contiene el número; si no, el más cercano al rango.
4. `matched` muestra el bloque de tramos consecutivos con el mismo día.

`searchStreets(segments, query, limit = 8)` busca por subcadena sin tildes y pone primero las
calles que empiezan por la consulta (o alguna de sus palabras).

## Uso en la app

La app sirve una copia en `web/public/segments.json` (URL `/segments.json`). Tras regenerar los
datos, actualizala con `node data/copy-to-web.mjs`. El port tipado de `lookup.mjs` vive en
`web/lib/segments.ts` (`findDay`, `searchStreets`, `loadSegments`, `toPointsGeoJSON`).

## Fuente y licencia

Dataset de [jruizcabrejos/barcelona_trastos_eng](https://github.com/jruizcabrejos/barcelona_trastos_eng)
(`outdata/geocoded_scrapped_data20260408.csv`), extraído del buscador oficial de residuos del
Ajuntament de Barcelona en abril de 2026. Licencia **GPL-3.0**; `out/segments.json` es una obra
derivada y conserva esa licencia y esta atribución.
