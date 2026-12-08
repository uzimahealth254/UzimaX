# Full-system scenario matrix (join → finish)

Master review artifact for IOUX. Every E2E case is a combination of **join → origination → gate/assignment → purchase → finish**.

Related: [APPROVAL_SCENARIOS.md](./APPROVAL_SCENARIOS.md) · [E2E_SPV_OFFER_SCENARIOS_RESULTS.md](./E2E_SPV_OFFER_SCENARIOS_RESULTS.md) · runner `scripts/smoke-full-system-matrix.ts`

---

## Axes

| Axis | Values |
|------|--------|
| **Join** | J1 bootstrap admin · J2+J3 admin org+invite · J4+J5 access-request · J6+J7 partner parties/users · J8 credential-invite · J9 self API key · J10 demo seed · J11 bulk invite script |
| **Origination** | Path A portal `buyer_posted` · Path B portal `supplier_listed` · API `buyer_credit_sale` · API `supplier_list` |
| **Assignment** | `standard_confirmation` · `negotiated_offer` · hybrid (bid then opt-in) |
| **Verification** | required · waived · waive_with_commitment · waive_for_source |
| **Sale amount** | full face · partial `listedAmount` |
| **Repay** | AfyaX payment-update · manual bank · wallet · remittance webhook |
| **Finish** | `settled` · `opt_in_declined` · `buyer_rejected` · offer/consent decline · `cancelled` · `matured`/`defaulted` |

```mermaid
flowchart LR
  join[Join rail] --> origin[Origination]
  origin --> gate[Gate / assignment]
  gate --> purchase[Purchase / Escrow]
  purchase --> finish[Finish]
```

---

## Who must use IOUX

| Actor | Must use IOUX? | Notes |
|-------|----------------|-------|
| Platform admin | Yes (portal) | Orgs, invites, access queue, programmes, kill switch |
| SPV | Yes (portal) | Registry, Offers (negotiated), Escrow, Assignments, Packaging |
| Supplier checker | Portal **or** API | Opt-in / offer accept; Model A can stay on AfyaX |
| Buyer checker / signatory | Yes for Path B verify + negotiated consent | Path A post on portal; repayments often on AfyaX |
| Partner (AfyaX) | API Model A/B | Parties, users, invoices, payment-update |
| Credit order / ERP | No | Before IOU push |
| Bank / real cash | No | SimplyPay / standing-order refs only |

---

## Join scenarios (start)

| ID | Name | Who starts | Creates | Human opens IOUX? | Endpoints / surface |
|----|------|------------|---------|-------------------|---------------------|
| J1 | Bootstrap admin | Ops CLI | Platform org + admin | Yes | `scripts/create-admin.ts` |
| J2 | Admin create org | Admin | buyer/supplier/spv/platform org | Admin only | `POST /organisations` · `/admin/users` |
| J3 | Admin invite user | Admin | User + temp password | Yes (mustChangePassword) | `POST /admin/users/invite` |
| J4 | Access request | Existing org user | `user_access_requests` | Proposer already on portal | `POST /access-requests` · Team |
| J5 | Accept invite | Invitee | User sets own password | Yes `/accept-invite` | `POST /access-requests/accept` |
| J6 | Partner party upsert | AfyaX API key | Buyer/supplier org | No | `POST /parties` |
| J7 | Partner user create | AfyaX API key | User (+ optional signatory) | Optional invite email | `POST /users` |
| J8 | Credential invite | Admin → partner | API key claim once | Claim page only | `/credential-invites*` · `/claim-key` |
| J9 | Self API key | Logged-in buyer/admin | Org API key | Already on portal | `POST /api-keys` |
| J10 | Demo seed | Ops | Full cast + keys | Yes shared demo password | `npm run db:seed` |
| J11 | Bulk invite script | Ops | Same as J3 | Yes | `scripts/invite-users.ts` |

**Prerequisites before first useful IOU:** buyer + supplier orgs; actor user or partner key + `actorEmail`; programme bands if configured; Path B needs attachment; negotiated consent needs buyer signatory.

---

## Happy paths (to settled)

