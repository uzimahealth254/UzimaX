# IOUX System Dossier

**Product:** IOU Exchange (IOUX), ioux.africa  
**Client / IP owner:** Uzima Exchange Limited (UzimaX)  
**Codebase audited:** `c:\Users\Admin\Downloads\CPF` (repo `uzimahealth254/UzimaX`)  
**Audit date:** 24 September 2026  
**Method:** Read-only traversal of routes, design tokens, schema, services, screens, and docs. Blueprints in Section J are **derived from code only** (no live 1440×900 screenshots captured in this audit).  
**Seed/org labels:** Demo seed uses anonymous labels (`Insurance A`, `Supplier 1`, `Pharmacy 1`). No real KRA PINs or personal IDs are copied here.

---

## Section A. Stack and architecture snapshot

### Frontend

| Item | Evidence |
|------|----------|
| Framework | React 18.3.1 (`package.json:64-65`) |
| Language | TypeScript 5.6.3 (`package.json:103`) |
| Build | Vite 6.0.5 (`package.json:104`, `vite.config.ts`) |
| Router | `react-router-dom` 6.28.1 (`src/App.tsx:1`) |
| Node | `>=20` (`package.json:6-8`) |
| App type | Single SPA: marketing site + four role portals + Express API in one repo (`README.md:1-17`) |

### UI / styling

| Item | Evidence |
|------|----------|
| Component primitives | Radix UI (avatar, checkbox, dialog, dropdown, label, select, separator, slot, tabs, tooltip) (`package.json:61-69`) — **INFERRED:** shadcn-style wrappers not present as a `components/ui` kit; portals use custom CSS classes in `src/index.css` |
| Styling | Tailwind CSS 3.4.17 + `tailwindcss-animate` (`tailwind.config.ts`, `src/index.css:4-6`) |
| Toasts | `sonner` (`src/App.tsx:4`) |
| Icons | `lucide-react` 0.468.0 (`src/components/layout/PortalLayout.tsx:9-16`) |
| Charts | `recharts` 2.15.0 — **only** `src/pages/admin/AnalyticsPage.tsx:6` |
| Tables | Custom `DataTable` (`src/components/shared/DataTable.tsx`) — no AG Grid / TanStack Table |
| Forms | Mix of native `<form>` + `react-hook-form` / `@hookform/resolvers` in `package.json` — **INFERRED:** most portal screens use controlled `useState` forms, not RHF |
| Validation | Zod on API (`server/routes/api.ts` `validate(...)`); client toast/HTML `required` |
| State | React context (`AuthContext`, `NotificationContext`) + TanStack Query 5.90.2 (`src/hooks/usePlatformData.ts:2`) |
| Data fetching | Axios (`src/lib/apiClient.ts`) against `/api/v1` |

### Auth

- **Method:** Email + password JWT. Access token 15 minutes HS256 (`server/middleware/auth.ts:38-40`). Refresh cookie `uzima_rt` (internal name). Forgot/reset via OTP (`server/routes/api.ts:249-265`).
- **OTP:** Maker-checker confirms (opt-in, verification, offer accept, consent) via bcrypt-hashed 6-digit codes (`server/services/otp.ts`).
- **No SSO / magic link / OAuth found** in routes. **NOT FOUND.**
- **Self-signup:** **NOT FOUND.** Invite-only (`src/pages/AuthPage.tsx:157`).

### Backend

| Item | Evidence |
|------|----------|
| Runtime | Express 5.2.1 (`server/index.ts`, `package.json:81`) |
| ORM | Drizzle ORM + `postgres` driver (`server/db/client.ts`) |
| Database | PostgreSQL 15 (`docker-compose.yml:2-11`) |
| Cache / rate-limit | Redis / ioredis (`server/middleware/rateLimit.ts`, `REDIS_URL`) |
| File storage | Local `STORAGE_LOCAL_PATH` or S3 (`server/services/storage.ts`, `.env.example:24-30`) |
| Serverless | Supabase Edge Function example `supabase/functions` for AfyaX payment webhook — optional; primary API is Express |
| Queues / cron | **NOT FOUND** as a job runner in-app. Outbound webhooks retry inline (3 attempts) (`server/services/platformWebhooks.ts:245-280`) |
| Health | `GET /api/v1/health` (`render.yaml:8`) |

### Hosting

- `render.yaml`: services `uzima-api`, `uzima-portal`, Redis `uzima-redis`.
- README production hosts: `www.ioux.africa`, `app.ioux.africa`, `api.ioux.africa` (`README.md:22-30`).
- Temporary combined host still in OG tags: `https://uzimax.onrender.com/` (`index.html:21`).

### Messaging / payments

| Channel | Status | Evidence |
|---------|--------|----------|
| Email | LIVE when `EMAIL_PROVIDER=resend` or SMTP; stub otherwise | `server/services/email.ts`, `.env.example:32-42` |
| SMS | Default `stub`; optional Africa's Talking | `server/services/sms.ts`, `.env.example:44-49` |
| Wallet | SIMULATED, gated `ENABLE_SIMULATED_WALLET` / `VITE_ENABLE_WALLET` (prod false) | `src/pages/shared/WalletPage.tsx:39`, `README.md:43-46` |
| Bank rails | **NOT FOUND** as executed payments. Standing-order fields are references only (`server/db/schema.ts:114-117`) |
| AfyaX | LIVE partner API + purchase webhook at `iou.disbursed` | `server/services/afyaxWebhookAdapter.ts:1-7` |

### Environment variable NAMES (no values)

From `.env.example` and `render.yaml`:  
`NODE_ENV`, `PORT`, `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `DEMO_PASSWORD`, `ALLOW_DEMO_OTP`, `ALLOW_BODY_REFRESH`, `ENABLE_SIMULATED_WALLET`, `COOKIE_SECURE`, `CORS_ORIGINS`, `ALLOW_PROD_SEED`, `STORAGE_LOCAL_PATH`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET`, `S3_REGION`, `EMAIL_PROVIDER`, `RESEND_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `PORTAL_URL`, `SUPPORT_EMAIL`, `SITE_URL`, `SMS_PROVIDER`, `AT_API_KEY`, `AT_USERNAME`, `AT_SENDER_ID`, `REDIS_URL`, `RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_MAX`, `LOGIN_LOCKOUT_THRESHOLD`, `LOGIN_LOCKOUT_MS`, `AFYAX_WEBHOOK_SECRET`, `IOUX_WEBHOOK_SECRET`, `AFYAX_SANDBOX_BASE_URL`, `AFYAX_PRODUCTION_BASE_URL`, `AFYAX_SANDBOX_PURCHASE_URL`, `AFYAX_PRODUCTION_PURCHASE_URL`, `AFYAX_SANDBOX_LIFECYCLE_URL`, `AFYAX_DEFAULT_PAYMENT_METHOD`, `AFYAX_ACTIVE_ENV`, `AFYAX_PLATFORM_NAME`, `AFYAX_PLATFORM_ORG_ID`, `AFYAX_PLATFORM_PARTY_ID`, `AFYAX_PLATFORM_API_KEY`, `IOUX_API_BASE_URL`, `VITE_API_URL`, `VITE_SHOW_DEMO`, `VITE_ENABLE_WALLET`, `VITE_ENABLE_ENGINE`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `NODE_VERSION`.

### Repo tree (depth 3, ignore node_modules/.git)

```
CPF/
  src/{App.tsx,main.tsx,index.css,types,lib,hooks,contexts,assets,styles}
  src/components/{brand,layout,marketing,shared}
  src/pages/{admin,buyer,marketing,shared,spv,supplier}
  server/{index.ts,db,lib,middleware,routes,services,__tests__}
  docs/  scripts/  supabase/  public/  docker-compose.yml  render.yaml
  package.json  tailwind.config.ts  vite.config.ts  drizzle.config.ts
```

Monorepo: **No.** Single package `iou-exchange` (`package.json:2`).

### Architecture diagram

```mermaid
flowchart LR
  subgraph clients [Clients]
    MKT[Marketing SPA]
    SUP[Supplier portal]
    BUY[Buyer portal]
    SPV[SPV portal]
    ADM[Admin portal]
    AFX[AfyaX / partner]
  end
  subgraph app [IOUX Express plus SPA]
    API["/api/v1"]
    SPA[Vite dist]
  end
  subgraph data [Data]
    PG[(Postgres)]
    RD[(Redis)]
    ST[Local disk or S3]
  end
  subgraph ext [External]
    RS[Resend or SMTP]
    AT[AfricaTalking SMS optional]
    AFXWH[AfyaX /iou/purchase]
    BANK[Banks NOT executed]
  end
  MKT --> SPA
  SUP --> API
  BUY --> API
  SPV --> API
  ADM --> API
  AFX -->|API key parties invoices payments| API
  API --> PG
  API --> RD
  API --> ST
  API --> RS
  API --> AT
  API -->|iou.disbursed purchase webhook| AFXWH
  BANK -.->|standing order refs only| PG
