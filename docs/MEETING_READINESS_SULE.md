# Meeting readiness — David Sule / AfyaX (updated)

**Updated:** 14 Dec 2026 (post remaining-items close-out)

## Just finished on IOUX (this session)

| Item | Change |
|------|--------|
| **N1** Vendor Activity + API | Partner `opt_in.api` / `offer.api_*` audits now set `orgId = supplierOrgId` so Organisation activity shows AfyaX-driven actions |
| **N3** Failed webhooks | Outbound delivery failures write `webhook.delivery_failed` into audit for platform + buyer + supplier orgs; Admin Integrations still has delivery table + retry |
| **#5** Payment updates out | `applyPaymentUpdate` now emits `iou.payment_updated` (delivered when lifecycle URL + event enabled on the integration) |
| **#11** Configurable buyer approval | Programme flag `requireBuyerSaleConsent` (default true). Admin → Programmes can skip negotiated buyer OTP when AfyaX already holds commitment. Portal + partner offer-accept honour it |
| **#12** Escrow separation | SPV/Admin nav relabelled **PSP settlement**; page copy states escrow is external (PSP/bank), IOUX only records legs |
| **#10 / #13** Pricing | Already documented in `docs/PRICING_DISCOUNT.md` — formula + fee split (not a silent bug) |

## Migration

`server/db/migrations/0007_buyer_sale_consent.sql` is applied on boot via `ensureSchema`.

## Still needs Sule / joint demo (not code)

1. Funded SMPLY wallet top-up + keys for live money path  
2. AfyaX lifecycle webhook URLs (sandbox + prod) so `iou.payment_updated` / settled actually land  
3. Outbound API key / signature confirm for purchase webhook  
4. Live OTP email/SMS proof on production (demo OTP is local/dev only)  
5. ~~SPV offer submit error~~ — **Fixed 15 Dec**: null/NaN discount payload, human programme-band errors (e.g. 3.50%–6.50%), enriched offers for supplier Opt-in inbox  


## Demo script for the call

1. Admin → Programmes → show **Buyer sale consent** toggle  
2. Supplier opt-in modal → face / discount / fees / net  
3. Partner API: `POST /external/opt-ins` then vendor **Organisation activity** shows `opt_in.api`  
4. SPV offer → supplier accept → (consent or skip per programme) → **PSP settlement** / Complete purchase  
5. Admin → Integrations → webhook deliveries (success or failed with audit trail)

## Docs to hand over

- `docs/PRICING_DISCOUNT.md`  
- `docs/AFYAX_API_FOR_SULE.md` / Partner API handbook PDF in `docs/exports/`  
- `docs/FULL_SYSTEM_E2E_RESULTS.md`  
- This file  
