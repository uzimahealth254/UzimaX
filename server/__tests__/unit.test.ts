import { describe, it, expect } from 'vitest';
import crypto from 'crypto';
import { generateIOURegistryId, isValidIOURegistryId, luhnCheckDigit } from '../lib/iouId.ts';
import { checkProgramCapacity, computeTenorDays, priceReceivable } from '../lib/pricing.ts';
import {
  canonicalizeAssignmentType,
  toAssignmentTrack,
} from '../lib/assignmentTracks.ts';
import {
  packageTotals,
  weightedAvgDiscountBps,
  weightedAvgTenorDays,
} from '../lib/packageMetrics.ts';
import { attachAfyaxOutboundAuth, signOutboundWebhook } from '../services/platformWebhooks.ts';
import { verifyWebhookSignature, webhookTimestampToMs } from '../lib/security.ts';
import {
  buildAfyaxPurchasePayload,
  resolveAfyaxPurchaseUrl,
  shouldSendAfyaxPurchase,
  skipAfyaxPurchaseForAssignedWhenAcquired,
} from '../services/afyaxWebhookAdapter.ts';

describe('AfyaX purchase webhook adapter', () => {
  it('resolves purchase URL from base URL', () => {
    const url = resolveAfyaxPurchaseUrl({
      sandboxBaseUrl: 'https://manager.smplystore.com',
      activeEnvironment: 'sandbox',
    });
    expect(url).toBe('https://manager.smplystore.com/api/v1/iou/purchase');
  });

  it('falls back to env purchase URL when integration row has null URLs', () => {
    process.env.AFYAX_SANDBOX_PURCHASE_URL = 'https://manager.smplystore.com/api/v1/iou/purchase';
    const url = resolveAfyaxPurchaseUrl({
      sandboxBaseUrl: null,
      sandboxWebhookUrl: null,
      activeEnvironment: 'sandbox',
    });
    expect(url).toBe('https://manager.smplystore.com/api/v1/iou/purchase');
  });

  it('builds purchase payload with bank reference and SPV as buyer_name', () => {
    const payload = buildAfyaxPurchasePayload({
      iouRegistryId: 'IOU-KE-2024-00060-0',
      faceValue: 500000,
      listedAmount: 500000,
      buyer: { name: 'Mercy Life Pharmacy' },
      spv: { name: 'IOUX SPV Limited' },
      assignment: { id: 'abc-123-def', purchasePrice: 475000 },
    }, { assignmentId: 'abc-123-def', paymentReference: 'IOUX-TXN-abc12345' }, { defaultPaymentMethod: 'bank' });
    expect(payload).toMatchObject({
      buyer_name: 'IOUX SPV Limited',
      ioux_id: 'IOU-KE-2024-00060-0',
      payment_method: 'bank',
      amount: 500000,
      transaction_id: 'IOUX-TXN-abc12345',
    });
    expect(payload?.bank_reference).toBe('IOUX-TXN-abc12345');
  });

  it('skips assigned when acquired will follow', () => {
    expect(skipAfyaxPurchaseForAssignedWhenAcquired('iou.assigned', { offerId: 'x' })).toBe(false);
    expect(shouldSendAfyaxPurchase('iou.disbursed')).toBe(true);
    expect(shouldSendAfyaxPurchase('iou.assigned')).toBe(false);
  });
});

describe('inbound AfyaX payment HMAC', () => {
  const secret = 'test-afyax-webhook-secret-min-16';
  const body = '{"iouRegistryId":"IOU-KE-2026-00001-0","amountPaid":1,"outstandingBalance":0}';

  it('accepts unix seconds timestamps from the Sule doc', () => {
    process.env.AFYAX_WEBHOOK_SECRET = secret;
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = crypto.createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex');
    expect(() => verifyWebhookSignature(body, sig, ts)).not.toThrow();
    expect(webhookTimestampToMs(ts)).toBe(Number(ts) * 1000);
  });

  it('accepts millisecond timestamps', () => {
    process.env.AFYAX_WEBHOOK_SECRET = secret;
    const ts = String(Date.now());
    const sig = crypto.createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex');
    expect(() => verifyWebhookSignature(body, `sha256=${sig}`, ts)).not.toThrow();
  });

  it('rejects bad HMAC even with a fresh timestamp', () => {
    process.env.AFYAX_WEBHOOK_SECRET = secret;
    const ts = String(Math.floor(Date.now() / 1000));
    expect(() => verifyWebhookSignature(body, 'deadbeef', ts)).toThrow(/Invalid webhook signature/);
  });
});