```

---

## Section B. Business model to code mapping

### B1. Flow table (8 flows)

| # | Flow | Implemented | Screens | Key files / endpoints | Status | Notes |
|---|------|-------------|---------|----------------------|--------|-------|
| 1 | Sells Notes SPV → Note Investors | N | **NOT FOUND** investor portal | `packages.nseReference` (`server/db/schema.ts:276`) | PLANNED | Packaging status `placed` is a listing-readiness flag, not a note sale |
| 2 | Note investors fund SPV | N | **NOT FOUND** | **NOT FOUND** subscription/allocation | PLANNED | |
| 3 | IOUX origination, admin, servicing for SPV | Y | Admin programmes/fees/workflow; SPV registry | `server/services/core.ts`, `/admin/*` | LIVE | Operator is `admin` + `orgType=platform` |
| 4 | Sell receivables (provider → SPV) | Y / partial | Supplier opt-in, buyer post, SPV offers | `respondToOptIn`, `createAssignment`, `/opt-ins/:id/respond` | LIVE | Seller is **supplier**, not a dedicated “healthcare provider” role |
| 5 | Disburse discounted amount SPV → provider | Partial | Escrow page | `POST /escrow/:id/release` (`server/routes/api.ts:1308`) | LIVE workflow / SIMULATED cash | UI: `Mark disbursed (simulated)` (`src/pages/spv/EscrowPage.tsx:44`) |
| 6 | Insurer settles gross to SPV | Partial | Escrow collect; AfyaX `payment-update` | `POST /escrow/:id/collect`, `POST /webhooks/payment-update` | LIVE records | Buyer (often seeded as Insurance A/B) is obligor; no insurer-specific role |
| 7 | Fees SPV → IOUX | Y | Admin Fees | `calculateAssignmentFees` (`server/services/core.ts:305-324`) | LIVE ledger | Accrued on assignment; not a bank transfer |
| 8 | SPV services Notes coupon/principal | N | **NOT FOUND** | **NOT FOUND** coupon schedule | PLANNED | |

### B2. Mechanics table

| # | Mechanic | Implemented | Where | Status | Notes |
|---|----------|-------------|-------|--------|-------|
| 1 | Provider submits approved claim due 60–120 days | Partial | Buyer Post IOU; supplier post; API | LIVE | Tenor is `dueDate - issueDate` (`server/lib/pricing.ts:26-29`). Programmes cap `maxTenorDays` (seed 60–180, insurance programmes 90–120) (`server/db/seed.ts:183-206`). **Not** a claim object |
| 2 | IOUX purchases at discount, funds immediately via SPV | Partial | Assignment + escrow release | LIVE assignment / SIMULATED funding | Discount via `priceReceivable` or offer bps. Immediate funding is recorded escrow, not a rail |
| 3 | SPV capitalised by Notes, ring-fenced | Partial | Separate `orgType=spv`, own `wallets` row | SIMULATED wallet | Seed SPV wallet `85000000` KES (`server/db/seed.ts:170`). No bankruptcy-remote legal module |
| 4 | At maturity insurer pays gross to SPV | Partial | Escrow `collection_from_buyer`; payment_updates | LIVE records | |
| 5 | Discount funds coupon + IOUX margin | Partial | Discount = face − purchasePrice; fees bps | LIVE calc | **No coupon** to note investors |

Worked tenor: programme `Insurance A Approved Payables` `maxTenorDays: 120`, `discountBandMinBps: 350`, `discountBandMaxBps: 650` (`server/db/seed.ts:185-187`).

### B3. Receivable type reality check

- **What is modelled:** Combination of **generic invoices/IOUs** with healthcare-flavoured seed orgs (Insurance, Pharmacy, Hospital, Wholesaler) (`server/db/seed.ts`) **and** **AfyaX pharmacy trade IOUs** via `origin: api_upload` + `sourcePlatformOrgId` (`server/db/schema.ts:84-89`).
- **Healthcare provider → insurer claims as a first-class type:** **NOT FOUND.** No `claims` table. Metadata description may say “Approved payable” (`server/db/seed.ts:243`).
- **Insurer representation:** `organisations.orgType = 'buyer'` acting as **obligor**. Seed names `Insurance A` / `Insurance B` (`server/db/seed.ts`). UI label: **Buyer**.
- **Approved claim:** **NOT FOUND** as status. Closest: checkbox copy “I confirm this is an approved, undisputed payable…” (`src/pages/buyer/PostIOUPage.tsx:229-230`) and `commitmentToPay` boolean (`server/db/schema.ts:109-113`).

### B4. Domain glossary

| Term in code | UI label | Meaning | File |
|--------------|----------|---------|------|
| `supplier` / `orgType: supplier` | Supplier | Originator/seller of receivable | `src/types/index.ts:1` |
| `buyer` / `buyerOrgId` | Buyer | Obligor / payable party (may be insurer in seed) | `src/types/index.ts:1` |
| `spv` | SPV portal | Purchaser / warehouse of receivables | `PortalLayout.tsx:99` |
| `admin` / `orgType: platform` | Admin portal | IOUX operator | `PortalLayout.tsx:100` |
| `originatorId` | **NOT FOUND** as UI word | Org that created the invoice | `schema.ts:85` |
| obligor | **NOT FOUND** as string in UI types | **INFERRED:** buyer | |
| seller | **NOT FOUND** | **INFERRED:** supplier | |
| provider | **NOT FOUND** as role | Marketing “healthcare” only in old docs | |
| insurer | Seed org names only | Buyer org | `seed.ts` |
| payer | **NOT FOUND** as role | | |
| investor / noteholder | **NOT FOUND** | | |
| `packages` / `nseReference` | Packaging & Listing | Pool toward listing readiness | `schema.ts:267-276` |
| note / series / tranche | **NOT FOUND** | | |
| trustee | **NOT FOUND** | | |
| settlement agent | Copy: “settlement partner” | Not a login role | `EscrowPage.tsx:75-80` |
| `signatories` `capacity` maker/checker/both | Signatories | OTP checkers | `schema.ts:59-65` |
| `iouRegistryId` | IOU ID | `IOU-KE-{YYYY}-{SEQ5}-{CHK}` | `src/lib/iouId.ts:2-4` |
| `invoices` | Invoice / IOU | Core receivable | `schema.ts:81` |
| claim | **NOT FOUND** entity | | |
| receivable | Marketing + SPV copy | Same as invoice | `HowItWorks.tsx:27` |
| discount / `discountRateBps` | Discount | Percent or bps off face | `pricing.ts:32-61` |
| haircut | **NOT FOUND** | | |
| advance rate | **NOT FOUND** | | |
| coupon | **NOT FOUND** | | |
| tenor / `tenorDays` | Tenor | Calendar days issue→due | `pricing.ts:26-29` |
| maturity | Status `matured` | Invoice past due path | `types/index.ts:15` |
| `bankStandingOrderRef` | Bank standing-order reference | External ref, not executed | `PostIOUPage.tsx:183-188` |
| `commitmentToPay` | Commitment checkbox | Obligor ack | `schema.ts:109` |
| `wallets` | Ledger (simulated) | Per-org balance | `WalletPage.tsx:39` |
| `wallet_transactions` | Ledger txs | credit/debit | `schema.ts:224` |
| `escrowLegs` | Escrow settlement | Workflow legs | `EscrowPage.tsx:74` |

---

## Section C. Roles and portals

Code roles enum: `'supplier' | 'buyer' | 'spv' | 'admin'` (`src/types/index.ts:1`). DB `users.role` same plus org types `buyer | supplier | spv | platform` (`server/db/schema.ts:10,24`).

Guards: `ProtectedRoute` exact role (`src/components/ProtectedRoute.tsx:10-25`); API `authorize(...)` (`server/middleware/auth.ts` + route wrappers).

**Operator/Admin** — LIVE  
- Onboarding: `ADMIN_EMAIL`/`create-admin` or `/admin/users/invite`. KYC: org documents upload.  
- Nav order (`PortalLayout.tsx:78-91`): Dashboard `LayoutDashboard`; All Invoices `FileText`; Programmes `Briefcase`; Fees `Percent`; Reconciliation `Activity`; Escrow `Wallet`; Users & Orgs `Users`; Integrations `Plug`; Workflow `Activity`; Analytics `BarChart3`; then footer **Settings** `Settings` (profile).  
- Verbs: invite, configure programmes/fees/integrations, reconcile, view all invoices, retry webhooks, analytics.

**Originator / Healthcare Provider** — mapped to **Supplier**. LIVE. No separate provider role.  
- Nav (`PortalLayout.tsx:42-52`): Dashboard; Opt-in Inbox `HandCoins`; Post Invoice `FilePlus`; My Invoices `FileText`; Payments `Receipt`; Documents `FolderOpen`; optional Ledger `Wallet`; Profile `User`; footer Settings.  
- Verbs: post invoice, opt-in/sell, accept/decline offers, upload docs, view payments.

**Obligor / Insurer** — mapped to **Buyer**. LIVE.  
- Nav (`PortalLayout.tsx:53-64`): Dashboard; Post IOU `FilePlus`; Verification `ClipboardCheck`; Invoice Register `ShoppingCart`; Consent `ClipboardCheck`; Payments `Calendar`; Documents `FolderOpen`; optional Ledger; Profile.  
- Verbs: post IOU, verify supplier invoices, OTP-sign consent, view schedule.

**Investor / Noteholder** — **NOT FOUND** as role.

**Trustee** — **NOT FOUND**.

**Settlement Agent** — **NOT FOUND** as role. SPV/admin record escrow.

**Signatory** — not a login role; `signatories.capacity` + `users.isSignatory`. LIVE OTP path.

**API partner (AfyaX)** — LIVE API key (`apiKeyAuth`). No portal of its own; Admin Integrations.

**Public visitor** — LIVE marketing routes `/`, `/about`, `/solutions`, `/portals`, `/resources`, `/privacy`, `/terms`.

Sidebar chrome: width `w-[15.5rem] xl:w-64` (~248–256px), bg `#0E1F1A`, active `#D3F36B` / `#0E1F1A` (`PortalLayout.tsx:218-219`, `index.css:386-390`). **No top bar on desktop**; page titles live in `.page-hero` inside content (`PageHeader.tsx`). Mobile: top bar `glass-nav` + bottom tab (first 4 items + More).

---

## Section D. Complete functionality inventory

| Feature | What it does | Role(s) | Route / screen | Key files | Status |
|---------|--------------|---------|----------------|-----------|--------|
| Marketing home | Hero + 4-step flow + 3 roles | Public | `/` | `src/pages/HomePage.tsx` | LIVE (static) |
| About / Solutions / Portals / Resources / Privacy / Terms | Marketing | Public | `/about` etc. | `src/pages/marketing/*` | LIVE (static) |
| Login / logout / refresh | JWT session | All | `/login` | `AuthPage.tsx`, `/auth/login` | LIVE |
| Forgot / reset password | Email/OTP reset | All | `/login` modes | `api.ts:249-265` | LIVE |
| Demo OTP hint | Shows `demoHint` | Dev | Auth + consent | `ALLOW_DEMO_OTP`, `VITE_SHOW_DEMO` | SIMULATED (non-prod) |
| Invite users | Temp password email | Admin | `/admin/users` | `POST /admin/users/invite` | LIVE |
| Org create/patch | KYB shell | Admin | Users page | `POST /organisations` | LIVE |
| Document upload | KYC file store | All org users | `/…/documents` | `POST /documents/upload` | LIVE |
| `uzimaPartyId` | Unique party IDs | API | `/parties` | `integrationParties.ts` | LIVE |
| Buyer post IOU | Path A origination | Buyer | `/buyer/post-iou` | `POST /invoices` | LIVE |
| Supplier post invoice | Path B | Supplier | `/supplier/post-invoice` | `POST /invoices` | LIVE |
| API / AfyaX intake | Path C | Partner | `POST /external/invoices`, `POST /ious` | `api.ts:564-667` | LIVE |
| Bulk CSV/Excel origination | — | — | — | **NOT FOUND** | NOT FOUND |
| Supplier opt-in | Accept/decline sell | Supplier | `/supplier/opt-in` | `/opt-ins/:id/respond` | LIVE |
| Buyer verification | Accept/reject listed invoice | Buyer | `/buyer/verification` | `/buyer-verifications/:id/respond` | LIVE |
| Pricing quote | Discount recommendation | SPV/API | Offers + `POST /pricing/quote` | `server/lib/pricing.ts` | LIVE |
| Offers | SPV bid on IOUs | SPV, supplier | `/spv/offers` | `POST /offers` | LIVE |
| Marketplace public | — | — | — | **NOT FOUND** (SPV-only available list) | NOT FOUND |
| Assignment | Legal assignment record | System | Assignments | `createAssignment` | LIVE |
| Consent OTP sign | Obligor consent | Buyer | `/buyer/consent` | `/consents/:id/confirm-sign` | LIVE |
| Escrow disbursement/collection | Record settlement | SPV, admin | `/spv/escrow`, `/admin/escrow` | `/escrow/:id/release\|collect` | LIVE records / SIMULATED cash |
| Wallet deposit/withdraw | Simulated balances | Feature-flag | `/…/wallet` | `/wallets/me/*` | SIMULATED / hidden in prod |
| Packaging | Pool assignments | SPV | `/spv/packaging` | `POST /packages` | LIVE |
| NSE listing execution | — | — | `nseReference` field only | schema | STUB/PLANNED |
| Note issuance / investor subscription / portfolio / statements | — | — | — | **NOT FOUND** | NOT FOUND |
| Programmes | Exposure/tenor/discount bands | Admin | `/admin/programs` | `/programmes` | LIVE |
| Fees engine | bps + flat | Admin | `/admin/fees` | `fee_configurations` | LIVE |
| Payment updates | Partner-reported paydowns | All (read) | Payments pages | `POST /webhooks/payment-update` | LIVE |
| Reconciliation | Date-window report + CSV | Admin | `/admin/reconciliation` | `/admin/reconciliation` | LIVE |
| PDF purchase note / receipt | Generated PDFs | Assignment path | Documents | `server/services/pdf.ts` | LIVE |
| Term sheets / note certificates | — | — | — | **NOT FOUND** | NOT FOUND |
| Notifications in-app | Bell + list | All | Layout | `/notifications` | LIVE |
| Email templates | Invite, OTP, lifecycle | System | — | `server/services/email.ts` | LIVE/stub by provider |
| SMS | OTP/alerts | System | — | `sms.ts` | STUB default |
| Dashboards | Role KPIs | All roles | `/`, `/buyer`, `/spv`, `/admin` | `*Dashboard.tsx` | LIVE |
| Analytics charts | Volume/pipeline | Admin | `/admin/analytics` | Recharts | LIVE |
| CSV export | Invoices/audit/recon | Admin/SPV | Various | `src/lib/exportUtils.ts` | LIVE |
| Audit log | HTTP + domain events | Admin | `/admin/workflow` | `audit_log` | LIVE |
| ABS 2007 / CMA / NSE compliance module | Copy/docs only | — | Privacy/terms; `cma_letter` mock doc | seed | PLANNED |
| Integrations admin | AfyaX URLs/secrets | Admin | `/admin/integrations` | `/admin/integrations` | LIVE |
| API keys | Partner keys | Buyer, admin | Profile developer tab | `/api-keys` | LIVE |
| Idle warning | Session UX | All | Modal | `IdleWarningModal.tsx` | LIVE |
| Password change gate | Force reset | All | Overlay | `PasswordChangeGate.tsx` | LIVE |
| Backend Engine page | Feature flag | SPV | `/spv/engine` | `VITE_ENABLE_ENGINE` | STUB/hidden |
| Auth rocket animation | Login flourish | Public | `/login` | `index.css:676+` | LIVE cosmetic |

---

## Section E. Core workflows and state machines

### Invoice / IOU states (exact strings)

From `src/types/index.ts:3-20` and `VALID` in `server/services/core.ts:30-49`:

`draft`, `listed`, `awaiting_opt_in`, `awaiting_buyer_verification`, `verified`, `offer_received`, `offer_accepted`, `pending_settlement`, `assigned`, `packaged`, `disbursed`, `matured`, `settled`, `defaulted`, `opt_in_declined`, `buyer_rejected`, `cancelled`.

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> awaiting_opt_in: buyer_posted
  draft --> awaiting_buyer_verification: supplier_listed
  draft --> listed: list
  awaiting_opt_in --> pending_settlement: opt_in_accept_assignment
  awaiting_opt_in --> opt_in_declined: decline
  awaiting_buyer_verification --> verified: buyer_accept
  awaiting_buyer_verification --> buyer_rejected: reject
  listed --> offer_received: SPV_offer
  verified --> offer_received: SPV_offer
  verified --> pending_settlement: assignment
  offer_received --> offer_accepted: supplier_accept
  offer_accepted --> pending_settlement: assignment
  pending_settlement --> disbursed: escrow_release
  assigned --> packaged: package
  assigned --> disbursed: escrow
  disbursed --> matured: time
  disbursed --> settled: collection
  matured --> settled: collect
  matured --> defaulted: default
```

**Side effects on opt-in accept:** opt_in accepted; `createAssignment`; invoice `pending_settlement`; escrow legs; fees; notifications; optional purchase-note PDF; webhook `iou.status_changed` (lifecycle URL often unset). (`server/services/core.ts:534-417`)

### Opt-in: `pending | accepted | declined` (`types/index.ts:27`)

### Buyer verification: `pending` + accept/reject (`schema.ts:166`)

### Offers: `pending | accepted | rejected | expired | withdrawn` (`types/index.ts:24`)

### Consents: `pending | signed | rejected` (`types/index.ts:25`)

### Packages: `draft | structured | listed | placed` (`types/index.ts:26`)

### Escrow: `pending | released | collected | failed` (`types/index.ts:29`); DB `legType` includes `disbursement_to_supplier`, `collection_from_buyer`, `fee_to_platform`, `payout_to_spv` (`core.ts` insert). Frontend `EscrowLegType` only `'disbursement' | 'collection'` (`types/index.ts:28`) — **UX inconsistency**.

### Programmes: `active | paused | closed`

### Party onboarding: invite → `mustChangePassword` → documents. No multi-step KYC state machine beyond org `status` `active | suspended | pending`.

### Note / investor subscription: **NOT FOUND**.

### End-to-end sequence (Path A + disbursement)

```mermaid
sequenceDiagram
  participant B as Buyer portal
  participant API as POST /invoices
  participant S as Supplier opt-in
  participant C as createAssignment
  participant E as POST /escrow/:id/release
  participant W as emitPlatformWebhook iou.disbursed
  participant A as AfyaX /iou/purchase
  B->>API: postBuyerIOU commitmentToPay
  API-->>S: opt_ins pending awaiting_opt_in
  S->>S: POST /opt-ins/:id/request-otp
  S->>S: POST /opt-ins/:id/respond accept otp
  S->>C: respondToOptIn
  C-->>C: pending_settlement plus escrow legs
  Note over E: SIMULATED cash Mark disbursed simulated
  E->>W: transition disbursed
  W->>A: purchase payload if URL configured
```

Investor coupon step: **NOT FOUND** / would be SIMULATED if shown.

---

## Section F. Data model and calculations

### Entities (Postgres / Drizzle) — `server/db/schema.ts`

| Table | Key fields |
|-------|------------|
| organisations | id uuid PK, name, registrationNo, orgType, afyaxId unique, uzimaPartyId unique, status, metadata jsonb |
| users | email unique, passwordHash, fullName, role, orgId, afyaxUserId, phone, isSignatory, mustChangePassword, status |
| api_keys | orgId, keyHash, keyPrefix, scopes[], isActive |
| refresh_tokens | userId, tokenHash, expiresAt |
| signatories | userId, orgId, roleTitle, capacity, isActive |
| org_documents | orgId, docType, fileUrl |
| invoices | iouRegistryId unique, origin, originatorId, buyerOrgId, supplierOrgId, sourcePlatformOrgId, invoiceNumber, poReference, faceValue numeric(15,2), currency default KES, issueDate, dueDate, listedAmount, listingStatus, discountRateBps, status, commitmentToPay, commitmentAck*, bankStandingOrder*, metadata |
| installment_schedules | invoiceId, installmentNo, dueDate, amount, status |
| invoice_status_history | fromStatus, toStatus, changedBy, reason |
| opt_ins | invoiceId, supplierOrgId, status |
| buyer_verifications | invoiceId, buyerOrgId, status, rejectReason |
| purchase_offers | invoiceId, spvOrgId, discountRateBps, tenorDays, purchasePrice, faceValue, status |
| assignment_consents | invoiceId, buyerOrgId, spvOrgId, signatoryId, otpVerified, signatureHash |
| assignments | invoiceId, offerId, consentId, spv/supplier/buyer org, assignmentType, purchasePrice, faceValue, status |
| wallets | orgId unique, balance, currency |
| wallet_transactions | walletId, type credit\|debit, amount |
| escrow_legs | assignmentId, legType, amount, status |
| fee_configurations | feeType, rateBps, flatAmount, appliesTo, isActive |
| fee_ledger | assignmentId, amount, status |
| packages / package_items | packageRef, status, totals, nseReference |
| programmes | name, buyerOrgId, maxExposure, buyerSublimit, maxTenorDays, discountBand* bps, status |
| payment_updates | invoiceId, source, amountPaid, outstandingBalance, nextDueDate, afyaxReference |
| notifications | userId, type, title, body, isRead |
| audit_log | actor*, action, resourceType, details jsonb, ipAddress |
| otp_codes | userId, purpose, codeHash, expiresAt, consumedAt |
| platform_integrations | URLs, webhookFormat, enabledEvents[], secrets |
| webhook_deliveries | eventType, targetUrl, status, attempts |
| email_send_log | toEmail, template, status, provider |

```mermaid
erDiagram
  organisations ||--o{ users : has
  organisations ||--o{ invoices_as_buyer : buyer
  organisations ||--o{ invoices_as_supplier : supplier
  invoices ||--o{ opt_ins : has
  invoices ||--o{ buyer_verifications : has
  invoices ||--o{ purchase_offers : has
  invoices ||--o{ assignments : has
  assignments ||--o{ escrow_legs : has
  assignments ||--o{ fee_ledger : has
  packages ||--o{ package_items : contains
  organisations ||--o| wallets : has
```

### Calculations

**Tenor (calendar days, min 1):**  
`Math.round((due − issue) / 86400000)` — `server/lib/pricing.ts:26-29`. No Actual/360 convention documented.

**Recommended discount %:**  
`round((baseRate + (tenorDays/30)*tenorSpreadPer30d) * 100) / 100`  
defaults `baseRate=4`, `tenorSpreadPer30d=0.35` (`pricing.ts:32-36`).  
Clamped to programme `discountMin/Max` when band provided.

**Offer price:** `Math.round(faceValue * (1 − recommended/100))` (`pricing.ts:45`).  
**Margin:** `faceValue − offerPrice`.

Worked example (seed Path A first invoice face `1_200_000`, due 45 days — `seed.ts:231-237`):  
`4 + (45/30)*0.35 = 5.525 → 5.53%`  
offerPrice = `round(1200000 * (1-0.0553)) = 1,133,640` KES  
margin = `66,360` KES  
bps = `553`.  
Insurance A band 3.50–6.50% → within band.

**Assignment purchase price:** `Math.round(face * (1 − bps/10000))` (`core.ts:380-381`) using listed amount if set.

**Fees (`calculateAssignmentFees`):** skip `per_payment_pct`; `flat_fee` uses `flatAmount`; else `round(face * rateBps/10000)`; extra flat if present (`core.ts:305-323`).  
Seed: 50bps + 25bps + KES 500 (`seed.ts:175-179`).  
On 1,200,000: `6000 + 3000 + 500 = 9,500`.  
`supplierNet = purchasePrice − round(fees.total / 2)` (`core.ts:383`).

**Currency:** default `KES` (`schema.ts:93`). `formatCurrency` uses `en-KE` / KES 0 fraction digits (`src/lib/utils.ts:8-15`). Multi-currency field exists; Post IOU currency input is **readOnly KES** (`PostIOUPage.tsx:157-158`).

**Rounding:** `Math.round` to whole KES on prices/fees.

**Yield / coupon / investor return / penalties:** **NOT FOUND**.

---

## Section G. Integrations and API surface

Base prefix `/api/v1` (`server/index.ts`). Auth: Bearer JWT cookie/header or `x-api-key` / `Bearer uzima_*`.

| Method | Path | Purpose | Auth | Status |
|--------|------|---------|------|--------|
| GET | `/health` | Liveness | none | LIVE |
| POST | `/auth/login` | `{email,password}` → tokens | none | LIVE |
| POST | `/auth/refresh` | Cookie refresh | cookie | LIVE |
| POST | `/auth/logout` | Revoke | JWT | LIVE |
| GET | `/auth/me` | Current user | JWT | LIVE |
| POST | `/auth/change-password` | | JWT | LIVE |
| POST | `/auth/forgot-password` | `{email}` | none | LIVE |
| POST | `/auth/reset-password` | `{email,otp,newPassword}` | none | LIVE |
| POST | `/parties` | Upsert org | API key parties:write | LIVE |
| GET | `/parties/:uzimaPartyId` | Read party | API key | LIVE |
| POST | `/users` | Integration user | API key | LIVE |
| POST | `/invoices` | Portal create | JWT buyer/supplier | LIVE |
| POST | `/external/invoices` | Partner create | API key | LIVE |
| POST | `/ious` | Alias create | API key | LIVE |
| GET | `/invoices` | List | JWT | LIVE |
| GET | `/invoices/:id` | Detail + history | JWT | LIVE |
| GET | `/ious/:iouRegistryId` | Partner status | JWT or API key | LIVE |
| GET/POST | `/opt-ins` … `/respond` `/request-otp` | Opt-in | JWT | LIVE |
| GET/POST | `/buyer-verifications` … | Verify | JWT | LIVE |
| GET/POST | `/offers` … `/respond` | Offers | JWT | LIVE |
| GET/POST | `/consents` … `/confirm-sign` `/decline` | Consents | JWT | LIVE |
| GET | `/assignments` | List | JWT | LIVE |
| GET/POST | `/escrow` `/release` `/collect` | Escrow | JWT spv/admin | LIVE |
| GET/POST | `/wallets/me` deposit/withdraw | Simulated ledger | JWT | SIMULATED |
| GET/POST/PATCH | `/packages` | Packaging | JWT | LIVE |
| GET/POST/PATCH | `/programmes` | Facilities | JWT/admin write | LIVE |
| CRUD | `/fees` | Fee config | admin | LIVE |
| GET/POST | `/documents` upload/download | Files | JWT | LIVE |
| GET/POST/PATCH | `/signatories` | Signatories | JWT | LIVE |
| GET/POST | `/notifications` | In-app | JWT | LIVE |
| GET | `/organisations` | Directory | JWT | LIVE |
| POST/PATCH | `/organisations` | Admin orgs | admin | LIVE |
| GET | `/admin/audit` `/admin/users` `/admin/analytics` `/admin/reconciliation` `/admin/email-log` `/admin/integrations` `/admin/webhook-deliveries` `/admin/integration/activity` `/system/health` | Ops | admin | LIVE |
| POST | `/webhooks/payment-update` | AfyaX paydowns | API key HMAC | LIVE |
| POST | `/settlements/notify` | Settlement ping | JWT/API | LIVE |
| POST | `/pricing/quote` | Quote | JWT | LIVE |
| GET | `/payment-updates` `/payment-schedule` | Schedules | JWT | LIVE |
| GET/POST | `/api-keys` revoke | Keys | buyer/admin | LIVE |

Request/response shapes: Zod schemas inline in `server/routes/api.ts` (invoice: faceValue, dates, party IDs, commitmentToPay, supportingDocs). Full OpenAPI: `docs/openapi.yaml`.

**AfyaX:** parties, users, invoices, payment webhooks **LIVE**. Purchase outbound **LIVE** on `iou.disbursed` only (`afyaxWebhookAdapter.ts:79-82`). Lifecycle events skip if lifecycle URL null.

**Payments processor:** **NOT FOUND**.

**Banks:** standing-order **text fields only**.

**SMS:** stub unless AT env set.

**Email:** Resend/SMTP LIVE when keyed; stub otherwise.

---

## Section H. Design system (verbatim tokens)

**Default theme: light.** `darkMode: ['class']` in Tailwind (`tailwind.config.ts:5`) but portal/marketing hardcode light hex. **No dark portal theme implemented.**

### H1. Colour tokens

HSL `--*` from `src/index.css:9-43` converted to hex (approx + canonical brand hex used in UI).

| Token | Original | Hex | Used for |
|-------|----------|-----|----------|
| comment lime | `#D3F36B` | `#D3F36B` | Active nav, action chips, CTA lime buttons |
| comment forest | `#0E1F1A` | `#0E1F1A` | Sidebar, primary buttons, headings |
| comment gold | `#F0C419` | `#F0C419` | Accents, unread dot |
| `--background` | `140 20% 97%` | `#F4F8F5` | CSS var background |
| `--foreground` | `152 32% 9%` | `#0E1F1A` | Text |
| `--card` | `0 0% 100%` | `#FFFFFF` | Cards |
| `--primary` | `74 85% 69%` | `#D3F36B` | Tailwind primary (overridden on `button.bg-primary` to forest) |
| `--secondary` | `140 18% 93%` | `#E8F0EA` | Secondary surfaces |
| `--muted` | `140 14% 92%` | `#E6EDE8` | Muted fill |
| `--muted-foreground` | `152 12% 32%` | `#485C54` | Muted text (UI often `#5A6B7D`) |
| `--accent` / `--gold` / `--btn` | `48 88% 52%` | `#F0C419` | Gold |
| `--success` | `74 70% 42%` | `#8BB120` | Success var |
| `--destructive` | `4 72% 48%` | `#D23A32` | Errors |
| `--border` / `--input` | `140 14% 86%` | `#D4DDD6` | Borders |
| `--ring` | `74 85% 55%` | `#C4EC3A` | Focus ring |
| `--radius` | `0.75rem` | 12px | Base radius |
| `.portal-backdrop__veil` / `.app-ambient` | `#eef2ee` | `#EEF2EE` | Page wash |
| hardcoded muted | `#5A6B7D` | `#5A6B7D` | Captions, table headers |
| hover forest | `#1A3A2E` | `#1A3A2E` | Button hover |
| mint | `#F4FBE3` | `#F4FBE3` | Callouts, success chips |
| gold soft | `#FFF8E0` | `#FFF8E0` | Warning chips |
| lime hover | `#C5E85A` | `#C5E85A` | Lime button hover |
| sidebar text | `#E8F0EA` | `#E8F0EA` | Nav default |
| sidebar soft | `#173028` | `#173028` | User chip bg (`PortalLayout.tsx:20-27`) |
| input border auth | `#D8E0DA` | `#D8E0DA` | Login fields |
| label auth | `#3D4F5C` | `#3D4F5C` | Work email label |
| Tailwind `brand.*` | see config | clinic/mint/lime `#D3F36B`; forest/blue `#0E1F1A`; credit/gold `#F0C419`; blue-soft `#E8F0EA`; credit-soft `#FFF8E0` | `tailwind.config.ts:48-61` |

`button.bg-primary` **forced** `background: #0E1F1A !important; color: #fff` (`index.css:566-573`) — lime is **not** the filled CTA.

### H2. Typography

- **UI family:** Plus Jakarta Sans 400–800 from Google Fonts (`index.css:1-2`, `tailwind.config.ts:9-12`).
- **Mono:** IBM Plex Mono in Tailwind + `index.html:41`; status badges `font-mono uppercase` (`StatusBadge.tsx:53`).
- **Also loaded unused for UI:** Inter, Space Grotesk (`index.html:41`).
- Body: 16px, weight 500, letter-spacing `0.01em`, line-height 1.55 (`index.css:76-79`).
- h1–h3 / `.font-display`: weight 700, letter-spacing `-0.02em`, line-height 1.25 (`index.css:115-121`).
- Page hero title: `text-base sm:text-lg` white (`PageHeader.tsx:13`).
- Section title: `0.8125rem` / 13px weight 700 `#0E1F1A` (`index.css:285-290`).
- Section desc: `0.6875rem` / 11px `#5A6B7D` (`index.css:293-298`).
- KPI value: `text-lg sm:text-xl font-extrabold` (`StatCard.tsx:58`).
- Table headers: `11px` bold uppercase tracking-wide `#5A6B7D` (`index.css:515-517`).
- Tabular/mono amounts: `font-mono font-bold` on money.

### H3. Shape and depth

| Token | Value |
|-------|--------|
| `--radius` | 0.75rem (12px) |
| `rounded-lg` | calc(12px − 2px) via Tailwind md? `lg: var(--radius)` |
| Sidebar | `rounded-2xl` (16px), margin `m-3` (`PortalLayout.tsx:219`) |
| Sidebar width expanded | `15.5rem` (248px) / `xl:w-64` (256px) |
| Sidebar collapsed | **NOT FOUND** (hidden below `lg`, drawer `min(20rem,88vw)`) |
| Top bar desktop | **none** |
| Mobile header | ~ py-2.5 + safe-area (`PortalLayout.tsx:245-258`) |
| `--tab-bar-h` | 64px (`index.css:43`) |
| Card / `.portal-section` | radius `0.625rem` (10px), border `1px solid rgba(14,31,26,0.1)` (`index.css:260-264`) |
| `.content-canvas` | radius 0.75rem, padding `p-3 sm:p-4` (`PortalLayout.tsx:263`) |
| Shadows | sidebar `0 8px 28px rgba(8,20,16,0.35)`; auth card `0_24px_64px_rgba(0,0,0,0.35)`; most cards `box-shadow: none` |
| Border width | 1px typical |
| `.main-pad` | `p-2 sm:p-3 lg:p-4 max-w-[90rem]` |
| Stat card padding | `p-3` |
| Section head min-height | 2.5rem, bg `#f7faf6` |

### H4. Iconography

- Library: Lucide. Global stroke `1.75` (`index.css:128-131`). Nav stroke `1.5` size **18** (`PortalLayout.tsx:39-40`).
- Nav icons listed in Section C (exact component names).
- Key actions: `ArrowRight` (13, stroke 2.25) on lime CTAs; `Rocket` on Sign in; `Bell`; `LogOut`; `HelpCircle` How it works; `HeartPulse` admin health.

### H5. Status chips

`StatusBadge`: `rounded-md px-2 py-0.5 text-xs font-medium font-mono uppercase` (`StatusBadge.tsx:53`). **No border** except via bg.

| status | label | bg hex | text hex |
|--------|-------|--------|----------|
| draft | Draft | `#F3F4F6` (gray-100) | `#4B5563` (gray-600) |
| listed | Listed | `#EFF6FF` (blue-50) | `#1D4ED8` (blue-700) |
| awaiting_opt_in | Awaiting Opt-in | `#FFF8E0` | `#8A6A00` |
| awaiting_buyer_verification | Awaiting Verification | `#FFF8E0` | `#8A6A00` |
| opt_in_declined | Opt-in Declined | `#FEF2F2` | `#B91C1C` |
| verified | Verified | `#F4FBE3` | `#1A3A2E` |
| offer_received | Offer Received | `#FFF8E0` | `#8A6A00` |
| offer_accepted | Offer Accepted | `#F4FBE3` | `#1A3A2E` |
| pending_settlement | Pending Settlement | `#FFF8E0` | `#8A6A00` |
| assigned | Assigned | `#EEF2FF` (indigo-50) | `#4338CA` (indigo-700) |
| packaged | Packaged | `#FAF5FF` (purple-50) | `#7E22CE` (purple-700) |
| disbursed | Disbursed | `#F4FBE3` | `#1A3A2E` |
| matured | Matured | `#FFF8E0` | `#8A6A00` |
| settled | Settled | `#F4FBE3` | `#1A3A2E` |
| defaulted | Defaulted | `#FEF2F2` | `#B91C1C` |
| pending | Pending | `#FFF8E0` | `#8A6A00` |
| accepted | Accepted | `#F4FBE3` | `#1A3A2E` |
| declined / rejected | Declined / Rejected | `#FEF2F2` | `#B91C1C` |
| expired / withdrawn | Expired / Withdrawn | `#F3F4F6` | `#4B5563` |
| signed | Signed | `#F4FBE3` | `#1A3A2E` |
| structured | Structured | `#EFF6FF` | `#1D4ED8` |
| ready_for_submission | Ready for submission | `#FFF8E0` | `#8A6A00` |
| placed | Placed | `#F4FBE3` | `#1A3A2E` |
| upcoming | Upcoming | `#EFF6FF` | `#1D4ED8` |
| due | Due | `#FFF8E0` | `#8A6A00` |
| overdue | Overdue | `#FEF2F2` | `#B91C1C` |
| paid / active / released / collected | Paid / Active / Released / Collected | `#F4FBE3` | `#1A3A2E` |
| paused | Paused | `#FFF8E0` | `#8A6A00` |
| closed | Closed | `#F3F4F6` | `#4B5563` |
| suspended / failed | Suspended / Failed | `#FEF2F2` | `#B91C1C` |
| unknown | raw status string | `#F3F4F6` | `#4B5563` |

Consent extra chips: Signed `bg-[#F4FBE3]`; Declined `bg-red-100 text-red-700`; Pending OTP `bg-amber-100 text-amber-800` (`ConsentInboxPage.tsx:140-146`).

### H6. Buttons and inputs

| Style | Spec |
|-------|------|
| `.btn-primary` | bg `#0E1F1A`, text `#fff`, `rounded-2xl px-5 py-2.5 text-sm font-bold`, hover `#1A3A2E` (`index.css:537-548`) |
| Portal lime CTA | `rounded-lg bg-[#D3F36B] text-[#0E1F1A] px-3 py-2 text-xs font-bold` hover `#C5E85A` min-h 36 (`SupplierDashboard.tsx:43-45`) |
| Forest small | `rounded-md bg-[#0E1F1A] text-white` min-h 32 (`EscrowPage.tsx:33`) |
| `.btn-secondary` | `bg-secondary` `rounded-2xl` border (`index.css:550-557`) |
| `.btn-ghost` | no fill, hover secondary (`index.css:560-564`) |
| Auth Sign in | `min-h-[46px] rounded-lg bg-[#0E1F1A]` + lime 24px rocket chip (`AuthPage.tsx:254-268`) |
| Inputs `.field-input` | bg `#f7faf6`, border `rgba(14,31,26,0.1)`, radius lg, min-height 2.5rem, focus lime ring (`index.css:490-501`) |
| Auth inputs | white, border `#D8E0DA`, `rounded-lg min-h-[44px]` (`AuthPage.tsx:204`) |
| Table | header `#f7faf6`; row hover `#f7faf6`; no zebra; dividers `rgba(14,31,26,0.06)`; cell pad `0.55rem 0.75rem` (`index.css:511-535`) |

### H7. Charts

- Recharts Bar + Pie (`AnalyticsPage.tsx:6`).
- Series colours `CHART_COLORS = ['#0E1F1A', '#D3F36B', '#F0C419', '#5A6B7D', '#1A3A2E', '#8A6A00']` (`AnalyticsPage.tsx:12`).
- Grid/axis: default Recharts + `CartesianGrid` — **INFERRED:** default grey grid unless styled in remaining file.

### H8. Brand assets

- Wordmark: **`IOU Exchange`** (`src/lib/brand.ts:3`); short **`IOUX`**.
- Tagline: `Trade receivables securitisation management` (`brand.ts:16`).
- Mark SVG component `src/components/brand/UzimaMark.tsx` (filename legacy):

```svg
<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="40" height="40" rx="10" fill="#0E1F1A"/>
  <path d="M11 10.5v11.2c0 5.05 3.7 8.8 9 8.8s9-3.75 9-8.8V10.5" stroke="#F3FAF5" stroke-width="3.25" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <circle cx="29.5" cy="11" r="3.4" fill="#D3F36B"/>
</svg>
```

- Favicon: `/uzima-mark.svg` (`index.html:5`).
- Auth/portal photo: `src/assets/auth-portal-hero.jpg` and `/auth-portal-hero.jpg?v=4` (`PortalLayout.tsx:214`) opacity 0.12.
- OG: `/og-image.jpg` (`index.html:23`).
- Role photos: `/images/role-supplier.jpg`, `role-buyer.jpg`, `role-spv.jpg` (`HomePage.tsx:23-39`).

### H9. Visual effects

- Portal: photo at 12% opacity + `#eef2ee` veil (`index.css:150-182`). **No glass/blur** on work surfaces (`index.css:184-190`).
- Marketing nav: scroll-blend white + `backdropFilter blur(0–12px)` (`SiteNav.tsx:81-82`).
- Gradients: `.brand-mark` `linear-gradient(145deg, #0E1F1A, #1A3A2E 45%, #D3F36B)` (`index.css:659-662`); auth overlay `linear-gradient(105deg, rgba(8,18,15,0.94)…)` (`AuthPage.tsx:132-133`); launch screen radial lime (`index.css:703-705`).
- Animations: `fade-in`, `soft-rise`, `ken-pan` (`tailwind.config.ts:68-86`); auth rocket 3.4s (`AuthPage.tsx:13`).
- Noise: **NOT FOUND**.

---

## Section I. Screen inventory

| Screen ID | Route | Role(s) | Title as displayed | Purpose | Main components | Data source | Status |
|-----------|-------|---------|--------------------|---------|-----------------|-------------|--------|
| mkt-home | `/` | public | Trade receivables / securitisation management | Marketing hero | MarketingLayout, Reveal | static | LIVE |
| mkt-about | `/about` | public | (About page h2) | Company | MarketingLayout | static | LIVE |
| mkt-solutions | `/solutions` | public | Solutions | Role value props | | static | LIVE |
| mkt-portals | `/portals` | public | Enter your side of the trade. | Portal picker | | static | LIVE |
| mkt-resources | `/resources` | public | Resources (docs/FAQ/security/contact hashes) | | | static | LIVE |
| mkt-privacy | `/privacy` | public | Privacy | Legal | | static | LIVE |
| mkt-terms | `/terms` | public | Terms | Legal | | static | LIVE |
| auth-login | `/login` | public | Sign in | Auth | AuthPage | API | LIVE |
| sup-dash | `/supplier` | supplier | Welcome back, {First} | Ops home | StatCard, lists | usePlatformData | LIVE |
| sup-optin | `/supplier/opt-in` | supplier | (Opt-in inbox) | Sell Path A | | `/opt-ins` | LIVE |
| sup-post | `/supplier/post-invoice` | supplier | (Post invoice) | Path B | | POST /invoices | LIVE |
| sup-inv | `/supplier/invoices` | supplier | | List | DataTable | GET /invoices | LIVE |
| sup-inv-d | `/supplier/invoices/:id` | supplier | | Detail + offer respond | | | LIVE |
| sup-pay | `/supplier/payments` | supplier | | Payment history | | | LIVE |
| sup-docs | `/supplier/documents` | supplier | | KYC upload | | | LIVE |
| sup-wal | `/supplier/wallet` | supplier | Ledger (simulated) | | WalletPage | flag | SIMULATED hidden prod |
| sup-prof | `/supplier/profile` | supplier | | Settings/signatories | | | LIVE |
| buy-dash | `/buyer` | buyer | Welcome back, {First} | | | | LIVE |
| buy-post | `/buyer/post-iou` | buyer | Post approved invoice / IOU | Path A | form | POST /invoices | LIVE |
| buy-ver | `/buyer/verification` | buyer | | Verify Path B | OTP | | LIVE |
| buy-reg | `/buyer/register` | buyer | | Register | | | LIVE |
| buy-con | `/buyer/consent` | buyer | Consent inbox | OTP sign | | | LIVE |
| buy-pay | `/buyer/payments` | buyer | | Schedule | | | LIVE |
| buy-docs | `/buyer/documents` | buyer | | Docs | | | LIVE |
| buy-wal | `/buyer/wallet` | buyer | Ledger (simulated) | | | flag | SIMULATED |
| buy-prof | `/buyer/profile` | buyer | | incl developer API | | | LIVE |
| spv-dash | `/spv` | spv | Welcome back, {First} | | | | LIVE |
| spv-reg | `/spv/registry` | spv | | IOU list | | | LIVE |
| spv-reg-d | `/spv/registry/:id` | spv | | IOU detail | | | LIVE |
| spv-off | `/spv/offers` | spv | Offers | Price/purchase | OfferCalculator | | LIVE |
| spv-asg | `/spv/assignments` | spv | | Owned | | | LIVE |
| spv-esc | `/spv/escrow` | spv | Escrow settlement | Record cash | | | LIVE/SIM |
| spv-pkg | `/spv/packaging` | spv | | Packages | | | LIVE |
| spv-pay | `/spv/payments` | spv | | History | | | LIVE |
| spv-eng | `/spv/engine` | spv | Backend engine | | flag | STUB hidden |
| spv-wal | `/spv/wallet` | spv | Ledger (simulated) | | flag | SIMULATED |
| spv-prof | `/spv/profile` | spv | | | | LIVE |
| adm-dash | `/admin` | admin | Welcome, {First} | Command | health + pipeline | | LIVE |
| adm-inv | `/admin/invoices` | admin | | All invoices | | LIVE |
| adm-prog | `/admin/programs` | admin | | Programmes | | LIVE |
| adm-fee | `/admin/fees` | admin | | Fee config | | LIVE |
| adm-rec | `/admin/reconciliation` | admin | | Recon + CSV | | LIVE |
| adm-esc | `/admin/escrow` | admin | Escrow settlement | Same EscrowPage | | LIVE/SIM |
| adm-usr | `/admin/users` | admin | | Invite orgs/users | | LIVE |
| adm-int | `/admin/integrations` | admin | | AfyaX | | LIVE |
| adm-wf | `/admin/workflow` | admin | | Audit | | LIVE |
| adm-an | `/admin/analytics` | admin | Analytics | Charts | `/admin/analytics` | LIVE |
| adm-prof | `/admin/profile` | admin | | Health | | LIVE |
| idle-modal | overlay | all | Idle warning | | IdleWarningModal | LIVE |
| how-modal | overlay | all | How IOU Exchange works for … | | HowItWorks | LIVE |
| notif-panel | overlay | all | Notifications | | NotificationPanel | LIVE |
| 404 | `*` | all | | NotFound | | LIVE |

Unused files (no `App.tsx` route): `DocsPage.tsx`, `FaqPage.tsx`, `SecurityPage.tsx`, `ContactPage.tsx`, `PaymentSchedulePage.tsx`, `ListInvoicePage.tsx`, `BuyerApiPage.tsx` (redirected). **STUB/dead routes.**

Redirects: `/supplier/list` → post-invoice; `/supplier/history` → invoices filter; `/buyer/api` → profile developer; `/spv/listing` → packaging.

---

## Section J. Hero screen blueprints

**Screenshots:** **NOT captured.** Blueprints from source only. Viewport 1440×900, theme **light**. Desktop shell: no topbar; left sidebar + content canvas.

Shared shell (all portal heroes):

- Sidebar width 248px (`15.5rem`), bg `#0E1F1A`, margin 12px, `rounded-2xl`.
- Logo: UzimaMark 32px + wordmark `IOU Exchange` white + role subtitle 11px `rgba(232,240,234,0.65)`.
- Active item: bg `#D3F36B` color `#0E1F1A` weight 600.
- Footer: Settings; user chip bg `#173028`; lime initial square; Bell + gold `#F0C419` unread; LogOut.
- Content: ambient `#EEF2EE` + pharmacy photo 12%; white canvas radius 12px padding 16px; max width 90rem.
- Page hero: bg `#0E1F1A`, lime 4×16px bar, title white, subtitle `white/65`.

Sample names from seed (already anonymised): Insurance A, Supplier 1, invoice `INV-OPT-8800`, face KES 1,200,000, IOU `IOU-KE-2026-00001-x` (checksum varies).

### J1. Admin dashboard — `adm-dash`

**J-a.** Active nav: Dashboard. Title `Welcome, Sarah` (seed admin fullName Sarah Kimani — first name). Subtitle `IOU Exchange · Admin operations`. Callout “System” / “API & database healthy”; links Invite users, Programmes, Health detail. Four KPIs: Total invoices, Organisations, Overdue invoices, Platform volume. Split: Invoice pipeline bars vs Recent activity.

**J-b.**

```json
{
  "screen_id": "adm-dash",
  "route": "/admin",
  "role": "admin",
  "status": "LIVE",
  "viewport": [1440, 900],
  "theme": "light",
  "shell": {
    "sidebar": {
      "width": 248,
      "bg": "#0E1F1A",
      "logo": { "type": "svg", "value": "U-mark forest square lime node + IOU Exchange" },
      "items": [
        { "label": "Dashboard", "icon": "LayoutDashboard", "active": true, "badge": null },
        { "label": "All Invoices", "icon": "FileText", "active": false, "badge": null },
        { "label": "Programmes", "icon": "Briefcase", "active": false, "badge": null },
        { "label": "Fees", "icon": "Percent", "active": false, "badge": null },
        { "label": "Reconciliation", "icon": "Activity", "active": false, "badge": null },
        { "label": "Escrow", "icon": "Wallet", "active": false, "badge": null },
        { "label": "Users & Orgs", "icon": "Users", "active": false, "badge": null },
        { "label": "Integrations", "icon": "Plug", "active": false, "badge": null },
        { "label": "Workflow", "icon": "Activity", "active": false, "badge": null },
        { "label": "Analytics", "icon": "BarChart3", "active": false, "badge": null }
      ],
      "footer": ["Settings", "user_chip", "notifications", "sign_out"]
    },
    "topbar": { "height": 0, "bg": "none", "title": "", "breadcrumbs": [], "right": [] }
  },
  "blocks": [
    {
      "id": "hero",
      "type": "banner",
      "x": 280, "y": 24, "w": 1120, "h": 72,
      "style": { "bg": "#0E1F1A", "border": "1px solid rgba(14,31,26,0.2)", "radius": 8, "shadow": "none" },
      "content": { "title": "Welcome, Sarah", "subtitle": "IOU Exchange · Admin operations" }
    },
    {
      "id": "health",
      "type": "banner",
      "x": 280, "y": 104, "w": 1120, "h": 48,
      "style": { "bg": "#F4FBE3", "border": "1px solid rgba(211,243,107,0.55)", "radius": 8, "shadow": "none" },
      "content": { "text": "System  API & database healthy", "actions": ["Invite users", "Programmes", "Health detail"] }
    },
    {
      "id": "kpis",
      "type": "kpi",
      "x": 280, "y": 164, "w": 1120, "h": 88,
      "style": { "bg": "#FFFFFF", "border": "", "radius": 8, "shadow": "none" },
      "content": {
        "items": [
          { "label": "Total invoices", "value": "61", "unit": "", "delta": null, "delta_color": null },
          { "label": "Organisations", "value": "20+", "unit": "", "delta": null, "delta_color": null },
          { "label": "Overdue invoices", "value": "n", "unit": "", "delta": "Past due date", "delta_color": "#DC2626" },
          { "label": "Platform volume", "value": "Ksh …", "unit": "KES", "delta": null, "delta_color": null }
        ]
      }
    },
    {
      "id": "pipeline",
      "type": "list",
      "x": 280, "y": 268, "w": 700, "h": 360,
      "style": { "bg": "#FFFFFF", "border": "1px solid rgba(14,31,26,0.1)", "radius": 10, "shadow": "none" },
      "content": {
        "title": "Invoice pipeline",
        "desc": "Status breakdown across platform",
        "rows": [
          ["Awaiting opt-in", "count"],
          ["Listed / verified", "count"],
          ["Offer path", "count"],
          ["Assigned", "count"],
          ["Packaged", "count"],
          ["Disbursed", "count"],
          ["Settled", "count"]
        ]
      }
    }
  ]
}
```

KPI values vary with DB; labels are exact (`AdminDashboard.tsx:71-80`, `32-39`).

### J2. Buyer Post IOU — `buy-post`

**J-a.** Active: Post IOU. Hero title `Post approved invoice / IOU`. Callout: `IOU Exchange registers the IOU and alerts the supplier…`. Section `Invoice details`. Fields: Invoice number `INV-…`; PO reference `PO-… (optional)`; Supplier select; Face value; Currency `KES` readonly; Issue date; Due date; Bank standing-order reference placeholder `External settlement / standing-order ref — not executed by IOU Exchange`; Description `Confirmed goods / services payable`; Supporting documents; checkbox `I confirm this is an approved, undisputed payable…`; button `Post IOU & notify supplier`.

**J-b.**

```json
{
  "screen_id": "buy-post",
  "route": "/buyer/post-iou",
  "role": "buyer",
  "status": "LIVE",
  "viewport": [1440, 900],
  "theme": "light",
  "shell": {
    "sidebar": {
      "width": 248,
      "bg": "#0E1F1A",
      "logo": { "type": "svg", "value": "IOU Exchange" },
      "items": [
        { "label": "Dashboard", "icon": "LayoutDashboard", "active": false, "badge": null },
        { "label": "Post IOU", "icon": "FilePlus", "active": true, "badge": null },
        { "label": "Verification", "icon": "ClipboardCheck", "active": false, "badge": null },
        { "label": "Invoice Register", "icon": "ShoppingCart", "active": false, "badge": null },
        { "label": "Consent", "icon": "ClipboardCheck", "active": false, "badge": null },
        { "label": "Payments", "icon": "Calendar", "active": false, "badge": null },
        { "label": "Documents", "icon": "FolderOpen", "active": false, "badge": null },
        { "label": "Profile", "icon": "User", "active": false, "badge": null }
      ],
      "footer": ["Settings"]
    },
    "topbar": { "height": 0, "bg": "none", "title": "", "breadcrumbs": [], "right": [] }
  },
  "blocks": [
    {
      "id": "hero",
      "type": "banner",
      "x": 280, "y": 24, "w": 1120, "h": 72,
      "style": { "bg": "#0E1F1A", "border": "", "radius": 8, "shadow": "none" },
      "content": { "title": "Post approved invoice / IOU", "subtitle": "Confirm payable → notify supplier → assign to SPV on accept" }
    },
    {
      "id": "form",
      "type": "form",
      "x": 280, "y": 160, "w": 1120, "h": 640,
      "style": { "bg": "#FFFFFF", "border": "1px solid rgba(14,31,26,0.1)", "radius": 10, "shadow": "none" },
      "content": {
        "fields": [
          { "label": "Invoice number", "type": "text", "placeholder": "INV-…", "value": "INV-OPT-8800" },
          { "label": "PO reference", "type": "text", "placeholder": "PO-… (optional)", "value": "PO-4400" },
          { "label": "Supplier", "type": "select", "placeholder": "", "value": "Supplier 1" },
          { "label": "Face value", "type": "number", "placeholder": "", "value": "1200000" },
          { "label": "Currency", "type": "text", "placeholder": "", "value": "KES" },
          { "label": "Issue date", "type": "date", "placeholder": "", "value": "" },
          { "label": "Due date", "type": "date", "placeholder": "", "value": "" },
          { "label": "Description", "type": "textarea", "placeholder": "Confirmed goods / services payable", "value": "Approved payable — pharma stock" }
        ],
        "actions": ["Post IOU & notify supplier"]
      }
    }
  ]
}
```

### J3. SPV Offers — `spv-off`

**J-a.** Title `Offers`. Subtitle `Purchase offer lifecycle — owned receivables live in Assignments`. Tabs: Available, Pending, Accepted, Closed. Table columns: checkbox, `IOU ID`, `Supplier`, `Buyer`, `Face / listed`, `Make offer`. Lime/forest `Make offers (n)` bulk. Modal/calculator for discount % default `'5'`.

**J-b.**

```json
{
  "screen_id": "spv-off",
  "route": "/spv/offers",
  "role": "spv",
  "status": "LIVE",
  "viewport": [1440, 900],
  "theme": "light",
  "shell": {
    "sidebar": {
      "width": 248,
      "bg": "#0E1F1A",
      "logo": { "type": "svg", "value": "IOU Exchange" },
      "items": [
        { "label": "Dashboard", "icon": "LayoutDashboard", "active": false, "badge": null },
        { "label": "IOU Registry", "icon": "Database", "active": false, "badge": null },
        { "label": "Offers", "icon": "Send", "active": true, "badge": null },
        { "label": "Assignments", "icon": "GitBranch", "active": false, "badge": null },
        { "label": "Escrow", "icon": "Wallet", "active": false, "badge": null },
        { "label": "Packaging & Listing", "icon": "Layers", "active": false, "badge": null },
        { "label": "Payments", "icon": "Receipt", "active": false, "badge": null },
        { "label": "Profile", "icon": "User", "active": false, "badge": null }
      ],
      "footer": ["Settings"]
    },
    "topbar": { "height": 0, "bg": "none", "title": "", "breadcrumbs": [], "right": [] }
  },
  "blocks": [
    {
      "id": "hero",
      "type": "banner",
      "x": 280, "y": 24, "w": 1120, "h": 72,
      "style": { "bg": "#0E1F1A", "border": "", "radius": 8, "shadow": "none" },
      "content": { "title": "Offers", "subtitle": "Purchase offer lifecycle — owned receivables live in Assignments" }
    },
    {
      "id": "tabs",
      "type": "tabs",
      "x": 280, "y": 110, "w": 1120, "h": 40,
      "style": { "bg": "#FFFFFF", "border": "", "radius": 0, "shadow": "none" },
      "content": { "tabs": ["Available", "Pending", "Accepted", "Closed"], "active": "Available" }
    },
    {
      "id": "table",
      "type": "table",
      "x": 280, "y": 160, "w": 1120, "h": 480,
      "style": { "bg": "#FFFFFF", "border": "1px solid rgba(14,31,26,0.1)", "radius": 10, "shadow": "none" },
      "content": {
        "columns": ["", "IOU ID", "Supplier", "Buyer", "Face / listed", ""],
        "rows": [
          ["", "IOU-KE-2026-00001-7", "Supplier 1", "Insurance A", "Ksh 1,200,000", "Make offer"],
          ["", "IOU-KE-2026-00002-5", "Supplier 2", "Insurance B", "Ksh 1,580,000", "Make offer"]
        ]
      }
    }
  ]
}
```

### J4. Supplier dashboard — `sup-dash`

**J-a.** Title `Welcome back, James` (seed). Subtitle `{Org} · Supplier operations`. Actions: How it works + `Post invoice`. Action queue; KPIs Total invoices, Total value, Pending opt-ins, Pending offers; Profile complete; Recent invoices (number, buyer, amount, status chip); Notifications.

**J-b.**

```json
{
  "screen_id": "sup-dash",
  "route": "/supplier",
  "role": "supplier",
  "status": "LIVE",
  "viewport": [1440, 900],
  "theme": "light",
  "shell": {
    "sidebar": {
      "width": 248,
      "bg": "#0E1F1A",
      "logo": { "type": "svg", "value": "IOU Exchange" },
      "items": [
        { "label": "Dashboard", "icon": "LayoutDashboard", "active": true, "badge": null },
        { "label": "Opt-in Inbox", "icon": "HandCoins", "active": false, "badge": null },
        { "label": "Post Invoice", "icon": "FilePlus", "active": false, "badge": null },
        { "label": "My Invoices", "icon": "FileText", "active": false, "badge": null },
        { "label": "Payments", "icon": "Receipt", "active": false, "badge": null },
        { "label": "Documents", "icon": "FolderOpen", "active": false, "badge": null },
        { "label": "Profile", "icon": "User", "active": false, "badge": null }
      ],
      "footer": ["Settings", "user_chip"]
    },
    "topbar": { "height": 0, "bg": "none", "title": "", "breadcrumbs": [], "right": [] }
  },
  "blocks": [
    {
      "id": "hero",
      "type": "banner",
      "x": 280, "y": 24, "w": 1120, "h": 72,
      "style": { "bg": "#0E1F1A", "border": "", "radius": 8, "shadow": "none" },
      "content": { "title": "Welcome back, James", "subtitle": "Supplier 1 · Supplier operations" }
    },
    {
      "id": "queue",
      "type": "list",
      "x": 280, "y": 108, "w": 1120, "h": 88,
      "style": { "bg": "#FFFFFF", "border": "1px solid rgba(14,31,26,0.1)", "radius": 10, "shadow": "none" },
      "content": { "title": "Action queue", "desc": "What needs your decision next", "rows": [["n invoices to opt in"]] }
    },
    {
      "id": "kpis",
      "type": "kpi",
      "x": 280, "y": 208, "w": 1120, "h": 88,
      "style": { "bg": "transparent", "border": "", "radius": 8, "shadow": "none" },
      "content": {
        "items": [
          { "label": "Total invoices", "value": "n", "unit": "", "delta": null, "delta_color": null },
          { "label": "Total value", "value": "Ksh …", "unit": "KES", "delta": null, "delta_color": null },
          { "label": "Pending opt-ins", "value": "n", "unit": "", "delta": null, "delta_color": null },
          { "label": "Pending offers", "value": "n", "unit": "", "delta": null, "delta_color": null }
        ]
      }
    }
  ]
}
```

### J5. Escrow settlement — `spv-esc`

**J-a.** Title `Escrow settlement`. Subtitle `Workflow recording only — settlement partner moves the cash`. Callout same honesty. Two tables: disbursements columns IOU, Supplier, Amount, Due, Status, action `Mark disbursed (simulated)`; collections Buyer + `Record collection (simulated)`.

**J-b.**

```json
{
  "screen_id": "spv-esc",
  "route": "/spv/escrow",
  "role": "spv",
  "status": "SIMULATED",
  "viewport": [1440, 900],
  "theme": "light",
  "shell": {
    "sidebar": {
      "width": 248,
      "bg": "#0E1F1A",
      "logo": { "type": "svg", "value": "IOU Exchange" },
      "items": [
        { "label": "Dashboard", "icon": "LayoutDashboard", "active": false, "badge": null },
        { "label": "IOU Registry", "icon": "Database", "active": false, "badge": null },
        { "label": "Offers", "icon": "Send", "active": false, "badge": null },
        { "label": "Assignments", "icon": "GitBranch", "active": false, "badge": null },
        { "label": "Escrow", "icon": "Wallet", "active": true, "badge": null },
        { "label": "Packaging & Listing", "icon": "Layers", "active": false, "badge": null },
        { "label": "Payments", "icon": "Receipt", "active": false, "badge": null },
        { "label": "Profile", "icon": "User", "active": false, "badge": null }
      ],
      "footer": ["Settings"]
    },
    "topbar": { "height": 0, "bg": "none", "title": "", "breadcrumbs": [], "right": [] }
  },
  "blocks": [
    {
      "id": "hero",
      "type": "banner",
      "x": 280, "y": 24, "w": 1120, "h": 72,
      "style": { "bg": "#0E1F1A", "border": "", "radius": 8, "shadow": "none" },
      "content": { "title": "Escrow settlement", "subtitle": "Workflow recording only — settlement partner moves the cash" }
    },
    {
      "id": "disb",
      "type": "table",
      "x": 280, "y": 160, "w": 1120, "h": 280,
      "style": { "bg": "#FFFFFF", "border": "1px solid rgba(14,31,26,0.1)", "radius": 10, "shadow": "none" },
      "content": {
        "columns": ["IOU", "Supplier", "Amount", "Due", "Status", ""],
        "rows": [["IOU-KE-2026-00008-5", "New Health International Pharmaceuticals", "Ksh 4,006", "16 Sep 2026", "Pending", "Mark disbursed (simulated)"]]
      }
    }
  ]
}
```

Escrow status tag SIMULATED for cash movement; assignment data LIVE.

### J6. Consent inbox OTP — `buy-con`

**J-a.** Title `Consent inbox`. Subtitle `OTP-verified assignment consent signatures`. Split list + detail. Detail: `Assignment consent`, Supplier/Amount/Requested cards, Signatories, copy `OTP required for signatory verification.`, buttons `Send OTP`, input label `OTP` placeholder `123456`, `Confirm & sign`, decline. Empty: `Select a consent` / `Review and sign with OTP`.

**J-b.**

```json
{
  "screen_id": "buy-con",
  "route": "/buyer/consent",
  "role": "buyer",
  "status": "LIVE",
  "viewport": [1440, 900],
  "theme": "light",
  "shell": {
    "sidebar": {
      "width": 248,
      "bg": "#0E1F1A",
      "logo": { "type": "svg", "value": "IOU Exchange" },
      "items": [
        { "label": "Dashboard", "icon": "LayoutDashboard", "active": false, "badge": null },
        { "label": "Post IOU", "icon": "FilePlus", "active": false, "badge": null },
        { "label": "Verification", "icon": "ClipboardCheck", "active": false, "badge": null },
        { "label": "Invoice Register", "icon": "ShoppingCart", "active": false, "badge": null },
        { "label": "Consent", "icon": "ClipboardCheck", "active": true, "badge": null },
        { "label": "Payments", "icon": "Calendar", "active": false, "badge": null },
        { "label": "Documents", "icon": "FolderOpen", "active": false, "badge": null },
        { "label": "Profile", "icon": "User", "active": false, "badge": null }
      ],
      "footer": ["Settings"]
    },
    "topbar": { "height": 0, "bg": "none", "title": "", "breadcrumbs": [], "right": [] }
  },
  "blocks": [
    {
      "id": "hero",
      "type": "banner",
      "x": 280, "y": 24, "w": 1120, "h": 72,
      "style": { "bg": "#0E1F1A", "border": "", "radius": 8, "shadow": "none" },
      "content": { "title": "Consent inbox", "subtitle": "OTP-verified assignment consent signatures" }
    },
    {
      "id": "detail",
      "type": "form",
      "x": 700, "y": 120, "w": 700, "h": 520,
      "style": { "bg": "#FFFFFF", "border": "1px solid rgba(14,31,26,0.1)", "radius": 10, "shadow": "none" },
      "content": {
        "fields": [
          { "label": "OTP", "type": "text", "placeholder": "123456", "value": "" }
        ],
        "actions": ["Send OTP", "Confirm & sign"]
      }
    }
  ]
}
```

**Login screen (optional extra for designer):** full-bleed pharmacy photo, forest gradient, left `SECURE ACCESS` lime tracking, tagline, white card `Sign in` / `Organisation portal access`, Work email, Password, Forgot password?, Sign in + lime rocket. Footer card copy about invited organisations (`AuthPage.tsx`).

---

## Section K. Responsive and mobile

- Tailwind breakpoints used: `sm` 640, `md` 768, `lg` 1024, `xl` 1280 (`index.css` media queries).
- Sidebar `hidden lg:flex`; below lg: hamburger + **bottom tab bar** first 4 nav items + **More** (`PortalLayout.tsx:269-314`).
- Safe areas `--safe-*`, `--tab-bar-h: 64px`.
- `touch-target` min 44px (`index.css:585-587`).
- Main pad extra bottom for tab bar on small screens (`index.css:622-625`).
- Usable on phone: **yes** for portals (drawer + tabs). Marketing is desktop-first but container-based.
- No native apps. PWA meta in `index.html:6-9`.

---

## Section L. Copy and positioning found in the code

| Copy | File |
|------|------|
| Tagline `Trade receivables securitisation management` | `src/lib/brand.ts:16` |
| Description IOU Exchange is a trade receivables securitisation management service… | `brand.ts:17-18` |
| Hero H1 same as tagline split two lines | `HomePage.tsx:52-56` |
| Sub `A management service for suppliers, buyers, and SPVs — from confirmation and assignment through settlement records.` | `HomePage.tsx:57-59` |
| `Enter portals` / `See how it works` | `HomePage.tsx:61-66` |
| `The bind` / `Suppliers wait months to get paid.` / `60–90 day credit` / big `90d` | `HomePage.tsx:74-91` |
| How it works H2 `From confirmed invoice to early cash.` steps List / Confirm / Fund early / Settle | `HomePage.tsx:9-14,98-100` |
| `One platform. Three sides of the trade.` | `HomePage.tsx:123` |
| Role titles Cash against confirmed invoices / Keep your supply chain liquid / Originate quality trade receivables | `HomePage.tsx:16-40` |
| Portals H2 `Enter your side of the trade.` | `PortalsPage.tsx:34` |
| Footer honesty not a bank | `SiteFooter.tsx:38-41` |
| `© 2026 IOU Exchange. All rights reserved.` | `SiteFooter.tsx:37` |
| Nav: Home, About us, Solutions, Portals, Resources, Sign in, Enter portal | `SiteNav.tsx:96-138` |
| Document title / meta | `index.html:12-13` |
| Login `SECURE ACCESS` | `AuthPage.tsx:145-147` |
| Privacy: operated by **UzimaX** | `PrivacyPage.tsx:53` |

---

## Section M. Gaps, inconsistencies and risks

- Business-model **Notes / investors / coupons / trustee** are **not in code**. Packaging `placed` + `nseReference` is a stub toward capital markets.
- Escrow and wallet are **labelled simulated**; presenting them as live bank funding would mislead.
- AfyaX purchase fires only on **disbursement**, not opt-in.
- Buyer vs insurer: UI always says Buyer.
- `button.bg-primary` is forest, while `--primary` is lime — easy mockup error.
- Desktop has **no top app bar**; don’t invent breadcrumbs.
- Filename `UzimaMark.tsx`, cookie `uzima_rt`, docker `uzima-postgres`, Render `UzimaX` vs public **IOU Exchange**.
- CSV export filenames still `uzima-invoices.csv` (`exportUtils.ts:17`).
- OG canonical still `uzimax.onrender.com` (`index.html:21-37`).
- Frontend escrow types ≠ backend leg types.
- Dead page files (DocsPage etc.).
- `VITE_ENABLE_ENGINE` Backend Engine hidden.

### Legacy naming (user-facing + high-visibility)

| Occurrence | File |
|------------|------|
| Favicon `uzima-mark.svg` | `index.html:5` |
| OG url uzimax.onrender.com | `index.html:21` |
| Component `UzimaMark` | `src/components/brand/UzimaMark.tsx` |
| CSS comment “Uzima” / file `uzima-marketing.css` | `src/index.css:1`, `src/styles/uzima-marketing.css:1` |
| Privacy operator UzimaX | `src/pages/marketing/PrivacyPage.tsx:53-59` |
| Export `uzima-invoices.csv` | `src/lib/exportUtils.ts:17` |
| Workflow `uzima-audit-log.csv` | `src/pages/admin/WorkflowMonitorPage.tsx:27` |
| README Render **UzimaX** | `README.md:32` |
| Docs AFIX-* | `docs/AFIX_*.md` (multiple) |
| **ProDG** | **NOT FOUND** in src |
| **Lovable** | **NOT FOUND** in src |

---

## Section N. Executive digest (for the PDF designer)

**One-sentence product definition:** IOUX is an invite-only trade-receivables **workflow and registry** for suppliers, buyers (obligors), an SPV, and an operator — confirmation, OTP assignment, discount offers, packaging, and settlement **records** — not a bank, note exchange, or live payment rail.

**Headline capabilities (≤12 words, tagged):**

1. Dual-path invoice/IOU origination including AfyaX API — LIVE  
2. Supplier opt-in and buyer verification with OTP — LIVE  
3. SPV discount offers and assignment registry — LIVE  
4. Escrow workflow recording (cash simulated) — SIMULATED  
5. Programmes, fees, audit, analytics for operator — LIVE  
6. Packaging toward listing readiness — LIVE / NSE STUB  
7. Partner purchase webhook at disbursement — LIVE  
8. Note investor issuance and coupons — NOT FOUND  

**Dashboard metric labels:** Total invoices; Organisations; Overdue invoices; Platform volume; Total value; Pending opt-ins; Pending offers; Available IOUs; Active offers; Packages; Total AUM; Registered invoices; Pending consents; Due this week; Overdue.

**Core user journey:** Invite login → Buyer posts approved payable (or AfyaX/API) → Supplier OTP opt-in → Assignment pending settlement → SPV records disbursement → AfyaX purchase webhook → Buyer/insurer collection recorded.

**Recommended page-2 heroes (ranked):**

1. **Login / auth** — strongest brand photography + forest/lime.  
2. **Supplier dashboard** — real operating portal, queues + chips.  
3. **Buyer Post IOU** — origination story.  
4. **SPV Offers** — discount/purchase.  
5. **Consent OTP** — control/trust.  
6. **Admin dashboard** — operator command (pipeline). Avoid wallet/notes screens.

**LIVE vs SIMULATED:** Portals and Postgres lifecycle are LIVE. Email/SMS depend on providers. Wallets and the escrow **buttons** are simulated settlement bookkeeping. Notes, investors, coupons, live bank payouts, and public marketplace are not built. Do not show `123456` as production OTP.

---

## Self-check

- [x] Every section A–N present, in order, with the exact headings  
- [x] Every claim has a file reference or is marked `NOT FOUND` / `INFERRED:`  
- [x] Every feature and screen carries a status tag  
- [x] All colours given as hex; Tailwind palette colours converted  
- [x] Every hero screen has both a written blueprint and a JSON blueprint  
- [x] Nav items listed in exact order with exact labels and icon names for every portal  
- [x] Every status chip has bg hex, text hex and label  
- [x] Mermaid blocks use quoted-safe node IDs  
- [x] No secrets, env **values**, or real personal ID numbers  
- [x] Legacy-name occurrences listed in Section M  
- [x] Intended git delta: this dossier only (plus optional screens not created)

**Could not verify:** live 1440×900 screenshots; runtime of every API response body; whether unused marketing page files are still imported dynamically (**INFERRED unused** from `App.tsx` imports).
