# Full settlement flow (local + live)

## What was built for the desk

| Surface | What |
|---------|------|
| Admin → Integrations | Kill switch, auto flags, **org wallet table**, Link / Link all, Test partner HMAC |
| Wallet page (all roles) | SMPLY link status + KES balance when linked |
| Buyer → Payments | Bank confirm + wallet repay |
| Supplier/SPV/Admin → Payments | Payments to confirm |
| PDFs / emails | Formal IOUX brand |
| `npm run smoke:settlement` | Partner status + branded PDF sample |
| docs.ioux.africa | Seeded; DNS pending |

## Local full path (simulated / no cash)

1. `npm run dev` + `npm run dev:api`  
2. `SIMPLYPAY_MODE=off` in `.env` for pure local ledger, **or** `live` with keys (partner create still hits SMPLY)  
3. Create/list an IOU → opt-in / offer → assignment → Escrow pending leg  
4. Release disbursement → Payments shows disbursement + receipt PDF  
5. Buyer Pay (manual) → supplier Confirm → receipt updates  

`npm run smoke:settlement` checks adapter + PDF without walking UI.

## Live funded path (KES)

1. Admin → Integrations → **Link wallet** on **SPV**, **supplier**, (optional) **buyer**  
2. On smplypay.com, fund the **SPV** managed wallet (not Alfred’s empty personal dashboard)  
3. Escrow → Release disbursement  
4. Confirm supplier credit + IOUX Payments + receipt  
5. Buyer repay: wallet (needs buyer top-up) or manual bank + confirm  

## Wallet who-is-who

- **SPV** — fund this for disbursements  
- **Supplier** — receives  
- **Buyer** — fund only for wallet repay demos  
