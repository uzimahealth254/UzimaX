# Alfred — Full Build Checklist (from platform review)

**Owner:** Alfred / Cursor agent  
**Goal:** Ship every requested upgrade that is not blocked on external credentials or David’s pending doc.  
**Rule:** Ship in vertical slices; demo each slice. Ask the human only when blocked.

---

## Need from you (blockers — answer when you can)

| # | Need | Blocks |
|---|------|--------|
| 1 | SimplyPay sandbox **base URL + API keys** (and webhook signing secret if any) | Real PSP transfers |
| 2 | SimplyPay OpenAPI / docs link (or Postman) | Wallet create, escrow, transfers |
| 3 | Confirm: one shared PSP wallet per org across AfyaX+IOUX — **reuse AfyaX wallet id** or create twin? | Done — accept `wallet_id` on parties; twin still OK for third parties |
| 4 | David’s repayment/collection technical doc (when he sends it) | Done — `AfyaX_IOUX_Repayments_Recommendations.pdf` implemented (see `docs/AFYAX_REPAYMENTS_IMPLEMENTATION.md`) |
| 5 | Confirm docs host: **docs.ioux.africa** with login required — OK to proceed? | Docs hosting |
| 6 | Digital signature: **drawn pad**, **image upload**, or both? | Profile UX |

**Not blocked — building now without the above.**

---

## Build waves

### Wave 1 — Disbursement truth (START NOW)
- [x] W1.1 Insert payment registry row on escrow disbursement release
- [x] W1.2 Generate payment receipt PDF on disbursement; store as org_document
- [x] W1.3 Enrich `iou.disbursed` webhook with payment + receipts + instalment schedule
- [x] W1.4 Payments UI: show disbursements + repayments; link to IOU detail
- [x] W1.5 Supplier notifications mention receipt
- [x] W1.6 Escrow UI: “Release disbursement” + Details link (receipt toast)

### Wave 2 — Offers / Escrow / deep links
- [x] W2.1 Offers Available = bid-ready only (`listed` / `verified` / `offer_received`)
- [x] W2.2 Removed opted-in banner; callout + Escrow/Assignments links
- [x] W2.3 Align IOUDetailPage offer eligibility
- [x] W2.4 View details from Escrow, Assignments, Payments, Offers
- [x] W2.5 Offer modal already portal + max-height (verified in file)

### Wave 3 — Schedules & payment history on instruments
- [x] W3.1 Instalment schedule on SPV IOU detail (existing + empty state)
- [x] W3.2 Escrow table: instalment paid/due/next columns
- [x] W3.3 IOU detail: Payments strip + documents
- [x] W3.4 Opt-in notifications include schedule summary when present

### Wave 4 — Digital signatures
- [x] W4.1 specimenSigUrl on signatories (schema already) + patch API
- [x] W4.2 Signatories UI: upload PNG/JPG + draw pad
- [x] W4.3 Stamp on purchase note + disbursement receipt when specimen exists

### Wave 5 — Partner opt-in & offers reliability
- [x] W5.1 Documented in APPROVAL_SCENARIOS.md (`POST /external/opt-ins`)
- [x] W5.2 Partner external opt-in + webhook docs expanded in docsBodies api-map
- [x] W5.3 Supplier **Opt-in & offers inbox** shows pending SPV offers (accept/decline + OTP)
- [x] W5.4 `docs/APPROVAL_SCENARIOS.md`

### Wave 6 — Docs + audit
- [x] W6.1 Partner API docs: external opt-ins, payment-update, disbursement webhook payload
- [x] W6.3 `GET /me/activity` + Profile activity log (scoped to self)
- [x] W6.4 Admin workflow monitor already covers org/admin audit

### Wave 6 — Docs + audit
- [x] W6.1 Partner API docs expanded (external opt-ins, payment-update, disbursement)
- [x] W6.2 Auth-gated docs.ioux.africa wiring (CORS + seed done; DNS propagating)
- [x] W6.3 Per-user activity log (scoped) via `GET /me/activity`
- [x] W6.4 Admin workflow / integration activity surfaces in place

### Wave 7 — SimplyPay scaffold (live rails blocked on keys)
- [x] W7.1 Client module + env (`server/services/simplyPay.ts`, `.env.example`, `docs/SIMPLYPAY.md`)
- [x] W7.2 Wallet link API (`POST /settlement/link-wallet/:orgId` + ensure on transfer)
- [x] W7.3 Disbursement via SimplyPay transfer when configured (else simulated ledger)
- [x] W7.4 Pay-with-wallet + manual bank confirm paths (buyer UI + supplier/SPV confirm)
- [x] W7.5 Webhooks in (`/webhooks/simplypay`) + kill switch (Admin → Integrations)
- [x] W7.6 Servicer remittance model from David’s PDF (R3–R11 + STK/paybill + wallet_id reuse)

---

## Progress log

| Date | Done |
|------|------|
| 2026-11-17 | Checklist created; Wave 1–4 largely shipped (disbursement receipts, offers routing, payments UI, IOU payment strip, digital signature upload + PDF stamp). SimplyPay still blocked on keys. |
| 2026-11-17 | Wave 1–6 buildable items completed: webhook enrichment, escrow instalments, offer inbox, signature draw pad, `/me/activity`, API docs. |
| 2026-11-17 | Wave 7 scaffold 100%: SimplyPay adapter, payment intents, settlement automation UI, buyer repay + confirm flows. **Remaining = credentials + decisions from Sule/David.** |

---

## Definition of done (Tuesday demo bar)

1. Release disbursement → payment appears in Payments registry + receipt PDF on IOU docs.  
2. Offers no longer confuses opted-in paper with “Make offer”.  
3. Escrow/Payments rows deep-link to IOU detail with schedule + payment strip.  
4. SimplyPay: status report (live sandbox OR clearly blocked on keys).  
