# Email draft — Sule David (follow-up findings response)

**To:** David Sule  
**Subject:** IOUX updates from your follow-up findings — ready for retest (need webhook key)

---

Hi David,

Thank you for the follow-up review (`AfyaX_IOUX_Follow_Up_System_Review_Findings.pdf`) and for the sandbox webhook update.

We have applied the IOUX-side fixes against that document and your note on `app.smplystore.com`. In summary:

### Done on IOUX

1. **Sandbox purchase webhook** now targets  
   `https://app.smplystore.com/api/v1/iou/purchase`  
   Outbound calls already send `X-IOUX-Signature` / `X-IOUX-Timestamp`. We also support sending **`X-Api-Key`** once you share the key.

2. **Supplier opt-in from AfyaX (finding 2.1)**  
   - `POST /api/v1/external/opt-ins` (optional `offerId`)  
   - `POST /api/v1/external/offers/{offerId}/respond`  
   - `GET /api/v1/external/ious/{iouRegistryId}/offers`

3. **Offer price authority (2.4)** — an accepted/pending SPV offer is now the price shown and used in opt-in / assignment (not the old face-value formula).

4. **Multiple SPV offers (2.5)** — competing offers are listed; accepting one closes the others; offers are included on IOU detail API responses.

5. **4.25% discount (2.3)** — documented: default formula is **4% + 0.35% per 30 days of tenor**, then clamped to the programme band. That is why ~21-day paper often shows ~4.25%. Negotiated offers override the formula.

6. **Payments (2.7–2.9)** — supplier-visible purchase payments; credit/debit + category on the Payments registry; escrow kept as hold/release, payments as posted cash events.

7. **Activity logs (2.15–2.16)** — dedicated Admin Activity Logs page, plus organisation activity in buyer / supplier / SPV portals.

8. Earlier repayments work remains in place (payment-update, remittance, reversal, STK/paybill, `wallet_id` reuse, signed purchase payload).

### Please send / confirm

1. **View-once link** with the webhook **API key / HMAC secret** so we can set `AFYAX_OUTBOUND_API_KEY` (and confirm if the signing secret differs from the one we already share).

2. **Lifecycle webhook URL(s)** on `app.smplystore.com` for non-purchase events (`iou.settled`, overdue/defaulted, listing cancelled), if different from the purchase path.

3. A short **retest window** for:
   - partner opt-in / offer accept from AfyaX  
   - offer price shown correctly through confirmation  
   - signed purchase webhook to the new sandbox URL  
   - payment-update UAT cases (your earlier §5 list)

Once we have the key, we can fire a test purchase webhook to the new endpoint and walk the critical findings with you end-to-end.

Thanks,  
Alfred Mulinge  
IOUX

---

### Copy-paste plain text

```
Subject: IOUX updates from your follow-up findings — ready for retest (need webhook key)

Hi David,

Thank you for the follow-up review (AfyaX_IOUX_Follow_Up_System_Review_Findings.pdf) and for the sandbox webhook update.

We have applied the IOUX-side fixes against that document and your note on app.smplystore.com. In summary:

Done on IOUX

1) Sandbox purchase webhook now targets https://app.smplystore.com/api/v1/iou/purchase
   Outbound calls already send X-IOUX-Signature / X-IOUX-Timestamp. We also support sending X-Api-Key once you share the key.

2) Supplier opt-in from AfyaX (finding 2.1)
   - POST /api/v1/external/opt-ins (optional offerId)
   - POST /api/v1/external/offers/{offerId}/respond
   - GET /api/v1/external/ious/{iouRegistryId}/offers

3) Offer price authority (2.4) — an accepted/pending SPV offer is now the price shown and used in opt-in / assignment (not the old face-value formula).

4) Multiple SPV offers (2.5) — competing offers are listed; accepting one closes the others; offers are included on IOU detail API responses.

5) 4.25% discount (2.3) — documented: default formula is 4% + 0.35% per 30 days of tenor, then clamped to the programme band. That is why ~21-day paper often shows ~4.25%. Negotiated offers override the formula.

6) Payments (2.7–2.9) — supplier-visible purchase payments; credit/debit + category on the Payments registry; escrow kept as hold/release, payments as posted cash events.

7) Activity logs (2.15–2.16) — dedicated Admin Activity Logs page, plus organisation activity in buyer / supplier / SPV portals.

8) Earlier repayments work remains in place (payment-update, remittance, reversal, STK/paybill, wallet_id reuse, signed purchase payload).

Please send / confirm

1) View-once link with the webhook API key / HMAC secret so we can set AFYAX_OUTBOUND_API_KEY (and confirm if the signing secret differs from the one we already share).

2) Lifecycle webhook URL(s) on app.smplystore.com for non-purchase events (iou.settled, overdue/defaulted, listing cancelled), if different from the purchase path.

3) A short retest window for:
   - partner opt-in / offer accept from AfyaX
   - offer price shown correctly through confirmation
   - signed purchase webhook to the new sandbox URL
   - payment-update UAT cases (your earlier §5 list)

Once we have the key, we can fire a test purchase webhook to the new endpoint and walk the critical findings with you end-to-end.

Thanks,
Alfred Mulinge
IOUX
```
