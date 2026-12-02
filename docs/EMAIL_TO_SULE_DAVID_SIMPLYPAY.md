# Email draft — Sule David (SimplyPay / shared PSP)

**To:** Sule David  
**Subject:** IOUX SimplyPay scaffold ready — need sandbox links + a few decisions

---

Hi David,

We’ve finished the IOUX build for everything that doesn’t need your credentials or product decisions. The platform now has:

- SimplyPay adapter (sandbox/live/off) with configurable API path templates  
- Wallet link + wallet→wallet transfer hooks on disbursement  
- Buyer repay: **manual bank (confirm/reject)** and **pay-with-wallet**  
- Settlement kill switch + automation flags in Admin → Integrations  
- Inbound webhook endpoint: `POST /api/v1/webhooks/simplypay`  
- Docs: `docs/SIMPLYPAY.md` in the repo  

Until we receive the items below, `SIMPLYPAY_MODE=off` keeps using the local simulated ledger so demos stay safe.

### Please send / confirm

**1. Sandbox credentials (links or secure share)**  
- SimplyPay sandbox **base URL**  
- **API key** (and any secondary secrets)  
- **Webhook signing secret** (HMAC)  
- Preferred auth header style if not Bearer / `X-API-Key`

**2. API documentation**  
- OpenAPI / Swagger link, or Postman collection, for:  
  - create / link wallet  
  - get balance  
  - wallet→wallet transfer  
  - escrow (if separate from transfer)  
  - event / webhook catalogue (success, fail, pending)

**3. Decisions**  
1. Shared wallet identity: when a buyer/vendor already has a SimplyPay wallet via AfyaX, should IOUX **reuse that wallet ID** on the IOUX org, or create a **twin wallet** and reconcile offline?  
2. Settlement MVP rail: **wallet→wallet only**, or also **bank payout** in v1?  
3. Auto-disburse default: **on** or **off** until sandbox is proven?  
4. Confirm inbound callback URL we should whitelist:  
   `https://<our-host>/api/v1/webhooks/simplypay`  
   (and any IP allowlist we must publish)

**4. AfyaX lifecycle (if still open)**  
- Lifecycle webhook URL for non-purchase events (`iou.created`, `iou.payment_updated`, `iou.disbursed`, `iou.settled`) — sandbox + production  
- Confirm purchase webhook paths remain:  
  - Sandbox: `https://manager.smplystore.com/api/v1/iou/purchase`  
  - Production: `https://vendor.afyax.health/api/v1/iou/purchase`

**5. When ready**  
- Your repayment / collection technical note (pre-purchase remittance, partials before SPV purchase) so we can close the remaining edge-case model without guessing.

Once we have (1)–(3), we can flip `SIMPLYPAY_MODE=sandbox` and run an end-to-end: SPV disburse → supplier wallet credit → buyer repay (manual + wallet) → same receipt on IOUX / AfyaX.

Thanks,  
Alfred

---

### Copy-paste plain text

```
Subject: IOUX SimplyPay scaffold ready — need sandbox links + a few decisions

Hi David,

We’ve finished the IOUX build for everything that doesn’t need your credentials or product decisions. The platform now has:

- SimplyPay adapter (sandbox/live/off) with configurable API path templates
- Wallet link + wallet→wallet transfer hooks on disbursement
- Buyer repay: manual bank (confirm/reject) and pay-with-wallet
- Settlement kill switch + automation flags in Admin → Integrations
- Inbound webhook: POST /api/v1/webhooks/simplypay
- Docs in repo: docs/SIMPLYPAY.md

Until we have your items below, SIMPLYPAY_MODE=off keeps the local simulated ledger.

Please send / confirm:

1) Sandbox credentials
- SimplyPay sandbox base URL
- API key (+ any secondary secrets)
- Webhook signing secret (HMAC)
- Preferred auth header style if not Bearer / X-API-Key

2) API documentation
- OpenAPI/Swagger or Postman for: create/link wallet, balance, wallet→wallet transfer, escrow (if separate), webhook event catalogue

3) Decisions
a) Reuse AfyaX SimplyPay wallet IDs on IOUX orgs, or create twin wallets?
b) MVP rail: wallet→wallet only, or also bank payout in v1?
c) Auto-disburse default: on or off until sandbox is proven?
d) Confirm whitelist for: https://<our-host>/api/v1/webhooks/simplypay (and any IP allowlist)

4) AfyaX lifecycle (if still open)
- Lifecycle webhook URLs (sandbox + production) for iou.created / payment_updated / disbursed / settled
- Confirm purchase paths still:
  Sandbox https://manager.smplystore.com/api/v1/iou/purchase
  Production https://vendor.afyax.health/api/v1/iou/purchase

5) When ready
- Repayment/collection technical note (pre-purchase remittance / partials) so we close edge cases without guessing

With (1)–(3) we flip SIMPLYPAY_MODE=sandbox and run E2E: SPV disburse → supplier credit → buyer repay (manual + wallet) → shared receipt.

Thanks,
Alfred
```
