# SMPLY Pay — IOUX integration

**Docs:** [Overview](https://smplypay.com/docs) · [API reference](https://smplypay.com/docs/api-reference)  
**API base:** `https://api.smplypay.com` (dashboard `https://smplypay.com` is separate)

---

## Auth (HMAC)

Every request:

| Header | Value |
|--------|--------|
| `X-Api-Key-Id` | Key id |
| `X-Timestamp` | Unix seconds |
| `X-Nonce` | Fresh random hex (never reuse) |
| `X-Signature` | HMAC-SHA256 hex of canonical string |

Canonical string (newline-separated):

```
{timestamp}\n{METHOD}\n{path_and_query}\n{nonce}\n{body}
```

Body is exact raw UTF-8 (empty string for GET).

---

## Two credential tiers

| Tier | Env / storage | Can do |
|------|----------------|--------|
| **Partner key** | `SIMPLYPAY_API_KEY_ID` + `SIMPLYPAY_API_SECRET` | `POST /api/v1/partner/accounts`, extra wallets, rotate unclaimed keys |
| **Account key** | Sealed on `wallets.psp_api_key_*` after partner create | Balance, transfers, escrow, deposits, withdrawals |

Partner key **must not** be used for transfers. IOUX creates a managed SMPLY account per org, stores the returned account key (AES-GCM sealed), then transfers with that key.

---

## Env

```bash
SIMPLYPAY_MODE=live          # off | sandbox | live
SIMPLYPAY_BASE_URL=https://api.smplypay.com
SIMPLYPAY_API_KEY_ID=...     # partner key id
SIMPLYPAY_API_SECRET=...     # partner secret (shown once)
SIMPLYPAY_WEBHOOK_URL=https://<public-host>/api/v1/webhooks/simplypay
# SIMPLYPAY_WEBHOOK_SECRET=  # optional fallback; prefer per-account secret from create
# SIMPLYPAY_CREDENTIALS_KEY= # optional; defaults to hash of JWT_SECRET
```

---

## IOUX behaviour

| Action | SMPLY call |
|--------|------------|
| Link org wallet | `POST /api/v1/partner/accounts` → store `user_id`, `wallet_id`, sealed `api_key_*` |
| Reuse AfyaX wallet | `POST /parties` with `walletId` / `wallet_id` → link existing `psp_wallet_id` |
| Balance | `GET /api/v1/wallets/:id/balance` (account key) |
| Disburse / repay | `POST /api/v1/wallets/:source/transfers` (account key) |
| STK deposit | `POST /api/v1/wallets/:id/deposits/stk` → IOUX `POST /wallets/me/deposits/stk` |
| Paybill instructions | `GET /api/v1/wallets/:id/deposits/paybill` → IOUX `GET /wallets/me/deposits/paybill` |
| Inbound events | `POST /api/v1/webhooks/simplypay` — verify HMAC with webhook secret |

Admin smoke: `GET /api/v1/settlement/simplypay/smoke` (partner HMAC should return **403** on a user route, not **401**).

---

## Migration

`supabase/migrations/20261117120000_simplypay_and_settlement.sql` — wallet PSP columns + `payment_intents` + settlement defaults.

---

## Ops notes

1. Copy partner key into Render env (never commit).  
2. Set `SIMPLYPAY_WEBHOOK_URL` to a **public HTTPS** URL (SMPLY rejects private/localhost).  
3. Tell Sule your Render egress IPs if they enable partner IP allowlist.  
4. Rotate partner key if it was exposed in chat/screenshots after go-live.
