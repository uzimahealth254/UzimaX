# Discount / purchase-price methodology (finding 2.3)

## Default formula (no negotiated SPV offer)

```
recommendedDiscount% = 4 + (tenorDays / 30) × 0.35
```

Then clamped to the active programme discount band (`discountBandMinBps`–`discountBandMaxBps`).

Example: ~21 day tenor → `4 + 0.35×0.7 ≈ 4.25%` — that is why reviewers often see **4.25%**. It is a **calculated default**, not a hard-coded commercial rate.

Code: `server/lib/pricing.ts` → `priceReceivable()`.

## Who configures it

| Layer | Who | Where |
|-------|-----|--------|
| Formula base / tenor spread | Platform (env/code defaults) | `baseRate` 4, `tenorSpreadPer30d` 0.35 |
| Programme band | Admin / programme owner | Programme fee band fields |
| Negotiated offer | SPV (then supplier accept) | `POST /offers` → purchase price is authoritative |

## Supplier confirmation display

Before opt-in / offer accept, the supplier sees:

- Face value
- Discount rate (%)
- Discount amount
- Net proceeds (after fee share where applicable)

When an SPV offer exists, that offer’s purchase price **replaces** the formula quote (finding 2.4).
