# E2E results — SPV offer scenarios (4 Dec 2026)

Local stack: Docker Postgres/Redis · API `:8787` · portal `:5173` · demo OTP on.  
Runner: `npx tsx scripts/smoke-spv-offer-scenarios.ts` (+ `npm run smoke:dual` + SPV Offers UI spot-check).

## Verdict

**All planned scenarios S1–S5 passed** from first IOU create through escrow disbursement release.

| ID | Scenario | Make offer? | Assignment type | Final status | Result |
|----|----------|-------------|-----------------|--------------|--------|
| S1 | Path A standard (buyer post → supplier opt-in) | No | `standard_confirmation` | `disbursed` | PASS |
| S2 | Path B standard (supplier list → buyer verify) | No | `standard_confirmation` | `disbursed` | PASS |
| S3 | Negotiated (offer → supplier accept OTP → buyer consent OTP) | Yes | `negotiated_offer` | `disbursed` | PASS |
| S4 | Hybrid (bid on `awaiting_opt_in` → opt-in consumes offer) | Yes | `negotiated_offer` | `disbursed` | PASS (after fix) |
| S5 | Partner API Path A (`POST /external/invoices` + `/external/opt-ins`) | No | `standard_confirmation` | `disbursed` | PASS |
| — | `npm run smoke:dual` | No | standard both paths | assigned/pending | PASS |
| — | UI `/spv/offers` | — | Available shows Make offer | — | PASS |

Example IOUs from the successful run: S1 `IOU-KE-2026-00066-4`, S2 `…00067-3`, S3 `…00068-2`, S4 `…00069-1`, S5 `…00070-8`.

## Who must use IOUX vs who does not

| Actor / activity | Must use IOUX? | Notes from E2E |
|---|---|---|
| SPV | Yes (portal) | Registry / Offers (negotiated) / Escrow release |
| Admin | Yes | Orgs, programmes, invites |
| Supplier checker | Portal **or** partner API | S1/S3/S4 portal OTP; S5 `POST /external/opt-ins` with `actorEmail` — vendor never opens IOUX |
| Buyer checker / signatory | Yes for Path B verify + negotiated consent | S2 verify OTP; S3 consent OTP (signatory required) |
| Partner (AfyaX) | API when Model A | S5 used demo key `uzima_afyax_demo_key_9c2e1b7f` |
| Credit agreement / order | No | Outside IOUX (AfyaX/ERP) before IOU push |
| Bank standing orders / real cash | No | Reference + SimplyPay / bank; IOUX records escrow |

**Product rule confirmed:** Make offer is only required on the **negotiated** track. Path A/B standard (and AfyaX S5) skip Offers and go straight to Assignments/Escrow.

## Bug found and fixed during E2E

**S4 hybrid failure:** after SPV `POST /offers`, invoice status became `offer_received`. Supplier opt-in then called `createAssignment` → `pending_settlement`, which is **not** a legal transition from `offer_received` (`VALID` only allows `offer_accepted | listed | cancelled`).

**Fix** in [`server/services/core.ts`](../server/services/core.ts) `respondToOptIn`: when a pending/accepted offer is consumed and status is `offer_received`, transition to `offer_accepted` before creating the assignment.

## Programme constraint observed

Offers must sit in programme discount band (**350–650 bps** / 3.5–6.5%). Bids at 2.5% / 3% were rejected; E2E uses 4.5% / 5%.

## How to re-run

```bash
docker compose up -d
npm run db:setup          # or migrate + seed
npm run dev:api           # :8787
npm run dev               # :5173
npx tsx scripts/smoke-spv-offer-scenarios.ts
npm run smoke:dual
```

Demo logins: `buyer@` / `supplier@` / `spv@` / `admin@ioux.africa` · password `Uzima2026!`.

## Not fully exercised

- **S6** verification-waived programme rule (skipped unless `/admin/programs` waive configured).
- **Scenario D** early buyer remittance before purchase (Wave 7 / remittance doc).
