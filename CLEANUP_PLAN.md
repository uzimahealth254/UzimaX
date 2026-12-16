# CLEANUP_PLAN — IOU Exchange (UzimaX)

**Branch:** `chore/repo-cleanup`  
**Rollback commit:** `b52cbe89744f38eed8e7b96127b015bbc2f3f094`  
**Status:** Phase 2 complete — **awaiting your APPROVED** (with any exceptions).  
**Do not execute Phase 3+ until approved.**

Untracked local clutter was moved out of the working tree (per your “move”) to  
`C:\Users\Admin\Downloads\CPF-local-hold\` (outside this repo). That hold is not part of git.

---

## 1. Project summary

| Item | Detail |
|------|--------|
| **What** | IOU Exchange — trade receivables securitisation management: marketing site + role portals (buyer / supplier / SPV / admin) + Express API, AfyaX/SMPLY integrations |
| **Stack** | TypeScript, React 18, Vite 6, Tailwind, Express 5, Drizzle ORM, Postgres, Redis, Vitest; optional Supabase migrations/functions; deploy via Render (`render.yaml`) |
| **Package manager** | npm (`package-lock.json`); Node ≥ 20 |
| **Entry points** | SPA: `index.html` → `src/main.tsx` → `src/App.tsx`. API: `server/index.ts` (serves API + built `dist/` in production) |
| **Local run** | `docker compose up -d` → copy `.env.example` → `.env` → `npm ci` → `npm run db:setup` → `npm run dev:api` (`:8787`) + `npm run dev` (`:5173`) |
| **Tests** | `npm test` (unit), `npm run test:all` (unit + integration), smoke scripts under `scripts/` (need live API/DB — not run in this baseline) |
| **Deploy** | Render blueprint `render.yaml`; production hosts in README (`www` / `app` / `api`.ioux.africa) |

**Folder layout today (high level)**

```
/
  src/          React SPA (pages, components, lib)
  server/       Express API (routes, services, db, templates)
  public/       Static assets served by Vite / production SPA
  scripts/      Ops, smoke, PDF/export helpers
  docs/         Large set of guides, partner notes, E2E results, PDF exports
  supabase/     Hosted DB migrations + edge function
  docker-compose.yml, render.yaml, drizzle.config.ts, vite/tailwind/tsconfig
```

**Target structure (minimal change — layout is already conventional)**

Keep `src/`, `server/`, `public/`, `scripts/`, `supabase/`. Slim `docs/` into a small set of long-form guides; do **not** invent a features/ monorepo. No new path aliases unless you approve them later.

Proposed `docs/` after consolidation:

```
docs/
  architecture.md          (from IOU_EXCHANGE_FULL_SYSTEM_GUIDE + UZIMA_ARCH highlights)
  deployment.md            (from PRODUCTION_GOLIVE + DEPLOYMENT_GUIDE_SULE + OPERATOR checklist)
  partner-api.md           (from IOUX_PARTNER_API_HANDBOOK + openapi pointer)
  simplypay.md             (keep SIMPLYPAY.md)
  secrets-rotation.md      (keep SECRETS_ROTATION.md)
  e2e/                     (matrix + results only)
  openapi.yaml
  exports/                 → NEEDS YOUR DECISION (generated PDF/HTML)
```

---

## 2. Baseline results

Recorded on `chore/repo-cleanup` at `b52cbe8…` after `npm ci`.

| Check | Command | Result |
|-------|---------|--------|
| Install | `npm ci` | **PASS** (611 packages; npm audit reports 34 vulns — pre-existing, not fixed) |
| Typecheck | `npm run typecheck` | **PASS** |
| Unit tests | `npm test` | **PASS** — 19 tests |
| All tests | `npm run test:all` | **PASS** — 23 tests (2 files) |
| Production build | `npm run build` | **PASS** (chunk size warnings for Analytics/index — pre-existing) |
| Lint | *(no `lint` script)* | **N/A** |
| API health smoke | `GET http://127.0.0.1:8787/api/v1/health` | **SKIPPED** — Docker Desktop not running; Postgres/Redis/API down |
| Full matrix / DB seeds | — | **Not run** (would write DB; rule 9) |

**Pre-existing notes (not introduced by cleanup):** npm audit vulnerabilities; Vite large-chunk warnings; no ESLint script; local API/Docker unavailable during baseline.

---

## 3. Security findings

**Never printed secret values.** Local-only files (gitignored; present on disk):

