import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import * as s from '../db/schema.js';
import { AppError } from '../lib/errors.js';
import { applyPaymentUpdate, walletCredit, walletDebit } from './core.js';
import { getWalletBalance, transferWallet } from './simplyPay.js';
import { notifyOrgUsers } from './notificationService.js';
import { writeAudit } from '../middleware/audit.js';

export async function submitManualPayment(opts: {
  invoiceId: string;
  amount: number;
  bankReference: string;
  notes?: string;
  actorId: string;
  kind?: 'repayment' | 'early_remittance';
}) {
  const [inv] = await db.select().from(s.invoices).where(eq(s.invoices.id, opts.invoiceId)).limit(1);
  if (!inv) throw new AppError(404, 'IOU_NOT_FOUND', 'Invoice not found');
  if (inv.status === 'settled') throw new AppError(400, 'IOU_SETTLED', 'IOU is already settled');
  if (!(opts.amount > 0)) throw new AppError(400, 'VALIDATION_FAILED', 'Amount must be positive');
  const ref = opts.bankReference.trim();
  if (!ref) throw new AppError(400, 'VALIDATION_FAILED', 'Bank reference is required');
  if (ref.length < 4) throw new AppError(400, 'VALIDATION_FAILED', 'Bank reference is too short');

  // Finding 2.11 — reject duplicate pending/confirmed submissions with same bank ref on same IOU.
  const existing = await db.select().from(s.paymentIntents).where(eq(s.paymentIntents.invoiceId, inv.id));
  const dup = existing.find((r) =>
    (r.bankReference || '').toLowerCase() === ref.toLowerCase()
    && ['pending_confirmation', 'confirmed'].includes(r.status),
  );
  if (dup) {
    throw new AppError(409, 'DUPLICATE_PAYMENT', 'A payment with this bank reference already exists for this IOU');
  }

  const [row] = await db.insert(s.paymentIntents).values({
    invoiceId: inv.id,
    kind: opts.kind || 'repayment',
    channel: 'manual_bank',
    amount: String(opts.amount),
    currency: inv.currency || 'KES',
    status: 'pending_confirmation',
    bankReference: ref,
    submittedBy: opts.actorId,
    notes: opts.notes || null,
  }).returning();

  await notifyOrgUsers(inv.supplierOrgId, {
    type: 'payment_pending_confirm',
    title: `Payment to confirm: ${inv.iouRegistryId || inv.id}`,
    body: `${inv.currency || 'KES'} ${opts.amount.toLocaleString()} · ref ${ref}`,
    referenceType: 'invoice',
    referenceId: inv.id,
  });

  await writeAudit({
    actorId: opts.actorId,
    action: 'payment_intent.submitted',
    resourceType: 'payment_intent',
    resourceId: row.id,
    details: { invoiceId: inv.id, amount: opts.amount, channel: 'manual_bank' },
  });

  return row;
}

export async function payWithWallet(opts: {
  invoiceId: string;
  amount: number;
  actorId: string;
  payerOrgId: string;
}) {
  const [inv] = await db.select().from(s.invoices).where(eq(s.invoices.id, opts.invoiceId)).limit(1);
  if (!inv) throw new AppError(404, 'not_found', 'Invoice not found');
  if (opts.payerOrgId !== inv.buyerOrgId) {
    throw new AppError(403, 'forbidden', 'Only the buyer organisation can pay this IOU with wallet');
  }
  if (!(opts.amount > 0)) throw new AppError(400, 'invalid_amount', 'Amount must be positive');

  const bal = await getWalletBalance(opts.payerOrgId);
  if (bal.balance < opts.amount) {
    throw new AppError(400, 'insufficient_funds', `Wallet balance ${bal.balance} is less than ${opts.amount}`);
  }

  const spv = (await db.select().from(s.organisations).where(eq(s.organisations.orgType, 'spv')).limit(1))[0];
  const toOrgId = spv?.id || inv.supplierOrgId;
  const reference = `IOUX-WALLET-${Date.now().toString(36).toUpperCase()}`;

  const transfer = await transferWallet({
    fromOrgId: opts.payerOrgId,
    toOrgId,
    amount: opts.amount,
    currency: inv.currency || 'KES',
    reference,
    description: `Wallet repayment for ${inv.iouRegistryId || inv.id}`,
    metadata: { invoiceId: inv.id },
  });

  // Simulated mode: keep local ledger in sync (live SimplyPay owns cash movement).
  if (transfer.simulated) {
    await walletDebit(opts.payerOrgId, opts.amount, reference, `Wallet repayment ${inv.iouRegistryId || inv.id}`);
    await walletCredit(toOrgId, opts.amount, reference, `Buyer wallet repayment ${inv.iouRegistryId || inv.id}`);
  }

  const outstanding = Math.max(0, Number(inv.faceValue) - opts.amount);
  const [intent] = await db.insert(s.paymentIntents).values({
    invoiceId: inv.id,
    kind: 'repayment',
    channel: transfer.simulated ? 'wallet' : 'simplypay',
    amount: String(opts.amount),
    currency: inv.currency || 'KES',
    status: 'confirmed',
    pspReference: transfer.reference,
    submittedBy: opts.actorId,
    confirmedBy: opts.actorId,
    confirmedAt: new Date(),
    metadata: { simulated: transfer.simulated, provider: transfer.provider },
  }).returning();

  await applyPaymentUpdate({
    iouRegistryId: inv.iouRegistryId || undefined,
    invoiceId: inv.id,
    amountPaid: opts.amount,
    outstandingBalance: outstanding,
    paymentMethod: transfer.simulated ? 'wallet' : 'simplypay_wallet',
    afyaxReference: transfer.reference,
    source: transfer.simulated ? 'wallet' : 'simplypay',
  });

  await writeAudit({
    actorId: opts.actorId,
    action: 'payment_intent.wallet_paid',
    resourceType: 'payment_intent',
    resourceId: intent.id,
    details: { invoiceId: inv.id, amount: opts.amount, reference: transfer.reference },
  });

  return { intent, transfer };
}

