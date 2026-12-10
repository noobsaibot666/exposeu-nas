# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Vite dev server (HMR)
npm run build        # tsc + vite build → dist/
npm run lint         # ESLint
npm run preview      # Serve the dist/ build locally
npm run server       # Node contact API (server/index.js) on port 8787
npm run verify:routes  # Check all routes are reachable (scripts/verify-routes.mjs)
npx cypress open     # Interactive Cypress e2e runner
npx cypress run      # Headless Cypress e2e
```

**CI:** `.github/workflows/ci.yml` runs `npm ci && npm run build && npm run lint` on GitHub's own runners for every push/PR — not the NAS, so it's unaffected by the shared-mount corruption described below. Treat it as the authoritative build/lint signal when local tooling is acting up.

## Architecture

**Stack:** React 19 + TypeScript + Vite SPA. No backend framework for the frontend; the only server-side code is `server/index.js` (Node/Express contact form API).

**Routing** — `src/App.tsx` owns all client-side routes via `react-router-dom`. Every route change triggers scroll-to-top and a CSS micro-transition via `is-entering` class on `.page__content`. Analytics (GA4 + Clarity) fire on every route change from `App.tsx`.

**Service pages** — four live service pages at `/services/concerts-events`, `/services/exhibition-gallery`, `/services/artist-sessions`, `/services/brand-agency` (`ConcertsEvents.tsx`, `ExhibitionGallery.tsx`, `ArtistSessions.tsx`, `BrandAgency.tsx`). Every other service-shaped path (`/documentation`, `/gallery-stories`, `/performance`, `/fashion-show`, `/atmospheric`, `/services/performance`, etc.) is a legacy `<Navigate>` redirect onto one of these four — see the redirect block in `src/App.tsx`. All four are thin wrappers that pass data into `src/pages/WorkPageLayout.tsx`, which renders the hero card stack, gallery sections, `PricingSection`, and the CTA. GSAP + ScrollTrigger handle all animations inside this layout; always check `prefers-reduced-motion` before adding new ones.

**Pricing data** — `src/data/pricingTiers.ts` defines the base three tiers. `src/data/pricingByService.ts` holds per-service price overrides. `PricingSection` merges them at render time. Clicking a tier navigates to `/contact?package=<slug>&service=<slug>`.

**Contact flow** — frontend `Contact.tsx` posts to `/api/contact` → Traefik strips `/api` prefix → `server/index.js` on port 8787 (Node/Express + nodemailer). The server reads SMTP config from `.env`. Honeypot field (`companyWebsite`) and in-memory IP rate limiting (5 req/min) guard the endpoint.

**Analytics** — `src/utils/analytics.ts` is the single analytics abstraction. All tracking requires explicit user consent (`window.__analyticsConsent`). The consent state is persisted in localStorage and initialized by `AnalyticsConsentBanner`. Never call `gtag` or `window.clarity` directly; always use `trackEvent` / `trackPageView` from this module. Debug mode: `localStorage.setItem('__analyticsDebug', 'true')`.

**Theme** — `ThemeContext.tsx` provides dark/light toggle. Default is dark. `src/theme.ts` applies the theme class to the DOM.

**Services canonical list** — `src/data/serviceMeta.ts` is the source of truth for service slugs, labels, and hrefs. Update here when adding or renaming services.

## Deployment

The production server is TrueNAS running Docker with Traefik v3 as the reverse proxy (`docker-compose.traefik.yml`). Three containers matter:
- `exposeu-nginx` — serves `dist/` (static build) for `expose-u.com`
- `exposeu-contact` — runs `server/index.js` (contact API)
- `traefik` — TLS termination + routing; `/api/*` → contact container

**Deploy sequence:** run `scripts/deploy.sh {frontend|api|all}` on the TrueNAS host (SSH in first, no need to `cd` — the script locates the repo from its own path).

```sh
scripts/deploy.sh frontend   # build + update dist/ in place + reload exposeu-nginx (no recreate)
scripts/deploy.sh api        # build + recreate exposeu-contact
scripts/deploy.sh all        # frontend as above + recreate exposeu-contact
```

**From the Mac instead:** `scripts/deploy-remote.sh {frontend|api|all} [--lint] [--yes]` opens a persistent SSH connection (2h) and runs `scripts/deploy.sh` on the host. Before that, it warns if you have uncommitted changes or aren't on `main`, since whatever is on disk is what ships. Afterwards it checks the public URL. It has no rsync step, because the NAS already holds these files.

The script does **not** run `npm ci`/`npm run build` directly against this working copy. This directory's `node_modules` is shared, physical storage — this repo lives on the TrueNAS host's own disk at `/mnt/Gaia/...`, and a dev machine mounts the *same files* over SMB as `/Volumes/Gaia/...`. A plain `npm ci` here writes thousands of small files straight onto that shared path; if anything on the other side (a local `tsc`/`eslint`/dev-server run) touches `node_modules` at the same moment, files corrupt (this happened 2026-08-24 — `tsc`'s own `package.json` came back with unrelated content). Instead the script copies source into the deploy container's own private filesystem, builds entirely there, and copies back only the finished `node_modules`/`dist` in one bounded operation — plus a `flock` so two deploys can't overlap. Frontend deploys never recreate nginx (it bind-mounts `dist/` and its config): recreating it made Traefik answer 404 for a few seconds, and Cloudflare cached those 404s for asset URLs, which showed up as broken images. See the comment block at the top of `scripts/deploy.sh` for the full rationale, and `docs/nas-dependency-repair.md` for an earlier, related incident (missing Darwin-arm64 native binaries — different symptom, same shared-mount root cause).

**Local tooling rule:** never run `npm install`, `npm ci`, or `npm run build` against this working directory from a local machine — that's the exact operation that corrupts the shared `node_modules`. Local verification should be read-only (`tsc --noEmit`, `eslint`) against whatever is already installed; if that's missing or broken, report it rather than reinstalling. `npm run dev`/`npm run build` locally on macOS depend on the `node_modules/.darwin-native/node_modules` fallback described in `docs/nas-dependency-repair.md` — it's gitignored and not recreated by `npm ci`, so it can go missing after any clean install on either side.

**If a git command fails with a confusing error on this mount** (`unable to write loose object file: Is a directory`, `couldn't write '...refs/heads/X.lock'`, or similar) — this is the same shared-SMB-mount issue, hitting `.git` itself rather than `node_modules`. It's leftover junk blocking the next write, not lost work; `git status`/`git diff` come back clean every time this has happened. Run `scripts/git-nas-doctor.sh` to see what it found, or `scripts/git-nas-doctor.sh --fix` to clear it, then retry the git command.

**Unknown URLs return a real 404 (since 2026-12-10).** nginx serves only files that exist in `dist/` (`try_files $uri $uri/index.html =404`) and answers everything else with `dist/404.html` (the SPA shell plus noindex, so the app's NotFound page renders in the normal layout). `scripts/prerender-social-pages.mjs` writes an `index.html` for every literal `<Route path="...">` in `src/App.tsx`, so a new literal route works automatically. A new route **with a URL parameter** (`:id`) can't be prerendered: add its prefix to the `location ~ ^/(de/)?(projects|pricing-request)/` SPA-fallback block in `nginx/default.conf`, or it will 404. `nginx/` is not tracked in git (`.git/info/exclude`); `docs/v2/nginx-default.conf.404` is the reference copy of the live config.

**Editing `nginx/default.conf`:** it is write-protected (needs `sudo` on the NAS) and bind-mounted into `exposeu-nginx` as a *single read-only file*. Editors and `sed -i` write a new file, and the running container keeps seeing the old one, so the reload in `deploy.sh frontend` re-reads the old config. After editing it, run `sudo docker restart exposeu-nginx` (about a 1 s blip), then `sudo docker exec exposeu-nginx nginx -t`. Back up first (`sudo cp nginx/default.conf nginx/default.conf.bak_<date>`).

Guardrails:
- never recreate `traefik`
- never run compose without explicit service names
- only touch `exposeu-nginx` and `exposeu-contact` for this project

**Env vars** — `.env` is loaded by both the frontend (Vite: `VITE_*` prefix) and the Node server. Required server-side vars: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `CONTACT_TO`, `CONTACT_FROM`. See `.env.example`.

## Assets

Service images live under `src/assets/images/services/<number>_<slug>/`. Thumbnails are in `_thumb/1_1/` (square) and `_thumb/9_16/` (portrait). The `src/utils/resolveImagePath.ts` helper resolves image paths at runtime.

**Format:** every image is WebP (converted 2026-08-24, ~78MB → ~9MB). Add new images as WebP too (`cwebp -q 85 -m 6 input.png -o output.webp` is what was used — a strong quality/size balance, verified visually against source). WebP has full support across every browser this site targets, so no `<picture>`/fallback needed. The `og:image`/`twitter:image` meta tags are the one exception — those are separate static files outside `src/assets/images/`, kept as JPEG/PNG since social-platform unfurl bots have historically had spottier WebP support than real browsers.

**Everything under `src/assets/images/` ships to production, referenced or not.** `resolveImagePath.ts` uses `import.meta.glob('../assets/images/**/*', { eager: true })`, which bundles every file in that tree into the build regardless of whether any component actually renders it — there's no dead-code elimination for unused images. Run `npm run check:images` (`scripts/check-unused-images.mjs`) before adding new images or after removing a page/section that used some — it scans every `resolveImagePath()` call (both quote styles) and CSS `url(...)` reference and reports anything on disk that nothing points to, plus the reverse (a code reference with no file on disk). Non-zero exit if it finds either.