| Path | Type | Action needed from you |
|------|------|------------------------|
| `.env` | Full local env (49 keys; JWT/DB/webhook patterns) | Keep local; ensure never committed (already gitignored) |
| `.env.pack` | Env pack dump | Rotate if ever shared; leave gitignored |
| `.env.render` | Render env dump (78 keys) | Treat as secrets; confirm not in history of any shared zip |
| `.env.render-keys-paste` | Render key paste (9 keys) | Rotate if pasted into chat/tickets |
| `.env.supabase` | Supabase env | Same |
| `.supabase-db-password.tmp` | DB password temp file | Delete locally when safe |
| `scripts/.tmp-ops-secrets.json` | Ops secrets JSON (`NEW_ADMIN_PASSWORD`, `AFYAX_WEBHOOK_SECRET`, `AFYAX_API_KEY`, …) | **Rotate** those credentials; file is gitignored but may exist in old backups |
| `api-dev.log`, `api-run2.log` | Runtime logs (may contain emails/OTP hints) | Delete locally; already covered by `*.log` gitignore |

**Tracked (OK):** `.env.example`, `.env.production.example`, `supabase/functions/.env.example`.

**Gap:** `.env.supabase.example` exists on disk but is ignored by `.env.*` and **not** in the `!.env.*` allow-list — teammates cannot get it from git. Propose gitignore exception + track it (Phase 4).

**Git history:** Deleting local secret files does **not** scrub history if they were ever committed. `git ls-files` shows they are **not** currently tracked. Still rotate anything that lived in `.tmp-ops-secrets.json` or Render paste files if those values were production.

**Large binaries (>5 MB):** none found outside `node_modules`.

**Hold folder:** `CPF-local-hold` includes `.tmp-invoices.json` and ops scripts — keep out of the repo; do not commit.

---

## 4. DELETE (proposed)

| Path | Reason | Proof unused |
|------|--------|--------------|
| `public/auth-pharmacy.jpg` | Duplicate of hero; unused by app | No code refs (`auth-pharmacy` only in design docs). Byte-identical to `auth-pharmacy-hero.jpg` (`fc /b` no differences). App uses `/auth-portal-hero.jpg` + `src/assets/auth-portal-hero.jpg` only |
| `public/auth-pharmacy-hero.jpg` | Same family; unused | Same — no imports/string paths in `src/`, `index.html`, or scripts |
| `public/auth-pharmacy.png` | Unused | No code refs; byte-identical to `auth-pharmacy-user.jpg` |
| `public/auth-pharmacy-user.jpg` | Unused duplicate | No code refs |
| `public/auth-bg.png` | Unused | No code refs (only `auth-portal-hero` used) |
| `src/assets/auth-pharmacy.jpg` | Unused duplicate of portal asset set | No import in TS/TSX (AuthPage imports `auth-portal-hero.jpg` only) |

**Docs — DELETE after harvesting** (stale AI/progress / superseded / partner chat drafts). Harvest any still-true setup/env/architecture into README/`docs/` first; verify against code:

| Path | Reason |
|------|--------|
| `docs/IOU_EXCHANGE_CLAUDE_FINISH_GUIDE.md` | Superseded inventory; self-labels as superseded |
| `docs/IOU_EXCHANGE_CLAUDE_FULL_SYSTEM_BRIEF.md` | AI brief; superseded by finish plan / system guide |
| `docs/IOU_EXCHANGE_COMPLETION_GUIDE.md` | Marked superseded for tasking by finish plan |
| `docs/IOU_EXCHANGE_PROGRESS_INVOICE.md` | Progress/invoice narrative, not runbook |
| `docs/UZIMA_COMPLETION_CHECKLIST.md` | Legacy Uzima checklist |
| `docs/UZIMA_PRODUCTION_COMPLETION_GUIDE.md` | Overlaps PRODUCTION_GOLIVE |
| `docs/UZIMA_PORTAL_CONSULTATION_BRIEF.md` | Consultation brief |
| `docs/AFIX_Functional_System_Phased_Plan.md` | Obsolete AFIX-era plan |
| `docs/AFIX_Quotation.md` | Quotation, not product docs |
| `docs/AFIX_SYSTEM_STATUS_AUDIT.md` | Historical audit |
| `docs/EMAIL_TO_SULE_*.md` (3) | Email drafts |
| `docs/WHATSAPP_TO_SULE_OPEN_ITEMS.md` | Chat draft |
| `docs/ALFRED_BUILD_CHECKLIST.md` | Personal build checklist |
| `docs/IOUX_TRANSFER_IDENTITY_TASTE.md` | Taste/transfer note |
| `docs/IOUX_PLATFORM_REVIEW_ACTION_CHECKLIST.md` | Action checklist; harvest open items then delete |
| `docs/AFYAX_FOLLOW_UP_FINDINGS_RESPONSE.md` | One-off response |
| `docs/SULE_CLARIFICATIONS.md` | One-off clarifications (harvest if still open) |
| `SECURITY_MASTER_PROMPT.md` | Cursor security-agent prompt, not product docs |

