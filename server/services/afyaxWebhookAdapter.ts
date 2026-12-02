/**
 * Maps IOUX lifecycle events to AfyaX webhook payloads (Sule spec + repayments note R4/R10).
 * Purchase: POST {base}/api/v1/iou/purchase — signed with X-IOUX-Signature / X-IOUX-Timestamp.
 *
 * DvS alignment (Githuku): purchase webhook fires on iou.disbursed only —
 * payment and assignment complete together at escrow settlement.
 */

export const AFYAX_PURCHASE_EVENTS = ['iou.disbursed'] as const;
export const AFYAX_LIFECYCLE_EVENTS = [
  'iou.created',
  'iou.status_changed',
  'iou.payment_updated',
  'iou.settled',
  'iou.overdue',
  'iou.defaulted',
  'iou.listing_cancelled',
] as const;

export type AfyaxPaymentMethod = 'mpesa' | 'bank' | 'wallet';

/** R4 richer purchase body — existing fields retained for backward compatibility. */
export interface AfyaxPurchasePayload {
  event?: string;
  eventId?: string;
  buyer_name: string;
  ioux_id: string;
  spvOrgId?: string;
  payment_method: AfyaxPaymentMethod;
  amount: number;
  faceValue?: number;
  outstandingAtPurchase?: number;
  discountRate?: number;
  purchasedAt?: string;
  disbursedAt?: string;
  phone_number?: string;
  transaction_id?: string;
  bank_reference?: string;
  bank_name?: string;
  remittance?: {
    accountName: string;
    bank: string;
    accountNumber: string;
    reference: string;
  };
}

export interface AfyaxIntegrationUrls {
  sandboxBaseUrl?: string | null;
  productionBaseUrl?: string | null;
  sandboxWebhookUrl?: string | null;
  productionWebhookUrl?: string | null;
  sandboxLifecycleWebhookUrl?: string | null;
  productionLifecycleWebhookUrl?: string | null;
  activeEnvironment: 'sandbox' | 'production';
}

const PURCHASE_PATH = '/api/v1/iou/purchase';

function trimSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

function envPurchaseUrl(env: 'sandbox' | 'production'): string | null {
  const explicit = env === 'production'
    ? process.env.AFYAX_PRODUCTION_PURCHASE_URL
    : process.env.AFYAX_SANDBOX_PURCHASE_URL;
  if (explicit?.trim()) return explicit.trim();

  const base = env === 'production'
    ? process.env.AFYAX_PRODUCTION_BASE_URL
    : (process.env.AFYAX_SANDBOX_BASE_URL || 'https://app.smplystore.com');
  if (!base?.trim()) return null;
  return `${trimSlash(base.trim())}${PURCHASE_PATH}`;
}

export function resolveAfyaxPurchaseUrl(cfg: AfyaxIntegrationUrls): string | null {
  const env = cfg.activeEnvironment;
  const explicit = env === 'production' ? cfg.productionWebhookUrl : cfg.sandboxWebhookUrl;
  if (explicit) {
    const u = explicit.trim();
    if (u.includes('/iou/purchase')) return u;
    return `${trimSlash(u)}${PURCHASE_PATH}`;
  }
  const base = env === 'production' ? cfg.productionBaseUrl : cfg.sandboxBaseUrl;
  if (!base) return envPurchaseUrl(env);
  return `${trimSlash(base)}${PURCHASE_PATH}`;
}

export function resolveAfyaxLifecycleUrl(cfg: AfyaxIntegrationUrls): string | null {
  const env = cfg.activeEnvironment;
  return env === 'production'
    ? cfg.productionLifecycleWebhookUrl || null
    : cfg.sandboxLifecycleWebhookUrl || null;
}

/** AfyaX purchase webhook fires once at DvS settlement (disbursement). */
export function shouldSendAfyaxPurchase(eventType: string): boolean {
  return eventType === 'iou.disbursed';
}

export function skipAfyaxPurchaseForAssignedWhenAcquired(
  _eventType: string,
  _extra?: Record<string, unknown>,
): boolean {
  return false;
}

function remittanceInstructions(iouRegistryId: string) {
  const accountName = process.env.SPV_REMITTANCE_ACCOUNT_NAME || 'IOU Exchange Capital SPV';
  const bank = process.env.SPV_REMITTANCE_BANK || '';
  const accountNumber = process.env.SPV_REMITTANCE_ACCOUNT_NUMBER || '';
  if (!bank && !accountNumber) return undefined;
  return {
    accountName,
    bank: bank || 'TBD',
    accountNumber: accountNumber || 'TBD',
    reference: iouRegistryId,
  };
}

