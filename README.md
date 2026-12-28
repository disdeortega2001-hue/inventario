# Inventario

Sistema de inventario en línea para varios clientes: plano editable, ventas y cotizaciones, clientes y crédito, caja, predicción de agotamiento, órdenes de compra, conteos y análisis.

- `docs/`: pantallas publicadas con GitHub Pages.
- `pagina/` y `cliente/`: código de las pantallas. `./armar.sh <dirección de la API>` las une en `web/`.
- `servidor/`: API y tablas (`esquema.sql`). Corre como función de Supabase (`index.ts`) o en cualquier servidor con Node y Postgres (`local.mjs`, con `DATABASE_URL` y `WEB`).
- Pruebas: `node --test pruebas/*.mjs` y, con una base vacía en `DATABASE_URL`, `node --test servidor/api.test.mjs`.

Las reglas y los permisos se aplican en el servidor. Las claves no están en este repositorio.