**Not deleted without your OK:** anything under **NEEDS MY DECISION**.

---

## 5. MOVE / RENAME

| Old → new | Reason | References to update |
|-----------|--------|----------------------|
| *(none required for behaviour)* | Core `src/` / `server/` layout is already clear | — |
| Optional: `docs/SIMPLYPAY.md` → `docs/simplypay.md` | Naming consistency | README / internal doc links only — **skip unless you want renames** |
| Optional: `docs/exports/*` → `docs/archive/exports/` or remove from git | Generated artefacts | Scripts that export PDFs; doc links |

**No mass renames.** No moving migrations (`server/db/migrations/**`, `supabase/migrations/**`).

---

## 6. MERGE (docs / configs)

| Into | From (harvest then delete sources listed in §4) |
|------|--------------------------------------------------|
| `README.md` | Local setup, env highlights, folder tree, test/build commands (only commands we ran) |
| `docs/architecture.md` (new) | `IOU_EXCHANGE_FULL_SYSTEM_GUIDE.md`, useful bits of `UZIMA_ARCH_001.md` |
| `docs/deployment.md` (new) | `IOU_EXCHANGE_PRODUCTION_GOLIVE.md`, `IOUX_DEPLOYMENT_GUIDE_SULE.md`, `OPERATOR_GO_LIVE_CHECKLIST.md`, `DEMO_WARMUP_RUNBOOK.md`, `DOCS_IOUX_AFRICA_GO_LIVE.md` |
| Keep as-is (trim later) | `docs/openapi.yaml`, `docs/IOUX_PARTNER_API_HANDBOOK.md`, `docs/SIMPLYPAY.md`, `docs/SECRETS_ROTATION.md`, `docs/USER_GUIDE.md`, `docs/FULL_SYSTEM_*`, `docs/E2E_*`, `docs/PRICING_DISCOUNT.md`, `docs/FULL_SETTLEMENT_FLOW.md`, `docs/APPROVAL_SCENARIOS.md`, AfyaX integration docs that partners still use |

`.gitignore`: add `!.env.supabase.example` if we track that example; ensure `api-*.log` already covered by `*.log`.

---

## 7. Code cleanup (per file — behaviour-preserving only)

| File / area | Proposed cleanup | Risk |
|-------------|------------------|------|
| Unused imports after any moves | Remove only proven-unused imports | low |
| No logic refactors | Explicitly out of scope | — |
| No `@ts-ignore` / eslint-disable / `any` silencing | Forbidden | — |
| Debug `console.log` | Only remove clearly leftover debug; keep intentional `[security]`, `[maturity]`, `[rate-limit]` logs | low |

**Not touching:** invoice state machine, KYC gate, SimplyPay, routes, schema, seeds.

---

## 8. Dependencies proposed for removal

**Evidence:** `npx depcheck` + whole-repo grep. **Propose only — remove only after you approve.**

| Package | Evidence |
|---------|----------|
| `express-rate-limit` | No import anywhere; rate limiting is custom in `server/middleware/rateLimit.ts` |
| `@radix-ui/react-*` (all listed in package.json) | Zero matches under `src/` / `server/` for `radix-ui` |
| `@hookform/resolvers`, `react-hook-form` | Zero matches |
| `class-variance-authority` | Zero matches |
| `date-fns` | Zero matches |

**Keep despite depcheck noise:** `@aws-sdk/client-s3`, `ioredis`, `multer`, `pdfkit`, `recharts`, Radix/forms **if you plan near-term UI work** → then move those to NEEDS MY DECISION “keep unused for now”.

`knip` via `npx` failed (`ECOMPROMISED` npm cache) — not used as proof.

---

## 9. NEEDS MY DECISION

