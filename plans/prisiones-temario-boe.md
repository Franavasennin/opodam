# Pendiente: texto del BOE en los temas de Prisiones (Penitenciario primero)

Preparado el 2026-12-20. No empezado.

## Estado
- Publicado (commit `079e59f`): índice de 50 temas, leyes enlazadas, 5 preguntas. En la app, `disponible: false`.
- Datos: `scripts/prisiones.json` → `bloques[2]` es Derecho Penitenciario (20 temas), cada uno con `refs: [{norma, id, arts}]`.

## Tarea
1. Script `scripts/gen-temas-prisiones.mjs`: por cada ref con `arts`, bajar el texto consolidado y escribir `src/data/topics/prisiones/tema-NN.json` (tipo `Tema`; `secciones` = un artículo cada una; `esquemas`, `flashcards`, `preguntas` vacíos).
   - API: `https://www.boe.es/datosabiertos/api/legislacion-consolidada/id/<ID>/texto/indice` y `.../texto/bloque/<bloque>` con `Accept: application/xml`. Usar la última `<version>`.
   - Ids de bloque: Reglamento `a154`; la LOGP los tiene en letra (`acuarentaysiete`), así que hay que sacarlos del índice.
2. `src/data/topics/prisiones/index.ts` y alta en `src/data/topics/index.ts`.
3. Añadir `prisiones` a `SLUGS` en `scripts/gen-search-index.mjs` (para el tutor).

## Antes de activar
- Las refs sin `arts` enlazan leyes enteras: acotar artículos. El tema 1 (supranacional) no sale solo del BOE.
- Temas 18 y 19: los artículos los elegimos nosotros, revisarlos.
- Seguir con `disponible: false` hasta tener banco de preguntas. Al activarlo: añadir el slug a `SLUGS_A_LA_VENTA` en `netlify/functions/stripe-checkout.cjs` (hay test) y crear `STRIPE_PRICE_ID_PRISIONES`.
