# Fussy Eater Club — Copilot & Agent Instructions

## Project Overview

Allergy-aware, sensory-friendly recipe library, drag-and-drop weekly meal planner, and smart shopping list for households with fussy eaters. Built with SvelteKit 3 (Svelte 5) and hosted on Cloudflare Workers with Cloudflare D1 (Drizzle ORM) and Cloudflare R2.

### Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | SvelteKit 3 + Svelte 5 + TypeScript (`#lib/*` subpath imports) |
| Styling | Tailwind CSS v4 + Soft Summer tokens (`src/app.css`) + Atkinson Hyperlegible Next / Mono |
| Runtime | Cloudflare Workers (`@sveltejs/adapter-cloudflare`, `cloudflare.config.ts`, `cf` CLI) |
| Database | Cloudflare D1 (`d1-fussyeater-prod`) + Drizzle ORM (`drizzle/`) |
| Media | Cloudflare R2 (`MEDIA_BUCKET` / `fussy-eater-media`) |
| Auth | Workers-native PBKDF2-SHA256 + SHA-256 cookie sessions (`src/lib/server/auth/`) |
| Email | Resend API (`RESEND_API_KEY`) with dev console fallback |
| Testing | Vitest + V8 coverage (≥ 80% lines/statements/functions/branches) + in-memory D1 harness |
| CI/CD | GitHub Actions (`.github/workflows/build.yml`, `.github/workflows/deploy.yml`) |

### Directory Structure

```
src/
  lib/
    domain/           # Pure domain logic (allergens, compatibility, fractions, plant-diversity, plural-variants, shopping)
    server/           # Server services (auth, db/schema, recipes, planner, shopping, ingredients, email, recipe-extractor)
    components/       # Shared Svelte 5 UI components
    client/           # Browser-only utilities (image compression)
  routes/             # SvelteKit pages & API routes (/recipes, /planner, /shopping, /household, /account, /status, /admin/ingredients, /api/*)
drizzle/              # Generated D1 SQL migrations
scripts/              # Idempotent local seed SQL generator output (scripts/seed.sql)
docs/                 # Requirements, architecture notes, ideas, and backlog
```

### Runtime Rules

- **Cloudflare bindings**: Access `DB`, `MEDIA_BUCKET`, `RESEND_API_KEY`, `APP_URL`, `EMAIL_FROM` via `import { env } from 'cloudflare:workers'`.
- **Keep configs aligned**: `cloudflare.config.ts` drives Vite dev/build and `cf deploy --prebuilt`; `wrangler.jsonc` drives `wrangler d1` migrations and secrets.
- **D1 parameter limit**: Cloudflare D1 allows at most 100 bound SQL variables per statement — chunk multi-row Drizzle `.insert().values([...])` calls (e.g. 8 rows per batch for 10–11 column tables).
- **Schema changes**: Edit `src/lib/server/db/schema.ts`, generate migrations via `npm run db:generate`, and apply locally via `npm run db:migrate:local`.
- **Design system**: Stay within Soft Summer (`--fe-*` CSS tokens), crisp `4px` corners, hairline borders, and Atkinson Hyperlegible typography. Avoid cartoon emojis in UI chrome.

### Verification Commands

- `npm run check` — `svelte-kit sync && svelte-check` (must be 0 errors, 0 warnings)
- `npm run test:coverage` — Vitest unit & in-memory D1 tests (must pass ≥ 80% on all 4 metrics)
- `npm run build` — Production Cloudflare Workers build (`.cloudflare/output/v1`)
- `npm run deploy:dry-run` — Validate Cloudflare deploy bundle via `cf deploy --prebuilt --dry-run`
