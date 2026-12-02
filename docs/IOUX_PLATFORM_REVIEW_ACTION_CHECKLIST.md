# IOUX Platform Review — Action Checklist

**Source:** Platform review call (David Sule + Alfred Mulinge) + meeting summary  
**Next review:** Tuesday from 4:00 PM  
**Approach agreed:** Incremental — fix confirmed high-priority gaps first, confirm with David, then next tranche. Do not implement everything blind.

**Priority legend**
| Tag | Meaning |
|-----|---------|
| P0 | Blockers / shared payments spine — do first |
| P1 | Core workflow correctness this sprint |
| P2 | UX / docs / compliance polish |
| P3 | Design decisions / later automation |

---

## How to use this list

1. Work **P0 → P1 → P2**.  
2. Anything waiting on David’s doc is marked **⏳ blocked on David**.  
3. Check boxes as done; note PR / date in the Notes column mentally or under each item.  
4. Share a short progress update to the IOUX group before Tuesday.

---

# P0 — SimplyPay / shared PSP (highest priority)

David’s framing: **AfyaX + IOUX must share one PSP**. SimplyPay is the reference ecosystem (already on M-Pesa Daraja; KCB + Airtel planned). Real money, not fake simulation.

### Architecture / design (decide before coding deep)

- [ ] **P0.1** Review SimplyPay API surface vs IOUX needs: deposits, balances, withdrawals, withdrawal batches, escrow, fees, wallet transfers, transaction history, events/webhooks, delivery verification  
- [ ] **P0.2** Write / agree **shared-wallet onboarding design**  
  - Same buyer onboarded in AfyaX → wallet exists at PSP — how does IOUX reuse credentials / wallet IDs?  
  - Vendor onboard in AfyaX auto-creates wallet — how does IOUX receive those wallet credentials?  
  - SPV account in IOUX → wallet at same PSP → settlements wallet-to-wallet  
- [ ] **P0.3** Define identity mapping: AfyaX party ↔ IOUX org ↔ SimplyPay wallet / account keys  
- [x] **P0.4** Reviewed `AfyaX_IOUX_Repayments_Recommendations.pdf` — servicer remittance, listed/unsold payment-update, R4–R11 shipped (`docs/AFYAX_REPAYMENTS_IMPLEMENTATION.md`)  
- [ ] **P0.5** Decide settlement rails for MVP: wallet→wallet vs external bank transfer vs both  
- [x] **P0.6** Kill-switch / config: automatic vs manual payment mode — Admin → Integrations (`/settlement/automation`) 

### SimplyPay implementation spine

- [x] **P0.7** Env + secrets scaffold for SimplyPay (sandbox first): API base, keys, webhook signing, callback URLs — **awaiting real values from Sule**  
- [x] **P0.8** Wallet create / link API + ensure-on-transfer (`POST /settlement/link-wallet/:orgId`) — live link needs keys  
- [x] **P0.9** **Disbursement = PSP payment when configured**  
  - On SPV escrow release → SimplyPay transfer (else simulated ledger)  
  - Persist PSP / local transaction id on payment registry + receipt  
  - Fail loudly if PSP fails when mode ≠ off  
- [x] **P0.10** **Buyer repayment paths** (both built)  
  - Manual: bank ref → submit → vendor/SPV confirm or reject → update balances  
  - Automatic: pay-with-wallet → auto-confirm when balance sufficient  
- [x] **P0.11** Webhooks: SimplyPay → IOUX (`POST /webhooks/simplypay`) — event shapes to align with OpenAPI  
- [x] **P0.12** Outbound to partner (AfyaX): disbursement + payment_updated lifecycle already emitted; confirm lifecycle URL with Sule  
- [ ] **P0.13** End-to-end sandbox test: SPV disburse → supplier sees money → buyer repay (manual + wallet) → SPV/IOUX/AfyaX all show same receipt — **blocked on keys**

### Pre-purchase repayment edge cases (from call — do not skip)

- [x] **P0.14** Servicer remittance + payment_intents: remittance webhook, unremitted collections, listed/unsold cap  
- [x] **P0.15** “Payments to confirm” UI on supplier/SPV Payments + intent statuses  
- [ ] **P0.16** SPV visibility polish for listed-but-unpurchased IOUs with prior partial repayments — after David’s doc

---

# P0 / P1 — Documents that must be generated (and signed)

David was explicit: purchase note alone is not enough; payments + signed docs + schedules must show everywhere.

