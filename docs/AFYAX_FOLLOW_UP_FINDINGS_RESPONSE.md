# AfyaX follow-up system review — IOUX response

Source: `docs/AfyaX_IOUX_Follow_Up_System_Review_Findings.pdf` + David emails (23 Nov / 27 Nov 2026).

## Webhook / sandbox

| Item | Status |
|------|--------|
| Sandbox base → `https://app.smplystore.com` | Done |
| Purchase URL → `https://app.smplystore.com/api/v1/iou/purchase` | Done |
| Outbound `X-IOUX-Signature` | Done |
| Outbound `X-Key-Id` + `X-Api-Key` + `X-Signature` (view-once Store key) | Done — wired from `SMPLY_API_KEY` / `SMPLY_API_SECRET` |

## Findings map

| # | Finding | Priority | IOUX status |
|---|---------|----------|-------------|
| 2.1 | Supplier opt-in API | CRITICAL | Done |
| 2.2 | SMPLY PAY simulation | HIGH | Done |
| 2.3 | Unclear 4.25% discount | HIGH | Done — see `docs/PRICING_DISCOUNT.md` |
| 2.4 | Offer price not in opt-in | CRITICAL | Done |
| 2.5 | Multiple SPV offers + API | CRITICAL | Done |
| 2.6 | Disbursement in purchase journey | CRITICAL | Done — **Complete purchase payment** on IOU detail releases escrow + posts payment + AfyaX webhook |
| 2.7 | Supplier payment visibility | HIGH | Done |
| 2.8 | Escrow vs payments separation | HIGH | Done |
| 2.9 | Payment categories / direction | HIGH | Done |
| 2.10 | Configurable fees | HIGH | Done — fee ledger rows appear in Payments as `commission_fee` debits |
| 2.11 | Simulated payment error | HIGH | Done — duplicate ref blocked; confirm is idempotent; failed ledger leaves intent pending |
| 2.12 | Invoice / purchase note design | HIGH | Done (formal PDF + signature stamp) — further visual polish non-blocking |
| 2.13 | Digital signature in profiles | HIGH | Done |
| 2.14 | Invoice / IOU detail views | HIGH | Done |
| 2.15 | Dedicated admin activity log | HIGH | Done |
| 2.16 | Portal activity logs | HIGH | Done |

## Email agenda close-out (14 Dec 2026)

| Agenda | Status after remaining-items pass |
|--------|-----------------------------------|
| N1 Activity + API | Done — partner audits scoped to supplier org |
| N3 Failed webhooks in logs | Done — `webhook.delivery_failed` audit for related orgs |
| #5 Outbound payment updates | Done — emit `iou.payment_updated` (needs AfyaX lifecycle URL to land) |
| #11 Configurable buyer approval | Done — `requireBuyerSaleConsent` on programmes |
| #12 Escrow vs SPV | Done framing — nav **PSP settlement**; cash still via PSP |
| SMPLY funded E2E / lifecycle URLs / live OTP | Still needs Sule |
| N2 SPV offer submit | Done — 15 Dec 2026 (null discount payload + band errors + inbox enrichment) |

Formal confirmation pack: `docs/exports/IOUX-System-Review-Response.pdf`.

See `docs/MEETING_READINESS_SULE.md`.

## Meeting-only / next call with Sule (not code blockers)

David confirmed points **2** (lifecycle URLs) and **3** (joint retest window) are for the next meeting once a time is agreed.

## Deploy checklist (Alfred)

1. Copy `SMPLY_API_KEY` / `SMPLY_API_SECRET` (or `AFYAX_OUTBOUND_*`) to **Render**
2. Confirm `AFYAX_SANDBOX_PURCHASE_URL=https://app.smplystore.com/api/v1/iou/purchase`
3. Redeploy; fire a test disbursement and confirm AfyaX receives purchase webhook
