/**
 * Servicer remittance — vendor hands buyer collections to the SPV (AfyaX R5).
 */
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/client.js';
import * as s from '../db/schema.js';
import { AppError } from '../lib/errors.js';
import { writeAudit } from '../middleware/audit.js';

export async function recordRemittance(opts: {
  supplierOrgId: string;
  remittedAt: string;
  amount: number;
  reference: string;
  idempotencyKey: string;
  items: Array<{
    iouRegistryId?: string;
    iouxTransactionId?: string;
    amount: number;
  }>;
}) {
  if (!(opts.amount > 0)) throw new AppError(400, 'VALIDATION_FAILED', 'amount must be positive');
  if (!opts.items?.length) throw new AppError(400, 'VALIDATION_FAILED', 'items required');
  if (!opts.idempotencyKey || opts.idempotencyKey.length < 8) {
    throw new AppError(400, 'VALIDATION_FAILED', 'idempotencyKey min length 8');
  }

  const [dup] = await db.select().from(s.remittances)
    .where(eq(s.remittances.idempotencyKey, opts.idempotencyKey)).limit(1);
  if (dup) {
    const unremitted = await sumUnremitted(opts.supplierOrgId);
    return {
      remittanceId: dup.id,
      duplicate: true,
      unremittedBalance: unremitted,
    };
  }

  const [supplier] = await db.select().from(s.organisations)
    .where(eq(s.organisations.id, opts.supplierOrgId)).limit(1);
  if (!supplier || supplier.orgType !== 'supplier') {
    throw new AppError(404, 'IOU_NOT_FOUND', 'supplierOrgId not found');
  }

  const resolved: Array<{
    invoiceId: string;
    iouRegistryId: string | null;
    paymentUpdateId: string | null;
    amount: number;
  }> = [];

  for (const item of opts.items) {
    if (!(item.amount > 0)) throw new AppError(400, 'VALIDATION_FAILED', 'item amount must be positive');
    let payment: typeof s.paymentUpdates.$inferSelect | undefined;
    if (item.iouxTransactionId) {
      [payment] = await db.select().from(s.paymentUpdates)
        .where(eq(s.paymentUpdates.id, item.iouxTransactionId)).limit(1);
      if (!payment) throw new AppError(404, 'IOU_NOT_FOUND', `payment ${item.iouxTransactionId} not found`);
    }
    let invoiceId = payment?.invoiceId;
    let iouRegistryId = item.iouRegistryId || null;
    if (!invoiceId && item.iouRegistryId) {
      const [inv] = await db.select().from(s.invoices)
        .where(eq(s.invoices.iouRegistryId, item.iouRegistryId)).limit(1);
      if (!inv) throw new AppError(404, 'IOU_NOT_FOUND', `IOU ${item.iouRegistryId} not found`);
      if (inv.supplierOrgId !== opts.supplierOrgId) {
        throw new AppError(403, 'forbidden', 'IOU does not belong to this supplier');
      }
      invoiceId = inv.id;
      iouRegistryId = inv.iouRegistryId;
    }
    if (!invoiceId) throw new AppError(400, 'VALIDATION_FAILED', 'iouRegistryId or iouxTransactionId required per item');
    resolved.push({
      invoiceId,
      iouRegistryId,
      paymentUpdateId: payment?.id || null,
      amount: item.amount,
    });
  }

  const itemsSum = resolved.reduce((a, b) => a + b.amount, 0);
  if (Math.abs(itemsSum - opts.amount) > 0.02) {
    throw new AppError(400, 'VALIDATION_FAILED', `items sum ${itemsSum} does not match amount ${opts.amount}`);
  }

  const [row] = await db.insert(s.remittances).values({
    supplierOrgId: opts.supplierOrgId,
    remittedAt: opts.remittedAt,
    amount: String(opts.amount),
    reference: opts.reference,
    idempotencyKey: opts.idempotencyKey,
    status: 'recorded',
  }).returning();

  for (const item of resolved) {
    await db.insert(s.remittanceItems).values({
      remittanceId: row.id,
      invoiceId: item.invoiceId,
      iouRegistryId: item.iouRegistryId,
      paymentUpdateId: item.paymentUpdateId,
      amount: String(item.amount),
    });
    if (item.paymentUpdateId) {
      await db.update(s.paymentUpdates).set({
        remittanceStatus: 'remitted',
        remittedAt: new Date(),
        remittanceId: row.id,
      }).where(eq(s.paymentUpdates.id, item.paymentUpdateId));
    }
  }

  await writeAudit({
    action: 'remittance.recorded',
    resourceType: 'remittance',
    resourceId: row.id,
    details: { supplierOrgId: opts.supplierOrgId, amount: opts.amount, reference: opts.reference },
  });

  return {
    remittanceId: row.id,
    duplicate: false,
    unremittedBalance: await sumUnremitted(opts.supplierOrgId),
  };
}