export async function confirmPaymentIntent(opts: {
  intentId: string;
  accept: boolean;
  actorId: string;
  notes?: string;
}) {
  const [intent] = await db.select().from(s.paymentIntents).where(eq(s.paymentIntents.id, opts.intentId)).limit(1);
  if (!intent) throw new AppError(404, 'not_found', 'Payment intent not found');
  if (intent.status !== 'pending_confirmation') {
    throw new AppError(400, 'invalid_state', `Intent is ${intent.status}`);
  }

  if (!opts.accept) {
    const [row] = await db.update(s.paymentIntents).set({
      status: 'rejected',
      confirmedBy: opts.actorId,
      confirmedAt: new Date(),
      notes: opts.notes || intent.notes,
    }).where(eq(s.paymentIntents.id, intent.id)).returning();
    return row;
  }

  const [inv] = await db.select().from(s.invoices).where(eq(s.invoices.id, intent.invoiceId)).limit(1);
  if (!inv) throw new AppError(404, 'IOU_NOT_FOUND', 'Invoice not found');

  // Idempotent confirm — avoid double ledger if a retry races.
  if (intent.bankReference) {
    const [already] = await db.select().from(s.paymentUpdates).where(
      eq(s.paymentUpdates.afyaxReference, intent.bankReference),
    ).limit(1);
    if (already) {
      const [row] = await db.update(s.paymentIntents).set({
        status: 'confirmed',
        confirmedBy: opts.actorId,
        confirmedAt: new Date(),
        notes: opts.notes || intent.notes,
      }).where(eq(s.paymentIntents.id, intent.id)).returning();
      return row;
    }
  }

  const paid = Number(intent.amount);
  const prior = await db.select().from(s.paymentUpdates).where(eq(s.paymentUpdates.invoiceId, inv.id));
  const alreadyPaid = prior
    .filter((p) => p.source !== 'escrow_disbursement' && p.source !== 'fee' && !p.reversedAt)
    .reduce((sum, p) => sum + Number(p.amountPaid), 0);
  const face = Number(inv.listedAmount ?? inv.faceValue);
  const outstanding = Math.max(0, face - alreadyPaid - paid);

  try {
    await applyPaymentUpdate({
      iouRegistryId: inv.iouRegistryId || undefined,
      invoiceId: inv.id,
      amountPaid: paid,
      outstandingBalance: outstanding,
      paymentMethod: intent.channel,
      afyaxReference: intent.bankReference || intent.pspReference || intent.id,
      source: intent.kind === 'early_remittance' ? 'early_remittance' : 'manual_confirm',
    });
  } catch (err) {
    // Finding 2.11 — leave intent pending; do not mark confirmed on partial failure.
    console.error('[payment_intent] confirm ledger failed', intent.id, err);
    throw err;
  }

  const [row] = await db.update(s.paymentIntents).set({
    status: 'confirmed',
    confirmedBy: opts.actorId,
    confirmedAt: new Date(),
    notes: opts.notes || intent.notes,
  }).where(eq(s.paymentIntents.id, intent.id)).returning();

  await writeAudit({
    actorId: opts.actorId,
    action: 'payment_intent.confirmed',
    resourceType: 'payment_intent',
    resourceId: intent.id,
    details: { invoiceId: inv.id, amount: paid },
  });

  return row;
}

export async function listPaymentIntents(opts: {
  role: string;
  orgId?: string | null;
  invoiceId?: string;
}) {
  let rows = await db.select().from(s.paymentIntents).orderBy(desc(s.paymentIntents.createdAt)).limit(500);
  if (opts.invoiceId) {
    rows = rows.filter((r) => r.invoiceId === opts.invoiceId);
  }
  if (opts.role === 'admin' || opts.role === 'spv') return rows;
  if (!opts.orgId) return [];
  const invs = await db.select().from(s.invoices).where(
    opts.role === 'buyer'
      ? eq(s.invoices.buyerOrgId, opts.orgId)
      : eq(s.invoices.supplierOrgId, opts.orgId),
  );
  const ids = new Set(invs.map((i) => i.id));
  return rows.filter((r) => ids.has(r.invoiceId));
}

export async function listPendingConfirmationsForSupplier(supplierOrgId: string) {
  const invs = await db.select().from(s.invoices).where(eq(s.invoices.supplierOrgId, supplierOrgId));
  const ids = new Set(invs.map((i) => i.id));
  const rows = await db.select().from(s.paymentIntents).where(
    and(eq(s.paymentIntents.status, 'pending_confirmation')),
  );
  return rows.filter((r) => ids.has(r.invoiceId));
}
