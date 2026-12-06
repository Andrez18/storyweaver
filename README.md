# story-weaver

Escribe, da formato y publica tus textos con una lectura cuidada.

## Stack

- TanStack Start (SSR)
- React + TypeScript
- Tailwind CSS 4
- Supabase
- Vite + Vitest + ESLint + Prettier

## Requisitos

- Node.js 22+
- [pnpm](https://pnpm.io) (`corepack enable pnpm` o `npm i -g pnpm`)

## Desarrollo

```sh
pnpm install
pnpm dev
```

## Base de datos

Para una instalación nueva, ejecuta `src/supabase/schema.sql` en el SQL Editor de Supabase.

Si ya tienes la base de datos de una fase anterior, ejecuta las migraciones en orden:

1. `src/supabase/migracion-01-tipos.sql` — tipos de obra.
2. `src/supabase/migracion-02-novela.sql` — tipo de sistema «Novela» con capítulos.
3. `src/supabase/migracion-03-poema.sql` — tipo de sistema «Poema» en verso.
4. `src/supabase/migracion-04-social.sql` — me gustas, favoritos y escritores seguidos.
5. `src/supabase/migracion-05-enlaces.sql` — enlaces cortos para compartir obras.
6. `src/supabase/migracion-06-enlaces-autores.sql` — enlaces cortos para compartir perfiles de autor.

Las migraciones son aditivas y se pueden ejecutar más de una vez.

## Scripts

| Comando           | Descripción            |
| ----------------- | ---------------------- |
| `pnpm dev`        | Servidor de desarrollo |
| `pnpm build`      | Build de producción    |
| `pnpm preview`    | Vista previa del build |
| `pnpm lint`       | ESLint                 |
| `pnpm format`     | Formateo con Prettier  |
| `pnpm test`       | Tests con Vitest       |
| `pnpm test:watch` | Vitest en modo watch   |

## Estructura

```
src/
  components/   Componentes UI (shadcn/ui)
  lib/          Utilidades, cliente Supabase, store
  routes/       Rutas TanStack Router
  supabase/     Esquema SQL
  server.ts     Entrada del servidor SSR (manejo de errores)
  start.ts      Middleware de TanStack Start
```
