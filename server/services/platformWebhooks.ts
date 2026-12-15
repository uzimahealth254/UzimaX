import crypto from 'crypto';
import { asc, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import * as s from '../db/schema.js';
import {
  buildAfyaxPurchasePayload,
  resolveAfyaxLifecycleUrl,
  resolveAfyaxPurchaseUrl,
  shouldSendAfyaxPurchase,
  skipAfyaxPurchaseForAssignedWhenAcquired,
  type AfyaxIntegrationUrls,
} from './afyaxWebhookAdapter.js';

export const IOUX_WEBHOOK_EVENTS = [
  'iou.created',
  'iou.status_changed',
  'iou.assigned',
  'iou.acquired',
  'iou.disbursed',
  'iou.payment_updated',
  'iou.settled',
  'iou.overdue',
  'iou.defaulted',
  'iou.listing_cancelled',
] as const;

export type IouxWebhookEvent = (typeof IOUX_WEBHOOK_EVENTS)[number];

export function signOutboundWebhook(rawBody: string, secret: string, timestamp: string): string {
  const payload = `${timestamp}.${rawBody}`;
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

/**
 * AfyaX / SMPLY Store outbound auth for /iou/purchase (and lifecycle).
 * View-once credentials: Key id (X-Key-Id) + Secret (X-Api-Key), or HMAC with the secret.
 * Env aliases: SMPLY_API_KEY / SMPLY_API_SECRET (Store integration key) or AFYAX_OUTBOUND_*.
 */
export function attachAfyaxOutboundAuth(
  headers: Record<string, string>,
  rawBody: string,
  timestamp: string,
): void {
  const keyId = (
    process.env.AFYAX_OUTBOUND_KEY_ID
    || process.env.SMPLY_API_KEY
    || process.env.AFYAX_WEBHOOK_KEY_ID
    || ''
  ).trim();
  const secret = (
    process.env.AFYAX_OUTBOUND_API_KEY
    || process.env.SMPLY_API_SECRET
    || process.env.AFYAX_WEBHOOK_API_KEY
    || ''
  ).trim();

  if (keyId) headers['X-Key-Id'] = keyId;
  if (secret) {
    // Page offers both: send secret as X-Api-Key, and/or sign the body.
    headers['X-Api-Key'] = secret;
    headers['X-Signature'] = signOutboundWebhook(rawBody, secret, timestamp);
  }
}

async function resolvePlatformOrgId(invoice: typeof s.invoices.$inferSelect): Promise<string | null> {
  if (invoice.sourcePlatformOrgId) return invoice.sourcePlatformOrgId;
  const [platform] = await db.select().from(s.organisations)
    .where(eq(s.organisations.orgType, 'platform'))
    .limit(1);
  return platform?.id || null;
}

export async function buildInvoiceWebhookPayload(
  invoiceId: string,
  extra?: Record<string, unknown>,
): Promise<Record<string, unknown> | null> {
  const [inv] = await db.select().from(s.invoices).where(eq(s.invoices.id, invoiceId)).limit(1);
  if (!inv) return null;

  const [buyer] = await db.select().from(s.organisations).where(eq(s.organisations.id, inv.buyerOrgId)).limit(1);
  const [supplier] = await db.select().from(s.organisations).where(eq(s.organisations.id, inv.supplierOrgId)).limit(1);
  let platformName: string | null = null;
  if (inv.sourcePlatformOrgId) {
    const [p] = await db.select().from(s.organisations).where(eq(s.organisations.id, inv.sourcePlatformOrgId)).limit(1);
    platformName = p?.name || null;
  }

  const [asgn] = await db.select().from(s.assignments).where(eq(s.assignments.invoiceId, inv.id)).limit(1);
  let spv: { id: string; uzimaPartyId: string | null; name: string } | null = null;
  if (asgn?.spvOrgId) {
    const [spvOrg] = await db.select().from(s.organisations).where(eq(s.organisations.id, asgn.spvOrgId)).limit(1);
    if (spvOrg) {
      spv = { id: spvOrg.id, uzimaPartyId: spvOrg.uzimaPartyId, name: spvOrg.name };
    }
  }

  const installments = await db.select().from(s.installmentSchedules)
    .where(eq(s.installmentSchedules.invoiceId, inv.id))
    .orderBy(asc(s.installmentSchedules.installmentNo));
  const paymentRows = await db.select().from(s.paymentUpdates)
    .where(eq(s.paymentUpdates.invoiceId, inv.id));
  const latestDisbursement = paymentRows
    .filter((p) => p.source === 'escrow_disbursement')
    .sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime())[0];
  const docs = await db.select().from(s.orgDocuments).where(eq(s.orgDocuments.invoiceId, inv.id));
  const receiptDocs = docs
    .filter((d) => d.docType === 'payment_receipt')
    .map((d) => ({ id: d.id, fileUrl: d.fileUrl, uploadedAt: d.uploadedAt, orgId: d.orgId }));

  return {
    invoiceId: inv.id,
    iouRegistryId: inv.iouRegistryId,
    status: inv.status,
    listingStatus: inv.listingStatus,
    origin: inv.origin,
    faceValue: Number(inv.faceValue),
    listedAmount: inv.listedAmount != null ? Number(inv.listedAmount) : Number(inv.faceValue),
    currency: inv.currency,
    issueDate: inv.issueDate,
    dueDate: inv.dueDate,
    invoiceNumber: inv.invoiceNumber,
    poReference: inv.poReference,
    sourcePlatformOrgId: inv.sourcePlatformOrgId,
    sourcePlatformName: platformName,
    buyer: buyer ? { id: buyer.id, uzimaPartyId: buyer.uzimaPartyId, afyaxId: buyer.afyaxId, name: buyer.name } : null,
    supplier: supplier ? { id: supplier.id, uzimaPartyId: supplier.uzimaPartyId, afyaxId: supplier.afyaxId, name: supplier.name } : null,
    spv,
    assignment: asgn ? {
      id: asgn.id,
      assignmentType: asgn.assignmentType,
      purchasePrice: asgn.purchasePrice != null ? Number(asgn.purchasePrice) : null,
      assignedAt: asgn.assignedAt,
      status: asgn.status,
      spvOrgId: asgn.spvOrgId,
    } : null,
    installmentSchedule: installments.map((row) => ({
      installmentNo: row.installmentNo,
      dueDate: row.dueDate,
      amount: Number(row.amount),
      interestAmount: Number(row.interestAmount || 0),
      charges: Number(row.charges || 0),
      paidAmount: Number(row.paidAmount || 0),
      status: row.status,
    })),
    payment: latestDisbursement ? {
      kind: 'disbursement',
      amountPaid: Number(latestDisbursement.amountPaid),
      outstandingBalance: Number(latestDisbursement.outstandingBalance),
      reference: latestDisbursement.afyaxReference,
      paymentMethod: latestDisbursement.paymentMethod,
      receivedAt: latestDisbursement.receivedAt,
    } : null,
    receipts: receiptDocs,
    updatedAt: inv.updatedAt,
    ...extra,
  };
}

type DeliveryPlan = {
  targetUrl: string;
  rawBody: string;
  headers: Record<string, string>;
  storedPayload: Record<string, unknown>;
};

function cfgToUrls(cfg: typeof s.platformIntegrations.$inferSelect): AfyaxIntegrationUrls {
  return {
    sandboxBaseUrl: cfg.sandboxBaseUrl,
    productionBaseUrl: cfg.productionBaseUrl,
    sandboxWebhookUrl: cfg.sandboxWebhookUrl,
    productionWebhookUrl: cfg.productionWebhookUrl,
    sandboxLifecycleWebhookUrl: cfg.sandboxLifecycleWebhookUrl,
    productionLifecycleWebhookUrl: cfg.productionLifecycleWebhookUrl,
    activeEnvironment: (cfg.activeEnvironment as 'sandbox' | 'production') || 'sandbox',
  };
}

function buildAfyaxDeliveryPlan(
  cfg: typeof s.platformIntegrations.$inferSelect,
  eventType: IouxWebhookEvent,
  invoicePayload: Record<string, unknown>,
  extra?: Record<string, unknown>,
): DeliveryPlan | null {
  const urls = cfgToUrls(cfg);

  if (shouldSendAfyaxPurchase(eventType)) {
    if (skipAfyaxPurchaseForAssignedWhenAcquired(eventType, extra)) {
      console.info('[webhook] skip AfyaX purchase for iou.assigned — iou.acquired will follow');
      return null;
    }
    const targetUrl = resolveAfyaxPurchaseUrl(urls);
    if (!targetUrl) {
      console.warn('[webhook] no AfyaX purchase URL configured', cfg.activeEnvironment);
      return null;
    }
    const eventId = `evt_${crypto.randomBytes(12).toString('hex')}`;
    const purchaseBody = buildAfyaxPurchasePayload(invoicePayload, extra, {
      defaultPaymentMethod: (process.env.AFYAX_DEFAULT_PAYMENT_METHOD as 'bank' | 'mpesa' | 'wallet') || 'bank',
      bankName: process.env.AFYAX_DEFAULT_BANK_NAME,
      eventId,
    });
    if (!purchaseBody) return null;
    const rawBody = JSON.stringify(purchaseBody);
    const timestamp = String(Math.floor(Date.now() / 1000));
    const secret = cfg.webhookSecret || process.env.IOUX_WEBHOOK_SECRET || '';
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'X-IOUX-Event': eventType,
      'X-IOUX-Event-Id': eventId,
      'X-IOUX-Timestamp': timestamp,
    };
    // R4 — IOUX envelope signature (shared IOUX_WEBHOOK_SECRET with AfyaX when used).
    if (secret) headers['X-IOUX-Signature'] = signOutboundWebhook(rawBody, secret, timestamp);
    // SMPLY Store integration key (view-once) — X-Key-Id + X-Api-Key / X-Signature.
    attachAfyaxOutboundAuth(headers, rawBody, timestamp);
    return {
      targetUrl,
      rawBody,
      headers,
      storedPayload: {
        format: 'afyax_purchase',
        request: purchaseBody,
        eventId,
        iouRegistryId: invoicePayload.iouRegistryId,
      },
    };
  }

  const lifecycleUrl = resolveAfyaxLifecycleUrl(urls);
  if (!lifecycleUrl) {
    console.info('[webhook] AfyaX lifecycle URL not set — skipping', eventType);
    return null;
  }

  const eventId = `evt_${crypto.randomBytes(12).toString('hex')}`;
  const timestamp = String(Math.floor(Date.now() / 1000));
  const secret = cfg.webhookSecret || process.env.IOUX_WEBHOOK_SECRET || '';
  const envelope = {
    event_id: eventId,
    event_type: eventType,
    timestamp: new Date().toISOString(),
    data: invoicePayload,
  };
  const rawBody = JSON.stringify(envelope);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-IOUX-Event': eventType,
    'X-IOUX-Event-Id': eventId,
    'X-IOUX-Timestamp': timestamp,
  };
  if (secret) headers['X-IOUX-Signature'] = signOutboundWebhook(rawBody, secret, timestamp);
  attachAfyaxOutboundAuth(headers, rawBody, timestamp);
  return {
    targetUrl: lifecycleUrl,
    rawBody,
    headers,
    storedPayload: envelope,
  };
}