### Document types

| # | Document | When generated | Where it must appear | Status from call |
|---|----------|----------------|----------------------|------------------|
| D1 | **Registered invoice** (originating) | On list / from partner | IOU detail, listing, download | Exists — keep + deep-link |
| D2 | **Payment / installment schedule** | On credit IOU create / list | Listing notification, IOU detail, buyer, vendor, SPV review | **Must surface in IOUX** |
| D3 | **Purchase note** | On assignment / disbursement | IOU detail, payments context | Generated — OK |
| D4 | **Payment receipt** (disbursement) | On successful SPV disbursement | Payments module, payment registry, supplier portal, partner webhook, IOU detail | **Missing / not propagated** |
| D5 | **Payment receipt** (buyer repayment / collection) | On confirmed buyer payment | Same surfaces + installment progress | Partial / unclear |
| D6 | **Signed invoice / receipt / purchase note** | On generate/print/download | Profile signature applied to PDF | **Not in IOUX yet** |
| D7 | **Opt-in / offer / consent confirmation artifacts** | On OTP accept | Notifications + audit (email with doc where legal needs) | Email exists; harden |

### Checklist — documents & signatures

- [ ] **D1** Confirm registered invoice download from IOU detail + listings  
- [ ] **D2** Attach / display **installment schedule** on IOUX listing + IOU detail (amounts, due dates, status)  
- [ ] **D2b** Include schedule in listing / opt-in notifications to SPV & supplier  
- [ ] **D3** Keep purchase note on disbursement; link it from IOU detail + payments  
- [ ] **D4** Generate **disbursement payment receipt** (amount, time, txn/receipt no., parties, IOU id)  
- [ ] **D4b** Show that receipt in: Payments module, payment registry, supplier portal “credit payments received”, partner/order module via webhook  
- [ ] **D5** Generate / show **collection receipts** per buyer payment; update outstanding balance on IOU detail  
- [ ] **D6** Profile: upload / draw **digital signature** (per org / signatory)  
- [ ] **D6b** Apply signature automatically when generating invoice / purchase note / receipt PDFs  
- [ ] **D7** On disbursement and on collection: email parties with the relevant PDF attached (legal/tax advice TBD — at least receipt + purchase note)  
- [ ] **D8** IOU detail “Documents” strip: invoice · schedule · purchase note · receipts (all downloadable)  

---

# P1 — Workflow correctness (from live walkthrough)

### Opt-in (partner → IOUX)

- [ ] **W1** Partner (AfyaX) **Opt-in button** that calls IOUX API directly (no “log into IOUX, find invoice, OTP, bounce back” as the only path)  
- [ ] **W2** OTP: either IOUX emails OTP and partner collects it, or partner receives OTP hint via secure API — document the chosen pattern  
- [ ] **W3** After supplier opt-in: status = awaiting SPV disbursement / pending settlement — **must not sit in Offers as “make offer”**  

### Offers vs escrow (clarify UX + logic)

- [ ] **W4** Offers tab = IOUs **open to bid** (supplier not yet opted-in/sold on that path)  
- [ ] **W5** Opted-in / pending settlement → **Escrow / Assignments**, not Offers  
- [ ] **W6** Fix offer submit → supplier inbox visibility (5% offer in call did not land clearly)  
- [ ] **W7** Document & implement **approval scenarios** David listed:  
  1. Pre-agreed credit terms → IOU generated → vendor submits → no extra buyer approval  
  2. Path needing supplier opt-in / sell confirmation before SPV money  
  3. Optional: buyer approval / opt-in to invoice before SPV  
  4. Negotiated SPV offer → supplier accepts → (buyer consent if required)  

### Escrow / disbursement / collection

- [ ] **W8** Separate **disbursement** (SPV → supplier) from **repayment/collection** (buyer → SPV/vendor path)  
- [ ] **W9** Escrow UI: installment columns — schedule, paid, remaining, next due  
- [ ] **W10** Stop treating “Release disbursement” as the only “payment”; fire real PSP + receipt + partner update  
- [ ] **W11** Collection recording supports underpay / overpay / apply overpay to next installment  

### Visibility / deep links (UX David insisted on)

- [ ] **W12** Standard **View IOU details** from every list: Offers, Assignments, Escrow, Registry, Payments  
- [ ] **W13** IOU detail shows: parties, line items / originating invoice, schedule, payments history, docs, outstanding balance  
- [ ] **W14** Improve Make Offer modal (call: popup clipped / looks bad)  

