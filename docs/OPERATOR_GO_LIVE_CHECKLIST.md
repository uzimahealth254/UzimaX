# Operator go-live checklist (IOUX-FULL-FINISH-001 Horizon A)

Engineer-owned code for Horizons A–B is shipping in `main`. **These items only the operator can finish.**

## In-repo controls (shipped)

- **KYC trade gate** — buyer, supplier and SPV must have `kycStatus=verified` before an IOU is posted, an offer is made, or an assignment is created (`server/services/kyc.ts`). Enforced by default; the API refuses to boot in production with `KYC_ENFORCE=false`.
- **Maturity scheduler** — disbursed IOUs past due move to `matured` automatically, hourly, from the API process (`server/services/maturityJob.ts`). Set `MATURITY_JOB_ENABLED=false` to disable. Run one API instance.
- **Default is manual** — `defaulted` is set by ops via `POST /invoices/:id/lifecycle` with a reason. The grace-period policy is a business decision.
- **SMPLY fail-closed** — with `SIMPLYPAY_MODE=live`, a failed wallet link returns 502 instead of a simulated transfer. The API refuses to boot in production if live mode lacks `SIMPLYPAY_API_KEY_ID` / `SIMPLYPAY_API_SECRET`.
- **CI** — `.github/workflows/ci.yml` runs typecheck, unit tests and the production build on every push and PR.

## Operator steps for these controls

- [ ] Before any trade: admin verifies KYC for each buyer, supplier and SPV org (Admin → Organisations, or `PATCH /organisations/:id` with `kycStatus: verified`).
- [ ] Decide SMPLY mode for production. Either set `SIMPLYPAY_MODE=live` with partner keys and link each org's wallet, or accept local-ledger settlement and say so in the pilot agreement.
- [ ] `.env` in the engineering workspace currently sets `SIMPLYPAY_MODE=live` with no linked wallets. Local escrow release will fail closed until that is changed or SMPLY is reachable.

## Critical path (do this week)

- [ ] **WS-01** Manual Deploy UzimaX on Render from latest `main`
- [ ] **WS-02** Rotate all exposed secrets (`docs/SECRETS_ROTATION.md`); delete `scripts/.tmp-ops-secrets.json`
- [ ] **WS-03** Confirm production flags on Render; redeploy if any `VITE_*` changed
- [ ] **WS-06** Paid always-on Render **or** uptime pinger + warm-up runbook
- [ ] **WS-12** Book pilot corporate buyer + large supplier (longest lead time)
- [ ] **WS-13** Confirm Supabase backups/PITR; commission Kenyan advocate for Privacy/Terms

## After secrets + deploy

```bash
curl -s https://uzimax.onrender.com/api/v1/health
API_URL=https://uzimax.onrender.com/api/v1 DEMO_PASSWORD=<rotated> npm run smoke:tenant-isolation
API_URL=https://uzimax.onrender.com/api/v1 DEMO_PASSWORD=<rotated> npm run test:authz
DATABASE_URL=<hosted> npm run verify:db
```

## Answers still needed (from plan §11)

1. Always-on hosting vs warm-up only?
2. Custom domains now or defer?
3. Which pilot orgs / dates?
4. Named settlement agent + notify path?
5. Fee model rules?
6. Scope Phase 3 (Horizon C) commercially?
7. Advocate availability?

## Explicitly not unpaid engineering

Horizons **C** and **D** (live bank rails, real NSE, KYC vendors, MFA, full true-sale counsel packs) require change orders — see `docs/IOU_EXCHANGE_FULL_SYSTEM_FINISH_PLAN.md`.
