# WhatsApp — copy/paste to Sule David

```
Hi David — quick ask so we can close the remaining IOUX / AfyaX / SMPLY gaps before Tuesday.

We already have:
• SMPLY partner key live on IOUX (HMAC + partner account create verified)
• Disbursement + repay (manual confirm + wallet) scaffolded on IOUX
• Webhook URL registered in env: https://uzimax.onrender.com/api/v1/webhooks/simplypay

Need from you:

1) Wallet identity decision
When a buyer/vendor already has a SMPLY wallet via AfyaX, should IOUX reuse that same wallet_id on the IOUX org, or create a twin IOUX-managed wallet?

2) AfyaX lifecycle webhook URL(s)
Sandbox + production endpoints for non-purchase events:
iou.created / iou.payment_updated / iou.disbursed / iou.settled
(Purchase path we already have.)

3) Funded E2E test window
Can you top up a Demo IOUX / SPV SMPLY wallet with a small KES amount so we can run:
SPV disburse → supplier credit → buyer repay (manual + wallet) → same receipt on AfyaX + IOUX?

4) Pre-purchase remittance note — received (`AfyaX_IOUX_Repayments_Recommendations.pdf`); IOUX R3–R11 + remittance/STK/paybill/wallet_id shipped
How should IOUX treat money the buyer already paid the vendor *before* SPV purchase?
• Where does the balance sit?
• What does SPV pay / receive on purchase?
• How do partials + over/under pay apply across instalments?

5) Partner IP allowlist (if you enable it on SMPLY)
Which egress IPs should we whitelist for Render → api.smplypay.com?

Thanks — once 1–3 are in we can demo live rails Tuesday.
```
