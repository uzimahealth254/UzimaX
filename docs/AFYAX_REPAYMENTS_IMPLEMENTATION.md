# AfyaX repayments & servicing — IOUX implementation

Source: `docs/AfyaX_IOUX_Repayments_Recommendations.pdf` (David Sule, 6 Nov 2026) + email feedback (wallet reuse, STK/paybill, remittance).

## Status vs recommendations

| # | Item | Status |
|---|------|--------|
| R1 | UAT payment-update scenarios | Ready on IOUX — joint prod run with AfyaX still open |
| R2 | Unix-seconds HMAC timestamps | Done (`webhookTimestampToMs` accepts seconds + ms) |
| R3 | Payment-update on listed/unsold + cap listed/offers | Done (`applyPaymentUpdate`) |
| R4 | Signed richer purchase webhook | Done (`X-IOUX-Signature` + R4 fields) |
| R5 | Remittance webhook + unremitted collections | Done |
| R6 | Extra payment-update fields + returned balance | Done |
| R7 | Payment reversal | Done `POST /webhooks/payment-reversal` |
| R8 | `GET /ious/:id/payments` | Done |
| R9 | `installments` / `installmentSchedule` on intake | Done |
| R10 | `iou.settled` / overdue / defaulted / listing_cancelled | Done |
| R11 | PATCH listedAmount + withdraw listing | Done |
| R12–R14 | Perf / error codes / buyer notices | Partial (error codes on new paths; notices already servicer-aligned) |

## Email extras (not numbered in PDF)

| Item | Status |
|------|--------|
| Prefer existing `wallet_id` on `POST /parties` | Done — links `wallets.psp_wallet_id` |
| STK deposit | Done — `POST /wallets/me/deposits/stk` |
| Paybill deposit instructions | Done — `GET /wallets/me/deposits/paybill` |
| Render egress IP whitelist | Not required if Key-Id/Secret present (per Sule) |

## Endpoints (AfyaX-facing)

```
POST /api/v1/webhooks/payment-update          # signed
POST /api/v1/webhooks/remittance              # signed (R5)
POST /api/v1/webhooks/payment-reversal        # signed (R7)
GET  /api/v1/ious/:iouRegistryId/payments     # R8
GET  /api/v1/suppliers/:supplierOrgId/collections?status=unremitted
POST /api/v1/parties                          # optional walletId / wallet_id
POST /api/v1/external/invoices                # installments alias (R9)
PATCH /api/v1/external/invoices/:invoiceId    # listedAmount (R11)
POST /api/v1/external/invoices/:invoiceId/withdraw
```

Outbound to AfyaX: purchase `POST …/iou/purchase` now includes `event`, `eventId`, `faceValue`, `outstandingAtPurchase`, `purchasedAt`, `disbursedAt`, `discountRate`, optional `remittance`, and is HMAC-signed.

## Remittance terms (for AfyaX vendor UI)

Set on IOUX / Render:

```bash
SPV_REMITTANCE_ACCOUNT_NAME=IOU Exchange Capital SPV
SPV_REMITTANCE_BANK=...
SPV_REMITTANCE_ACCOUNT_NUMBER=...
```

Frequency/deadline (product): **weekly or within 48h of collection** — confirm with SPV ops; IOUX records remittance when AfyaX posts `POST /webhooks/remittance`.

## Migration

`supabase/migrations/20261117180000_servicer_remittance.sql`

## Answers to PDF §6 (IOUX positions)

1. **Payment-update before purchase:** Yes. Outstanding is stored; listed amount + open offers are capped (R3).
2. **idempotencyKey:** Globally unique on `payment_updates.afyax_reference`; length 8–128.
3. **Servicer model:** Confirmed — buyer pays supplier; remittance to SPV is separate.
4. **Remittance account:** Via env above; minimum amount TBD with SPV.
5. **Balance mismatch:** IOUX stores AfyaX-reported outstanding; R8 lets AfyaX detect drift.
6. **R10 events:** Same lifecycle webhook URL (or purchase URL only for disbursed).
7. **Seconds timestamps:** Accepted now; AfyaX can switch when ready.
