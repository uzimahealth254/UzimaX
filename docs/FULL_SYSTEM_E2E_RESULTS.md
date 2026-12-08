# Full-system E2E results (join → finish)

**Date:** 4 Dec 2026 (local)  
**Runner:** `npm run smoke:full-matrix` → [`scripts/smoke-full-system-matrix.ts`](../scripts/smoke-full-system-matrix.ts)  
**Matrix:** [`FULL_SYSTEM_SCENARIO_MATRIX.md`](./FULL_SYSTEM_SCENARIO_MATRIX.md)  
**Stack:** Docker Postgres/Redis · API `:8787` · portal `:5173` · `ALLOW_DEMO_OTP` · `AFYAX_WEBHOOK_SECRET` for settle · `ENABLE_SIMULATED_WALLET=false`

## Verdict

**24 / 24 matrix cases passed** — no open gaps on the tested surface.

Happy paths finish at **`settled`**. Join rails, the KYC trade gate, declines, withdraw, waive, partial sale, Scenario D, kill switch, packaging, matured→defaulted, the automatic maturity scan, and multi-SPV debit were all exercised green.

**Run mode:** the matrix uses the simulated ledger for escrow transfers (`SIMPLYPAY_MODE=off`). `.env` in this workspace sets `SIMPLYPAY_MODE=live`; with that value the matrix fails closed (502 `psp_unavailable`) because the test organisations have no linked SMPLY wallets. Run it with `SIMPLYPAY_MODE=off` in the process environment.

---

## Heatmap

| ID | Scenario | Finish | Result |
|----|----------|--------|--------|
| J2+J3 | Admin create orgs + invite + change password | active login | **PASS** |
| J6+J7 | Partner `POST /parties` + `POST /users` | created (supplier off-portal) | **PASS** |
| J4+J5 | Access request → approve → accept-invite | accepted | **PASS** |
| J8 | Credential invite claim | claimed API key | **PASS** |
| HP-A1 | Path A standard | `settled` | **PASS** |
| HP-A2 | Path B standard | `settled` | **PASS** |
| HP-A3 | Negotiated offer | `settled` | **PASS** |
| HP-A4 | Hybrid bid + opt-in | `settled` | **PASS** |
| HP-A5 | API Path A (AfyaX opt-in) | `settled` | **PASS** |
| HP-A6 | API Path B | `settled` | **PASS** |
| HP-V2 | Verification waived → negotiated | `settled` | **PASS** |
| HP-P1 | Partial `listedAmount` | `settled` | **PASS** |
| NP-1 | Opt-in decline | `opt_in_declined` | **PASS** |
| NP-2 | Buyer verify reject | `buyer_rejected` | **PASS** |
| NP-3 | Offer decline | reopens `listed` | **PASS** |
| NP-4 | Consent decline | reopens `listed` | **PASS** |
| NP-5 | Partner withdraw | `cancelled` | **PASS** |
| NP-15 | Scenario D early repay then sell | `settled` | **PASS** |
| NP-7 | Kill switch | escrow release **423** | **PASS** |
| HP-K1 | Packaging after assign | `packaged` | **PASS** |
| NP-13 | Matured → defaulted via lifecycle API | `defaulted` | **PASS** |
| NP-14 | Maturity scan: disbursed past due → matured | `matured` | **PASS** |
| HP-M1 | Multi-SPV offer + assignment SPV debit | `disbursed` (SPV2 balance dropped) | **PASS** |
| KYC-G1 | Supplier with KYC not verified cannot be put on an IOU | `403 kyc_not_verified` | **PASS** |

### UI spot-check (Wave 5)

| Check | Result |
|-------|--------|
| `/accept-invite` password form | PASS |
| `/spv/offers` copy: settle from Escrow, not Offers | PASS |
| Offers Available shows Make offer; Accepted/Closed separate | PASS |
| Unauthenticated `/buyer/post-iou` → login | PASS |

---

## Who uses IOUX (confirmed in runs)

| Path | Supplier on IOUX? | Buyer on IOUX? | SPV | Partner API |
|------|-------------------|----------------|-----|-------------|
| HP-A1 / A2 / A3 / A4 / V2 / P1 | Portal OTP | Portal (post / verify / consent) | Escrow | — |
| HP-A5 | **No** (`/external/opt-ins`) | Optional | Escrow | Yes |
| HP-A6 | API create | Portal verify | Escrow | Yes |
| Join J6+J7 | Optional | Optional | — | Yes |

---

## Bugs fixed during this matrix

1. **Offer / consent decline stuck status** — decline now transitions invoice back to `listed` ([`server/routes/api.ts`](../server/routes/api.ts)); `offer_accepted → listed` added to `VALID` ([`server/services/core.ts`](../server/services/core.ts)).
2. **Hybrid opt-in after bid** — already fixed earlier (`offer_received` → `offer_accepted` before assign).
3. **Kill switch audit 500** — `resourceId: 'settlement_automation'` was not a UUID; audit now uses `resourceId: null`.
4. **Verification waive with duplicate programmes** — supplier-list path now uses `resolveActiveProgramme` instead of first-match `find`.
5. **AfyaX demo API key scopes** — seed now includes `users:write` / `users:read` ([`server/db/seed.ts`](../server/db/seed.ts)).
6. **Demo invite tokens** — when `ALLOW_DEMO_OTP`, access-request approve and credential-invite create return `inviteToken` for automated E2E.
7. **Multi-SPV settlement debit** — `completeAssignmentSettlement` debits `asgn.spvOrgId` (offer SPV), not the first SPV from `getSpvOrg()`.
8. **Matured / defaulted ops path** — `POST /invoices/:id/lifecycle` (admin/spv) + `POST /admin/lifecycle/mark-matured`; admin wallet `GET/POST /admin/wallets/:orgId` for funding/assert when simulated wallet is off.

---

## Out of scope (not matrix failures)

| Item | Detail |
|------|--------|
| Automatic `defaulted` | Scheduler moves disbursed → matured only; default decision stays an ops call via `POST /invoices/:id/lifecycle` |
| Live SimplyPay funded settle | Needs partner keys and linked wallets; matrix runs against the simulated ledger |

---

## Re-run

```bash
docker compose up -d
npm run db:setup   # if needed
npm run dev:api
npm run smoke:full-matrix
```