describe('outbound webhook signing', () => {
  it('produces stable HMAC hex', () => {
    const sig = signOutboundWebhook('{"a":1}', 'test-secret', '1234567890');
    expect(sig).toMatch(/^[a-f0-9]{64}$/);
    expect(signOutboundWebhook('{"a":1}', 'test-secret', '1234567890')).toBe(sig);
  });

  it('attaches SMPLY Store key id + api key + signature', () => {
    const prevId = process.env.AFYAX_OUTBOUND_KEY_ID;
    const prevSecret = process.env.AFYAX_OUTBOUND_API_KEY;
    process.env.AFYAX_OUTBOUND_KEY_ID = 'ikid_test';
    process.env.AFYAX_OUTBOUND_API_KEY = 'iks_test_secret';
    const headers: Record<string, string> = {};
    attachAfyaxOutboundAuth(headers, '{"x":1}', '1700000000');
    expect(headers['X-Key-Id']).toBe('ikid_test');
    expect(headers['X-Api-Key']).toBe('iks_test_secret');
    expect(headers['X-Signature']).toBe(signOutboundWebhook('{"x":1}', 'iks_test_secret', '1700000000'));
    process.env.AFYAX_OUTBOUND_KEY_ID = prevId;
    process.env.AFYAX_OUTBOUND_API_KEY = prevSecret;
  });
});

describe('IOU registry IDs', () => {
  it('generates valid Luhn-checked IDs', () => {
    const id = generateIOURegistryId({ year: 2026, seq: 42 });
    expect(id).toMatch(/^IOU-KE-2026-00042-\d$/);
    expect(isValidIOURegistryId(id)).toBe(true);
  });

  it('rejects tampered check digits', () => {
    const id = generateIOURegistryId({ year: 2026, seq: 7 });
    const bad = id.slice(0, -1) + (id.endsWith('0') ? '1' : '0');
    expect(isValidIOURegistryId(bad)).toBe(false);
  });

  it('luhn is deterministic', () => {
    expect(luhnCheckDigit('202600007')).toBe(luhnCheckDigit('202600007'));
  });
});

describe('pricing & programmes', () => {
  it('computes tenor days', () => {
    expect(computeTenorDays('2026-01-01', '2026-01-31')).toBe(30);
  });

  it('prices receivable within band', () => {
    const r = priceReceivable({
      faceValue: 1_000_000,
      tenorDays: 90,
      band: { discountMin: 4, discountMax: 8, maxTenorDays: 180 },
    });
    expect(r.offerPrice).toBeLessThan(1_000_000);
    expect(r.withinBand).toBe(true);
  });

  it('blocks over-capacity programmes', () => {
    const check = checkProgramCapacity(900_000, 1_000_000, 200_000);
    expect(check.ok).toBe(false);
    expect(check.remaining).toBe(100_000);
  });

  it('allows within capacity', () => {
    expect(checkProgramCapacity(100_000, 1_000_000, 200_000).ok).toBe(true);
  });
});

describe('assignment tracks (WS hybrid)', () => {
  it('maps legacy types to canonical tracks', () => {
    expect(toAssignmentTrack('opt_in_auto')).toBe('standard_confirmation');
    expect(toAssignmentTrack('supplier_originated_auto')).toBe('standard_confirmation');
    expect(toAssignmentTrack('offer_consent')).toBe('negotiated_offer');
    expect(canonicalizeAssignmentType('opt_in_auto')).toBe('standard_confirmation');
    expect(canonicalizeAssignmentType('negotiated_offer')).toBe('negotiated_offer');
  });
});

describe('package metrics (WS-16)', () => {
  it('matches hand-calculated weighted tenor and discount', () => {
    // 1m @ 30d + 3m @ 90d → tenor = (30m + 270m) / 4m = 75
    expect(weightedAvgTenorDays([
      { faceValue: 1_000_000, tenorDays: 30 },
      { faceValue: 3_000_000, tenorDays: 90 },
    ])).toBe(75);

    // 1m @ 500bps + 1m @ 700bps → 600
    expect(weightedAvgDiscountBps([
      { faceValue: 1_000_000, discountBps: 500 },
      { faceValue: 1_000_000, discountBps: 700 },
    ])).toBe(600);
  });

  it('sums package totals', () => {
    expect(packageTotals([
      { faceValue: 100, purchasePrice: 95 },
      { faceValue: 200, purchasePrice: 180 },
    ])).toEqual({ totalFaceValue: 300, totalPurchasePrice: 275 });
  });
});