function buildEnvelopeDeliveryPlan(
  cfg: typeof s.platformIntegrations.$inferSelect,
  eventType: IouxWebhookEvent,
  invoicePayload: Record<string, unknown>,
  eventId: string,
): DeliveryPlan | null {
  const targetUrl = cfg.activeEnvironment === 'production'
    ? cfg.productionWebhookUrl
    : cfg.sandboxWebhookUrl;
  if (!targetUrl) return null;

  const secret = cfg.webhookSecret || process.env.IOUX_WEBHOOK_SECRET || process.env.AFYAX_WEBHOOK_SECRET || '';
  const timestamp = String(Math.floor(Date.now() / 1000));
  const envelope = {
    event_id: eventId,
    event_type: eventType,
    timestamp: new Date().toISOString(),
    data: invoicePayload,
  };
  const rawBody = JSON.stringify(envelope);
  const signature = secret ? signOutboundWebhook(rawBody, secret, timestamp) : '';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-IOUX-Event': eventType,
    'X-IOUX-Event-Id': eventId,
    'X-IOUX-Timestamp': timestamp,
  };
  if (signature) headers['X-IOUX-Signature'] = signature;
  attachAfyaxOutboundAuth(headers, rawBody, timestamp);
  return { targetUrl, rawBody, headers, storedPayload: envelope };
}