### Payments registry & reconciliation

- [ ] **W15** Every disbursement appears in **Payments** + payment registry  
- [ ] **W16** Every buyer repayment appears on IOU detail + payments registry  
- [ ] **W17** Supplier portal shows SPV disbursement as received credit payment  
- [ ] **W18** Partner order module updated (pending → paid / partial) via webhook — no silent “disbursed but partner doesn’t know”  

---

# P2 — Documentation, logs, hosting

### API docs

- [ ] **DOC1** Complete partner API docs: request/response schemas, status codes, error shapes (buyer + supplier + SPV-relevant)  
- [ ] **DOC2** Host at **docs.ioux.africa** (or agreed host)  
- [ ] **DOC3** Access: **authentication required** (David preference — proprietary PSP/integration IP; not fully public like SimplyPay’s marketing docs)  
- [ ] **DOC4** Cover opt-in from partner, listing, payment-update, purchase/disbursement webhook, OTP flows  

### Audit / compliance

- [ ] **LOG1** Per-user activity log: sign-in/out, IP, key actions (scoped — user cannot see others’ logs)  
- [ ] **LOG2** Admin: system-wide activity + API request log (IP, route, status) within legal share limits  
- [ ] **LOG3** System error monitoring view for operators  
- [ ] **LOG4** Align retention / export with Kenya DPA expectations (policy note, not only UI)  

---

# P3 — Scale / product direction (track, don’t block SimplyPay)

- [ ] **F1** Config flags: auto-disburse / auto-collect on|off  
- [ ] **F2** Long-term: Registry & Escrow become review surfaces; happy path mostly automated  
- [ ] **F3** Credit-scoring inputs from installment performance (later)  
- [ ] **F4** KCB / Airtel via SimplyPay when David’s endpoints ready (IOUX consumes SimplyPay, not each bank directly unless agreed)  

---

# Owner split

### Alfred (IOUX)

| Priority | Items |
|----------|--------|
| P0 | SimplyPay review + wallet/onboarding design + real disbursement/repay + webhooks |
| P0/P1 | Documents D2–D8; payment receipts; digital signatures |
| P1 | Opt-in API from partner; offers vs escrow fix; IOU detail everywhere; payment history |
| P1 | Approval scenario write-up + implementation plan |
| P2 | API docs on docs.ioux.africa (auth); activity/audit logs |
| Process | Ship small batches; update David; prepare Tuesday 4pm review; post meeting outcomes to group |

### David (Sule)

| Priority | Items |
|----------|--------|
| P0 | Send technical doc on repayment/collection/reconciliation + SimplyPay capabilities |
| P0 | Confirm shared PSP / wallet credential rules with Githuku / programme |
| Test | Continue end-to-end testing; note gaps vs final report |
| Process | Group update; Tuesday review from 4pm |

---

# Suggested build order (this week → next)

1. **SimplyPay sandbox connect** + wallet mapping sketch (P0.1–P0.3, P0.7–P0.8)  
2. **Fix disbursement truth**: release → PSP (or honest stub with txn id) → receipt → partner webhook → payments registry / supplier view (P0.9, W8, W15–W18, D4)  
3. **Installment schedule on IOUX** + payment history on IOU detail (D2, W9, W13, D5)  
4. **Partner opt-in button API** (W1–W2)  
5. **Offers vs escrow routing** + offer inbox bug (W4–W6)  
6. **Digital signature on PDFs** (D6)  
7. **API docs host + auth** (DOC1–DOC3)  
8. **Activity / audit logs** (LOG1–LOG3)  
9. Deep SimplyPay repay + pre-purchase remittance model after David’s doc (P0.4, P0.14–P0.16)

---

# Tuesday review agenda (prep)

- [ ] Demo: one IOU listed → opt-in → disbursement with **visible receipt** in IOUX + partner  
- [ ] Show installment schedule on IOU detail  
- [ ] SimplyPay status: what’s live in sandbox vs still design  
- [ ] Open questions from David’s doc (if received)  
- [ ] Agree next tranche: wallet repay + docs.ioux.africa + audit logs  

---

# One-line summary for the WhatsApp group

> Platform review done. Priority this week: SimplyPay/shared-wallet design + make disbursement/payment receipts reconcile across IOUX ↔ partner (not simulation-only), surface installment schedules & payment history on IOU detail, fix offers-vs-escrow, then docs + audit logs. Next call Tuesday 4pm.