export function buildAfyaxPurchasePayload(
  invoicePayload: Record<string, unknown>,
  extra?: Record<string, unknown>,
  opts?: { defaultPaymentMethod?: AfyaxPaymentMethod; bankName?: string; eventId?: string },
): AfyaxPurchasePayload | null {
  const iouxId = String(invoicePayload.iouRegistryId || '');
  if (!iouxId) return null;

  // AfyaX `buyer_name` = SPV that acquired the receivable on IOUX (not the obligor pharmacy).
  const spv = invoicePayload.spv as { id?: string; name?: string } | null;
  const buyer = invoicePayload.buyer as { name?: string } | null;
  const buyerName = spv?.name || String(extra?.spvName || '') || buyer?.name || 'Unknown SPV';

  const assignment = invoicePayload.assignment as {
    id?: string;
    purchasePrice?: number | null;
    assignedAt?: string | Date | null;
  } | null;

  const faceValue = Number(invoicePayload.faceValue || 0);
  const listedAmount = Number(invoicePayload.listedAmount ?? faceValue);
  const outstandingAtPurchase = Number(
    extra?.outstandingAtPurchase
    ?? (invoicePayload as { metadata?: { outstandingBalance?: number } }).metadata?.outstandingBalance
    ?? listedAmount
    ?? faceValue,
  );

  // Disbursed amount to supplier (purchase price), not listing ask.
  const disbursedAmount = Number(
    extra?.settlementAmount
    ?? extra?.purchasePrice
    ?? assignment?.purchasePrice
    ?? listedAmount,
  );
  if (!(disbursedAmount > 0) && !(listedAmount > 0)) return null;

  // AfyaX historically validated `amount` against listing ask — keep listed/face as amount
  // unless an explicit purchaseWebhookAmount override is set; include faceValue + outstanding separately (R4).
  const amount = Number(
    extra?.purchaseWebhookAmount
    ?? invoicePayload.listedAmount
    ?? invoicePayload.faceValue
    ?? disbursedAmount,
  );
  if (!(amount > 0)) return null;

  const paymentMethod = (opts?.defaultPaymentMethod || 'bank') as AfyaxPaymentMethod;
  const paymentRef = String(
    extra?.paymentReference
    ?? extra?.iouxTransactionId
    ?? extra?.escrowLegId
    ?? assignment?.id
    ?? iouxId,
  );
  const reference = paymentRef.startsWith('IOUX-') ? paymentRef : `IOUX-TXN-${paymentRef.replace(/-/g, '').slice(0, 12)}`;

  const purchasedAt = extra?.purchasedAt
    ? String(extra.purchasedAt)
    : assignment?.assignedAt
      ? new Date(assignment.assignedAt).toISOString()
      : new Date().toISOString();
  const disbursedAt = extra?.disbursedAt ? String(extra.disbursedAt) : new Date().toISOString();

  let discountRate: number | undefined;
  if (extra?.discountRate != null) {
    discountRate = Number(extra.discountRate);
  } else if (faceValue > 0 && disbursedAmount > 0) {
    discountRate = Math.round((1 - disbursedAmount / faceValue) * 10000) / 100;
  }

  const payload: AfyaxPurchasePayload = {
    event: 'iou.disbursed',
    eventId: opts?.eventId,
    buyer_name: buyerName,
    ioux_id: iouxId,
    spvOrgId: spv?.id || String(extra?.spvOrgId || '') || undefined,
    payment_method: paymentMethod,
    amount: Math.round(amount * 100) / 100,
    faceValue: Math.round(faceValue * 100) / 100,
    outstandingAtPurchase: Math.round(outstandingAtPurchase * 100) / 100,
    discountRate,
    purchasedAt,
    disbursedAt,
    transaction_id: reference,
  };

  const remittance = remittanceInstructions(iouxId);
  if (remittance) payload.remittance = remittance;

  if (paymentMethod === 'mpesa') {
    payload.phone_number = process.env.AFYAX_DEFAULT_MPESA_PHONE || undefined;
  } else if (paymentMethod === 'bank') {
    payload.bank_reference = reference;
    if (opts?.bankName) payload.bank_name = opts.bankName;
  }

  return payload;
}
