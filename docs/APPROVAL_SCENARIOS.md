# IOU approval / sale scenarios (from platform review)

Engineering must support these as **explicit paths**, not one assumed sequence.

## Scenario A — Pre-agreed credit terms (AfyaX-style)

1. Buyer already has a credit agreement with vendor → can order on credit.  
2. Order creates IOU automatically (no separate buyer “approve IOU” step).  
3. Vendor **submits / lists** to IOUX (or lists for sale).  
4. Vendor **opts in / sells** (portal or `POST /external/opt-ins`).  
5. Assignment → **Escrow** disbursement (not Offers make-offer).

## Scenario B — Negotiated SPV offer first

1. IOU is **listed / verified / offer_received** (open to bid).  
2. SPV makes offer (discount / purchase price) from **Offers**.  
3. Supplier accepts offer (OTP) → may open buyer consent if negotiated.  
4. On acceptance path → assignment / pending settlement → Escrow.

## Scenario C — Buyer verification / consent path

1. Some programmes require buyer verification or assignment consent before SPV money.  
2. Buyer completes OTP verification/consent.  
3. Then assignment + Escrow.

## Scenario D — Early buyer repayments before SPV purchase

1. Buyer may repay vendor **before** SPV buys the IOU.  
2. Vendor holds cash; IOUX must later know **already remitted** vs still owed to SPV.  
3. Requires SimplyPay + David’s remittance doc (Wave 7).

## UI routing rule

| State | Where it lives |
|-------|----------------|
| Open to bid (`listed`, `verified`, `offer_received`) | **Offers** |
| Supplier sold / opted in (`pending_settlement`, assigned…) | **Assignments / Escrow** |
| Never show opted-in paper as “Make offer” |

## Partner integration

- Prefer AfyaX **Opt-in button** → `POST /api/v1/external/opt-ins` (API key `invoices:write`).  
- Avoid forcing vendors to bounce through IOUX UI for every opt-in.