| Item | Question |
|------|----------|
| `docs/exports/*.pdf` + `*.html` (tracked) | Keep generated partner PDFs in git, move to `docs/archive/`, or delete and regenerate via scripts? |
| Partner PDFs in `docs/` (`AfyaX_IOUX_*.pdf`) | Same |
| `docs/IOUX_UIUX_*`, `docs/IOUX_SYSTEM_DOSSIER.md`, `docs/UZIMA_ARCH_001.md` | Keep as long-form design/architecture, or fold then delete? |
| AfyaX partner docs (`AFYAX_*.md`, `GITHUKU_*`, `DEPLOY_AFYAX_UAT`, `DEMO_*`, `HANDOVER.md`) | Keep for partner handoff, or archive outside repo? |
| `docs/afix-buyer-api.postman_collection.json` | Keep? |
| Orphan scripts (no package.json script): `export-md-pdf.ts`, `export-partner-handbook-pdf.ts`, `export-ioux-logos.mjs`, `sample-upload.mjs`, `smoke-live-check.ts`, `smoke-plant-otp.ts`, `smoke-spv-offer-scenarios.ts` | Keep as hand-run tools, wire into package.json, or delete? |
| `scripts/smoke-tenant-isolation.ts` | Thin re-export of `security-cross-tenant.ts`; keep alias or delete file (script name `smoke:tenant-isolation` already points at cross-tenant)? |
| Root `social-preview.png` / `.jpg` | Keep as OG source for `optimize:og`, or move under `docs/brand/` / `public/`? |
| `public/og-image-bg.png` (~2 MB) | Keep for `compose:og`? |
| `public/logos/*.pdf` + jpg duplicates of SVG marks | Keep print assets? |
| Unused npm deps in §8 | Remove in this cleanup or leave for a later PR? |
| `SECURITY_MASTER_PROMPT.md` | Delete from product repo or keep for security audits? |
| Empty dirs `src/data/`, `server/data/` | Remove empty folders? |
| Local hold `CPF-local-hold` (ci.yml, inspect/repair scripts, tmp invoices) | Permanently discard, or cherry-pick any script back into `scripts/`? |
| Start Docker + re-run API health / `smoke:full-matrix` as extra baseline before execute? | Yes/no (matrix writes DB) |

---

## 10. Before → after folder tree

**Before (simplified)**

```
/ README, SECURITY_MASTER_PROMPT, many .env* local, logs
  docs/   ~50+ md + pdf + exports/
  src/    pages/{admin,buyer,supplier,spv,marketing,shared} components/ …
  server/ routes services db middleware templates …
  scripts/ many smoke + export + ops
  public/ auth-* duplicates + images + logos
  supabase/ migrations functions
```

**After (proposed)**

```
/ README, CONTRIBUTING, CLEANUP_PLAN(deleted at end), .env.example, .env.production.example
  docs/   architecture, deployment, partner-api, simplypay, secrets, e2e/, openapi, (optional archive/)
  src/    unchanged structure
  server/ unchanged structure
  scripts/ smoke + db ops + documented hand tools only
  public/ only referenced static assets
  supabase/ unchanged (migrations untouched)
```

---

## 11. Execution batches (after APPROVED)

| # | Batch | Risk | Baseline after? |
|---|-------|------|-----------------|
| 1 | `.gitignore` tweaks; untrack junk if any tracked; delete local-only guidance in plan only | low | yes |
| 2 | Delete confirmed-dead **public/src auth duplicate images** (§4) | low | yes |
| 3 | Harvest + consolidate docs into README/`docs/*`; delete superseded md in §4 (not NEEDS DECISION) | medium | yes |
| 4 | SQL: **no migration changes**; only relocate non-migration SQL if any scratch found (none identified for delete) | low | yes |
| 5 | Folder moves: only if you approve exports/archive or script regrouping | medium | yes |
| 6 | In-file unused imports only where batch 2–5 created them | low | yes |
| 7 | Existing formatter only if project has one (**none found** — skip; do not introduce Prettier/ESLint) | — | — |
| 8 | Phase 4: README, `.env.example` completeness, CONTRIBUTING, `.gitignore` | low | yes |
| 9 | Phase 5: temp clone README test; final baseline compare; delete `CLEANUP_PLAN.md` | low | yes |

**Dependency removals:** separate optional batch **only if** you approve §8.

---

## Stop

No further code or doc changes until you reply **APPROVED** (optionally with exceptions, e.g. “keep all AfyaX docs”, “do not remove Radix”, “delete exports”).
