# Email draft — Sule David (remaining items)

**To:** David Sule  
**Subject:** IOUX repayments build complete — a few items to close UAT / go-live

---

Hi David,

Thank you for the repayments note (`AfyaX_IOUX_Repayments_Recommendations.pdf`) and the clarification on wallet reuse, STK/paybill deposits, and IP whitelisting.

We have implemented the IOUX side of that note, including:

- Payment-update for listed/unsold IOUs (balance + listed-amount / offer cap)
- Unix-seconds **and** milliseconds on the payment HMAC
- Signed, richer purchase webhook (R4 fields + `X-IOUX-Signature` / `X-IOUX-Timestamp`)
- Remittance webhook + unremitted collections read
- Payment reversal + `GET /ious/{id}/payments`
- `installments` on invoice intake
- Status events: settled / overdue / defaulted / listing cancelled
- PATCH listed amount + withdraw listing
- `wallet_id` on party registration
- STK + paybill deposit hooks against SMPLY

To finish joint UAT and go-live alignment, please send or confirm the following:

### 1. AfyaX lifecycle webhook URLs
Sandbox and production URLs where IOUX should POST non-purchase events  
(`iou.settled`, `iou.overdue` / `iou.defaulted`, `iou.listing_cancelled`, and other lifecycle events).

Please also confirm the purchase paths are still:

- Sandbox: `https://manager.smplystore.com/api/v1/iou/purchase`
- Production: `https://vendor.afyax.health/api/v1/iou/purchase`

### 2. Signature check on purchase
Confirm AfyaX will verify the purchase webhook with  
`X-IOUX-Signature` = HMAC-SHA256 of `timestamp.rawBody` (same pattern as payment-update), using the shared webhook secret.

### 3. Joint R1 payment-update UAT
Please book a short session (or send a window) to run the 10 cases in §5 of your note on production / shared test, so item 9 can move from Configured to Pass.

### 4. Timestamp switch
We already accept Unix **seconds** and milliseconds. Tell us when AfyaX will switch back to seconds-only so we can treat that as the permanent contract.

### 5. Remittance terms (for vendor UI)
What should we show vendors for hand-over to the SPV?

- Frequency / deadline (e.g. weekly, or within 48 hours of collection)
- Any minimum remittance amount

(We will load the SPV bank account details on our side into the purchase webhook `remittance` block.)

### 6. Ready to call from AfyaX
When convenient, please confirm AfyaX will start calling:

- `POST /api/v1/webhooks/remittance`
- `POST /api/v1/webhooks/payment-reversal`
- `GET /api/v1/ious/{iouRegistryId}/payments`
- `GET /api/v1/suppliers/{supplierOrgId}/collections?status=unremitted`

Once we have (1)–(3), we can run the funded end-to-end: SPV disburse → supplier credit → buyer repay → remittance → settled event, with matching receipts on both sides.

Thanks,  
Alfred Mulinge  
IOUX

---

### Copy-paste plain text

```
Subject: IOUX repayments build complete — a few items to close UAT / go-live

Hi David,

Thank you for the repayments note (AfyaX_IOUX_Repayments_Recommendations.pdf) and the clarification on wallet reuse, STK/paybill deposits, and IP whitelisting.

We have implemented the IOUX side of that note, including:

- Payment-update for listed/unsold IOUs (balance + listed-amount / offer cap)
- Unix-seconds and milliseconds on the payment HMAC
- Signed, richer purchase webhook (R4 fields + X-IOUX-Signature / X-IOUX-Timestamp)
- Remittance webhook + unremitted collections read
- Payment reversal + GET /ious/{id}/payments
- installments on invoice intake
- Status events: settled / overdue / defaulted / listing cancelled
- PATCH listed amount + withdraw listing
- wallet_id on party registration
- STK + paybill deposit hooks against SMPLY

To finish joint UAT and go-live alignment, please send or confirm:

1) AfyaX lifecycle webhook URLs (sandbox + production) for iou.settled, iou.overdue / iou.defaulted, iou.listing_cancelled, and other lifecycle events.
   Also confirm purchase paths are still:
   - Sandbox: https://manager.smplystore.com/api/v1/iou/purchase
   - Production: https://vendor.afyax.health/api/v1/iou/purchase

2) Confirm AfyaX will verify the purchase webhook with X-IOUX-Signature = HMAC-SHA256 of timestamp.rawBody (same pattern as payment-update), using the shared webhook secret.

3) Book a short window to run the 10 payment-update UAT cases in §5 of your note, so item 9 can move from Configured to Pass.

4) Tell us when AfyaX will switch HMAC timestamps back to Unix seconds (we already accept both).

5) Remittance terms for vendor UI: frequency/deadline (e.g. weekly or within 48h of collection), and any minimum amount. (We will load SPV bank details on our side into the purchase webhook remittance block.)

6) Confirm AfyaX will call when ready:
   - POST /api/v1/webhooks/remittance
   - POST /api/v1/webhooks/payment-reversal
   - GET /api/v1/ious/{iouRegistryId}/payments
   - GET /api/v1/suppliers/{supplierOrgId}/collections?status=unremitted

Once we have (1)–(3), we can run the funded end-to-end: SPV disburse → supplier credit → buyer repay → remittance → settled event, with matching receipts on both sides.

Thanks,
Alfred Mulinge
IOUX
```