| ID | Name | Join typical | Origination | Assignment | Steps (summary) | Who uses IOUX |
|----|------|--------------|-------------|------------|-----------------|---------------|
| HP-A1 | Path A standard | J10 or J2+J3 | `buyer_posted` | standard | Buyer post → supplier opt-in OTP → escrow release → payment-update → **settled** | Buyer, Supplier, SPV |
| HP-A2 | Path B standard | J10 or J2+J3 | `supplier_listed` | standard | Supplier post+doc → buyer verify OTP → escrow → payment-update → **settled** | Supplier, Buyer, SPV |
| HP-A3 | Negotiated | J10 | open Path A/B | negotiated | SPV offer → supplier accept OTP → buyer consent OTP → escrow → settle | SPV, Supplier, Buyer signatory |
| HP-A4 | Hybrid | J10 | `buyer_posted` | negotiated via opt-in | Bid while awaiting_opt_in → opt-in consumes offer → escrow → settle | SPV, Supplier, Buyer |
| HP-A5 | API Path A | J6+J7 | `buyer_credit_sale` | standard | `POST /external/invoices` → `/external/opt-ins` → SPV escrow → payment-update → settle | Partner API + SPV (supplier optional) |
| HP-A6 | API Path B | J6+J7 | `supplier_list` | standard | External list → buyer verify → escrow → settle | Partner + Buyer + SPV |
| HP-V2 | Waive verify | Admin programme | Path B → `listed` | then negotiated | List with `waived` → SPV offer → accept → consent → escrow → settle | Admin, Supplier, SPV, Buyer |
| HP-P1 | Partial sale | any | Path A/B | any | `listedAmount` &lt; face through assign/disburse/settle | Same as parent path |
| HP-K1 | Packaging | after ownership | any | any | `POST /packages` → invoice `packaged` (optional) | SPV |
| HP-R1 | Settle via webhook | after disbursed | — | — | Signed `POST /webhooks/payment-update` outstanding≤0 → settled | Partner |
| HP-REM | Remittance | after sold payment | — | — | `POST /webhooks/remittance` | Partner |

---

## Negative / terminal paths

| ID | Gate | Finish | Notes |
|----|------|--------|-------|
| NP-1 | Opt-in decline | `opt_in_declined` | Supplier |
| NP-2 | Buyer verify reject | `buyer_rejected` | Reason required |
| NP-3 | Offer decline | Offer `declined` | Invoice should leave `offer_received` |
| NP-4 | Consent decline | Consent `declined` | Invoice should leave `offer_accepted` |
| NP-5 | Withdraw pre-sale | `cancelled` | `POST /external/invoices/:id/withdraw` |
| NP-6 | Programme band | 400 | Discount/tenor/exposure |
| NP-7 | Kill switch | 423 on escrow release | Admin settlement automation |
| NP-11 | Pay after settled | 400 | Idempotent / blocked |
| NP-13 | Matured → defaulted | `defaulted` | `POST /invoices/:id/lifecycle` (ops); no cron yet |
| NP-15 | Scenario D | Cap listed then sell | Payment while unsold |

---

## Status machine (invoice)

See `VALID` in `server/services/core.ts`. Live purchase path: accept → `pending_settlement` → escrow → `disbursed` → repay → `settled`. Terminal: `settled`, `opt_in_declined`, `buyer_rejected`, `defaulted`, `cancelled`.

---

## Coverage heatmap (4 Dec 2026 run)

| Family | To join | To assign | To disbursed | To settled | Declines / cancel | Mature/default |
|--------|---------|-----------|--------------|------------|-------------------|----------------|
| Join J2+J3 / J6+J7 / J4+J5 / J8 | **PASS** | — | — | — | — | — |
| HP-A1 Path A | — | PASS | PASS | **PASS** | NP-1 PASS | — |
| HP-A2 Path B | — | PASS | PASS | **PASS** | NP-2 PASS | — |
| HP-A3 Negotiated | — | PASS | PASS | **PASS** | NP-3/4 PASS | — |
| HP-A4 Hybrid | — | PASS | PASS | **PASS** | — | — |
| HP-A5 API A | — | PASS | PASS | **PASS** | NP-5 PASS | — |
| HP-A6 API B | — | PASS | PASS | **PASS** | — | — |
| HP-V2 Waive | — | PASS | PASS | **PASS** | — | — |
| Partial / Scenario D / kill / package | — | PASS | PASS | **PASS** | kill 423 PASS | — |
| NP-13 Matured → defaulted | — | PASS | PASS | — | — | **PASS** (lifecycle API) |
| HP-M1 Multi-SPV debit | — | PASS | **PASS** (SPV2 wallet) | — | — | — |

Full table: [FULL_SYSTEM_E2E_RESULTS.md](./FULL_SYSTEM_E2E_RESULTS.md).