async function deliverWebhook(opts: {
  platformOrgId: string;
  eventType: IouxWebhookEvent;
  payload: Record<string, unknown>;
  extra?: Record<string, unknown>;
  /** Orgs that should see failure rows in Organisation activity (N3). */
  relatedOrgIds?: Array<string | null | undefined>;
  invoiceId?: string | null;
}): Promise<void> {
  const [cfg] = await db.select().from(s.platformIntegrations)
    .where(eq(s.platformIntegrations.platformOrgId, opts.platformOrgId))
    .limit(1);
  if (!cfg || !cfg.isActive) return;

  const enabled = cfg.enabledEvents || IOUX_WEBHOOK_EVENTS as unknown as string[];
  if (!enabled.includes(opts.eventType)) return;

  const eventId = `evt_${crypto.randomBytes(12).toString('hex')}`;
  const format = cfg.webhookFormat || 'afyax_purchase';

  const plan = format === 'afyax_purchase'
    ? buildAfyaxDeliveryPlan(cfg, opts.eventType, opts.payload, opts.extra)
    : buildEnvelopeDeliveryPlan(cfg, opts.eventType, opts.payload, eventId);

  if (!plan) return;

  const deliveryEventId = String(
    (plan.storedPayload as { eventId?: string; event_id?: string }).eventId
    || (plan.storedPayload as { event_id?: string }).event_id
    || eventId,
  );

  const [delivery] = await db.insert(s.webhookDeliveries).values({
    platformOrgId: opts.platformOrgId,
    eventId: deliveryEventId,
    eventType: opts.eventType,
    targetUrl: plan.targetUrl,
    payload: plan.storedPayload,
    status: 'pending',
    attempts: 0,
  }).returning();

  const maxAttempts = 3;
  let lastError: string | undefined;
  let httpStatus: number | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(plan.targetUrl, {
        method: 'POST',
        headers: plan.headers,
        body: plan.rawBody,
        signal: AbortSignal.timeout(15000),
      });
      httpStatus = res.status;
      if (res.ok) {
        await db.update(s.webhookDeliveries).set({
          status: 'delivered',
          httpStatus,
          attempts: attempt,
          deliveredAt: new Date(),
          lastError: null,
        }).where(eq(s.webhookDeliveries.id, delivery.id));
        return;
      }
      lastError = `HTTP ${res.status}: ${(await res.text()).slice(0, 500)}`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    await db.update(s.webhookDeliveries).set({
      attempts: attempt,
      httpStatus: httpStatus || null,
      lastError: lastError || null,
    }).where(eq(s.webhookDeliveries.id, delivery.id));
    if (attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, attempt * 500));
    }
  }

  await db.update(s.webhookDeliveries).set({
    status: 'failed',
    lastError: lastError || 'delivery failed',
  }).where(eq(s.webhookDeliveries.id, delivery.id));

  // N3 — failed outbound webhooks must be visible for traceability (org activity + admin).
  try {
    const { writeAudit } = await import('../middleware/audit.js');
    const orgIds = Array.from(new Set(
      [opts.platformOrgId, ...(opts.relatedOrgIds || [])].filter((id): id is string => Boolean(id)),
    ));
    for (const orgId of orgIds) {
      await writeAudit({
        action: 'webhook.delivery_failed',
        resourceType: 'webhook_delivery',
        resourceId: delivery.id,
        orgId,
        details: {
          eventType: opts.eventType,
          eventId: deliveryEventId,
          targetUrl: plan.targetUrl,
          httpStatus: httpStatus || null,
          attempts: maxAttempts,
          lastError: (lastError || 'delivery failed').slice(0, 500),
          invoiceId: opts.invoiceId || null,
        },
      });
    }
  } catch (auditErr) {
    console.warn('[webhook] failed to audit delivery failure', auditErr);
  }
}