export async function sumUnremitted(supplierOrgId: string): Promise<number> {
  const invs = await db.select({ id: s.invoices.id }).from(s.invoices)
    .where(eq(s.invoices.supplierOrgId, supplierOrgId));
  if (!invs.length) return 0;
  const ids = invs.map((i) => i.id);
  const rows = await db.select().from(s.paymentUpdates).where(
    and(
      inArray(s.paymentUpdates.invoiceId, ids),
      eq(s.paymentUpdates.remittanceStatus, 'unremitted'),
    ),
  );
  return rows.reduce((sum, r) => sum + Number(r.amountPaid), 0);
}

export async function listUnremittedCollections(supplierOrgId: string) {
  const invs = await db.select().from(s.invoices).where(eq(s.invoices.supplierOrgId, supplierOrgId));
  const byId = new Map(invs.map((i) => [i.id, i]));
  const ids = invs.map((i) => i.id);
  if (!ids.length) return [];
  const rows = await db.select().from(s.paymentUpdates).where(
    and(
      inArray(s.paymentUpdates.invoiceId, ids),
      eq(s.paymentUpdates.remittanceStatus, 'unremitted'),
    ),
  ).orderBy(desc(s.paymentUpdates.receivedAt));
  return rows.map((p) => {
    const inv = byId.get(p.invoiceId);
    return {
      iouxTransactionId: p.id,
      iouRegistryId: inv?.iouRegistryId || null,
      invoiceId: p.invoiceId,
      amount: Number(p.amountPaid),
      outstandingBalance: Number(p.outstandingBalance),
      paymentDate: p.paymentDate,
      payerReference: p.payerReference,
      receivedAt: p.receivedAt,
      idempotencyKey: p.afyaxReference,
    };
  });
}

export async function reversePayment(opts: {
  iouRegistryId?: string;
  originalIdempotencyKey: string;
  amount: number;
  outstandingBalance: number;
  reason?: string;
  idempotencyKey: string;
}) {
  if (!opts.idempotencyKey || opts.idempotencyKey.length < 8) {
    throw new AppError(400, 'VALIDATION_FAILED', 'idempotencyKey min length 8');
  }
  const [dup] = await db.select().from(s.paymentUpdates)
    .where(eq(s.paymentUpdates.afyaxReference, opts.idempotencyKey)).limit(1);
  if (dup) {
    return { iouxTransactionId: dup.id, duplicate: true, outstandingBalance: Number(dup.outstandingBalance) };
  }

  const [original] = await db.select().from(s.paymentUpdates)
    .where(eq(s.paymentUpdates.afyaxReference, opts.originalIdempotencyKey)).limit(1);
  if (!original) throw new AppError(404, 'IOU_NOT_FOUND', 'Original payment not found');

  const [inv] = await db.select().from(s.invoices).where(eq(s.invoices.id, original.invoiceId)).limit(1);
  if (!inv) throw new AppError(404, 'IOU_NOT_FOUND', 'Invoice not found');
  if (opts.iouRegistryId && inv.iouRegistryId !== opts.iouRegistryId) {
    throw new AppError(400, 'VALIDATION_FAILED', 'iouRegistryId does not match original payment');
  }

  await db.update(s.paymentUpdates).set({
    reversedAt: new Date(),
    remittanceStatus: original.remittanceStatus === 'unremitted' ? 'reversed' : original.remittanceStatus,
  }).where(eq(s.paymentUpdates.id, original.id));

  const [row] = await db.insert(s.paymentUpdates).values({
    invoiceId: inv.id,
    source: 'afyax_reversal',
    amountPaid: String(-Math.abs(opts.amount)),
    outstandingBalance: String(opts.outstandingBalance),
    afyaxReference: opts.idempotencyKey,
    remittanceStatus: 'n_a',
    reversalOf: original.id,
    metadata: { reason: opts.reason || null, originalIdempotencyKey: opts.originalIdempotencyKey },
  }).returning();

  // Cap listed amount back up if still listed
  if (['listed', 'verified', 'offer_received'].includes(inv.status) || inv.listingStatus === 'listed') {
    const listed = Number(inv.listedAmount ?? inv.faceValue);
    const nextListed = Math.max(listed, opts.outstandingBalance);
    await db.update(s.invoices).set({
      listedAmount: String(Math.min(nextListed, Number(inv.faceValue))),
      metadata: {
        ...(inv.metadata as object || {}),
        outstandingBalance: opts.outstandingBalance,
      },
      updatedAt: new Date(),
    }).where(eq(s.invoices.id, inv.id));
  }

  await writeAudit({
    action: 'payment.reversed',
    resourceType: 'payment_update',
    resourceId: row.id,
    details: { originalId: original.id, amount: opts.amount, reason: opts.reason },
  });

  return {
    iouxTransactionId: row.id,
    duplicate: false,
    outstandingBalance: opts.outstandingBalance,
    originalIouxTransactionId: original.id,
  };
}
