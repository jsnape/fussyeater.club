# Fussy Eater Club

Allergy-aware, sensory-friendly recipe library, weekly meal planner, and smart shopping list built with **SvelteKit 3 (Svelte 5)** on **Cloudflare Workers**, **Cloudflare D1** (Drizzle ORM), and **Cloudflare R2**.

## Stack & Design System
- **Framework:** SvelteKit 3 + Svelte 5 + TypeScript + Tailwind CSS v4 (subpath imports via `#lib/*`)
- **Runtime:** Cloudflare Workers (`@sveltejs/adapter-cloudflare`, `cloudflare.config.ts`, `cf` CLI)
- **Database:** Cloudflare D1 (`d1-fussyeater-prod`) + Drizzle ORM (`src/lib/server/db/schema.ts`, migrations in `drizzle/`)
- **Media:** Cloudflare R2 (`MEDIA_BUCKET` / `fussy-eater-media`) with client-side WebP compression (`POST /api/media/upload`, immutable `/media/[...key]`)
- **Email:** Resend API (`RESEND_API_KEY`) with automatic dev console fallback
- **Visual System:** Soft Summer palette + **Atkinson Hyperlegible Next** & **Atkinson Hyperlegible Mono** + crisp `4px` corners + hairline surfaces

---

## Local Development

```bash
npm install
npm run db:migrate:local
npm run db:seed:generate
npm run db:seed:local
npm run dev
```

Open **http://localhost:5173** (demo login: `demo@fussyeater.club` / `fussy1234`, or register a fresh household at `/register`).

### Verification Commands
```bash
npm run check           # SvelteKit sync + svelte-check
npm run test            # Vitest unit & in-memory D1 tests
npm run test:coverage   # Enforces >= 80% lines, statements, functions, and branches
npm run build           # Production Cloudflare Workers build (.cloudflare/output/v1)
npm run deploy:dry-run  # Validates Cloudflare deployment config without mutating remote state
```

---

## Deploying to Cloudflare Workers & GitHub Actions

### GitHub Workflows
- **`.github/workflows/build.yml`**: Runs on pushes/PRs to `main` (`npm run check`, `npm run build`, `npx cf deploy --prebuilt --dry-run`, and `npm run test:coverage`).
- **`.github/workflows/deploy.yml`**: Manual `workflow_dispatch` deployment (with commented `push` trigger on `main` ready when you want auto-deploy). Runs typecheck, coverage tests, build, applies Drizzle migrations to `d1-fussyeater-prod`, and deploys `fussyeater-club` via `npx cf deploy --prebuilt`.

### Required GitHub Repository Secrets
- `CLOUDFLARE_API_TOKEN` (Workers Scripts Edit, D1 Edit, R2 Edit, Zone/Custom Domains as needed)
- `CLOUDFLARE_ACCOUNT_ID`

### One-Time Cloudflare Setup Notes
1. **R2 bucket** (new in this version for recipe photography):
   ```bash
   npx wrangler r2 bucket create fussy-eater-media
   ```
2. **Resend secret** (for password resets & household email invites):
   ```bash
   npx wrangler secret put RESEND_API_KEY --config wrangler.jsonc
   ```
3. **D1 database (`d1-fussyeater-prod`):** This rewrite introduces a fresh Drizzle migration history in `drizzle/`. Before the first remote migration on `d1-fussyeater-prod`, either point `cloudflare.config.ts` and `wrangler.jsonc` at a fresh D1 database or clear the legacy tables/migration table (`d1_migrations`) from the previous site.