/** Fire-and-forget — never blocks the main request path */
export function emitPlatformWebhook(
  invoiceId: string,
  eventType: IouxWebhookEvent,
  extra?: Record<string, unknown>,
): void {
  void (async () => {
    try {
      const [inv] = await db.select().from(s.invoices).where(eq(s.invoices.id, invoiceId)).limit(1);
      if (!inv) return;
      const platformOrgId = await resolvePlatformOrgId(inv);
      if (!platformOrgId) return;
      const payload = await buildInvoiceWebhookPayload(invoiceId, extra);
      if (!payload) return;
      await deliverWebhook({
        platformOrgId,
        eventType,
        payload,
        extra,
        invoiceId,
        relatedOrgIds: [inv.supplierOrgId, inv.buyerOrgId, inv.sourcePlatformOrgId],
      });
    } catch (err) {
      console.error('[webhook] emit failed', eventType, invoiceId, err);
    }
  })();
}

export async function retryWebhookDelivery(deliveryId: string): Promise<typeof s.webhookDeliveries.$inferSelect> {
  const [row] = await db.select().from(s.webhookDeliveries).where(eq(s.webhookDeliveries.id, deliveryId)).limit(1);
  if (!row) throw new Error('Delivery not found');

  const stored = row.payload as Record<string, unknown>;
  const isAfyaxPurchase = stored.format === 'afyax_purchase' && stored.request;
  const rawBody = isAfyaxPurchase
    ? JSON.stringify(stored.request)
    : JSON.stringify(stored);

  const [cfg] = await db.select().from(s.platformIntegrations)
    .where(eq(s.platformIntegrations.platformOrgId, row.platformOrgId))
    .limit(1);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-IOUX-Event': row.eventType,
  };

  const secret = cfg?.webhookSecret || process.env.IOUX_WEBHOOK_SECRET || process.env.AFYAX_WEBHOOK_SECRET || '';
  const timestamp = String(Math.floor(Date.now() / 1000));
  headers['X-IOUX-Event-Id'] = row.eventId;
  headers['X-IOUX-Timestamp'] = timestamp;
  if (secret) headers['X-IOUX-Signature'] = signOutboundWebhook(rawBody, secret, timestamp);
  attachAfyaxOutboundAuth(headers, rawBody, timestamp);

  try {
    const res = await fetch(row.targetUrl, { method: 'POST', headers, body: rawBody, signal: AbortSignal.timeout(15000) });
    if (res.ok) {
      const [updated] = await db.update(s.webhookDeliveries).set({
        status: 'delivered',
        httpStatus: res.status,
        attempts: row.attempts + 1,
        deliveredAt: new Date(),
        lastError: null,
      }).where(eq(s.webhookDeliveries.id, row.id)).returning();
      return updated;
    }
    const errText = `HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`;
    const [updated] = await db.update(s.webhookDeliveries).set({
      status: 'failed',
      httpStatus: res.status,
      attempts: row.attempts + 1,
      lastError: errText,
    }).where(eq(s.webhookDeliveries.id, row.id)).returning();
    try {
      const { writeAudit } = await import('../middleware/audit.js');
      await writeAudit({
        action: 'webhook.delivery_failed',
        resourceType: 'webhook_delivery',
        resourceId: row.id,
        orgId: row.platformOrgId,
        details: { eventType: row.eventType, lastError: errText, via: 'retry' },
      });
    } catch { /* non-blocking */ }
    return updated;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const [updated] = await db.update(s.webhookDeliveries).set({
      status: 'failed',
      attempts: row.attempts + 1,
      lastError: msg,
    }).where(eq(s.webhookDeliveries.id, row.id)).returning();
    try {
      const { writeAudit } = await import('../middleware/audit.js');
      await writeAudit({
        action: 'webhook.delivery_failed',
        resourceType: 'webhook_delivery',
        resourceId: row.id,
        orgId: row.platformOrgId,
        details: { eventType: row.eventType, lastError: msg, via: 'retry' },
      });
    } catch { /* non-blocking */ }
    return updated;
  }
}
