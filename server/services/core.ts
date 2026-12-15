import { and, asc, desc, eq, inArray, like } from 'drizzle-orm';
import { db } from '../db/client.js';
import * as s from '../db/schema.js';
import { generateIOURegistryId } from '../lib/iouId.js';
import { AppError } from '../lib/errors.js';
import { computeTenorDays, priceReceivable } from '../lib/pricing.js';
import { canonicalizeAssignmentType, type AssignmentType } from '../lib/assignmentTracks.js';
import { assertProgrammeAllows } from './programme.js';
import { assertOrgsKycVerified } from './kyc.js';
import { generatePurchaseNote, generatePaymentReceipt } from './pdf.js';
import { writeAudit } from '../middleware/audit.js';
import { notifyOrgUsers } from './notificationService.js';
import { templates, emailSubjects } from './email.js';
import { emitPlatformWebhook } from './platformWebhooks.js';
import { readStoredFile } from './storage.js';
import {
  ensurePspWallet,
  getSettlementAutomation,
  simplyPayConfigured,
  transferWallet,
} from './simplyPay.js';

/** Load an active signatory specimen image for PDF stamping (optional). */
async function loadOrgSignatureImage(orgId: string): Promise<Buffer | null> {
  try {
    const [sig] = await db.select().from(s.signatories)
      .where(and(eq(s.signatories.orgId, orgId), eq(s.signatories.isActive, true)))
      .limit(1);
    const url = sig?.specimenSigUrl;
    if (!url) return null;
    const keyMatch = /[?&]key=([^&]+)/.exec(url);
    if (!keyMatch) return null;
    const key = decodeURIComponent(keyMatch[1]);
    const { buffer } = await readStoredFile(key);
    return buffer;
  } catch {
    return null;
  }
}

async function nextIouRegistryId(): Promise<string> {
  const year = new Date().getFullYear();
  const [row] = await db.select({ id: s.invoices.iouRegistryId })
    .from(s.invoices)
    .where(like(s.invoices.iouRegistryId, `IOU-KE-${year}-%`))
    .orderBy(desc(s.invoices.iouRegistryId))
    .limit(1);
  let seq = 1;
  if (row?.id) {
    const m = /^IOU-KE-\d{4}-(\d{5})-\d$/.exec(row.id);
    if (m) seq = Number(m[1]) + 1;
  }
  return generateIOURegistryId({ year, seq });
}

const VALID: Record<string, string[]> = {
  draft: ['awaiting_opt_in', 'awaiting_buyer_verification', 'listed', 'cancelled'],
  awaiting_opt_in: ['listed', 'pending_settlement', 'opt_in_declined', 'cancelled'],
  awaiting_buyer_verification: ['verified', 'pending_settlement', 'buyer_rejected', 'cancelled'],
  listed: ['offer_received', 'pending_settlement', 'assigned', 'cancelled'],
  verified: ['pending_settlement', 'assigned', 'listed', 'cancelled'],
  offer_received: ['offer_accepted', 'listed', 'cancelled'],
  offer_accepted: ['pending_settlement', 'assigned', 'listed', 'cancelled'],
  /** DvS: offer accepted — assignment recorded, payment/settlement pending */
  pending_settlement: ['disbursed', 'cancelled'],
  assigned: ['packaged', 'disbursed', 'settled', 'cancelled'],
  packaged: ['disbursed', 'settled', 'cancelled'],
  disbursed: ['matured', 'settled', 'cancelled'],
  matured: ['settled', 'defaulted', 'cancelled'],
  settled: [],
  opt_in_declined: [],
  buyer_rejected: [],
  defaulted: [],
  cancelled: [],
};

export async function transitionInvoice(
  invoiceId: string,
  toStatus: string,
  actorId?: string | null,
  reason?: string,
  webhookExtra?: Record<string, unknown>,
) {
  const [inv] = await db.select().from(s.invoices).where(eq(s.invoices.id, invoiceId)).limit(1);
  if (!inv) throw new AppError(404, 'not_found', 'Invoice not found');
  const allowed = VALID[inv.status] || [];
  if (!allowed.includes(toStatus) && inv.status !== toStatus) {
    throw new AppError(400, 'invalid_transition', `Cannot transition ${inv.status} → ${toStatus}`);
  }
  await db.update(s.invoices).set({ status: toStatus, updatedAt: new Date() }).where(eq(s.invoices.id, invoiceId));
  await db.insert(s.invoiceStatusHistory).values({
    invoiceId,
    fromStatus: inv.status,
    toStatus,
    changedBy: actorId || null,
    reason: reason || null,
  });

  if (toStatus === 'settled') {
    emitPlatformWebhook(invoiceId, 'iou.settled', { fromStatus: inv.status, toStatus, reason, ...webhookExtra });
  } else if (toStatus === 'disbursed') {
    emitPlatformWebhook(invoiceId, 'iou.disbursed', { fromStatus: inv.status, toStatus, reason, ...webhookExtra });
  } else if (toStatus === 'matured' || toStatus === 'overdue') {
    emitPlatformWebhook(invoiceId, 'iou.overdue', { fromStatus: inv.status, toStatus, reason, ...webhookExtra });
  } else if (toStatus === 'defaulted') {
    emitPlatformWebhook(invoiceId, 'iou.defaulted', { fromStatus: inv.status, toStatus, reason, ...webhookExtra });
  } else if (toStatus === 'cancelled') {
    emitPlatformWebhook(invoiceId, 'iou.listing_cancelled', { fromStatus: inv.status, toStatus, reason, ...webhookExtra });
  } else {
    emitPlatformWebhook(invoiceId, 'iou.status_changed', { fromStatus: inv.status, toStatus, reason, ...webhookExtra });
  }

  return { ...inv, status: toStatus };
}

async function getSpvOrg() {
  const [spv] = await db.select().from(s.organisations).where(eq(s.organisations.orgType, 'spv')).limit(1);
  if (!spv) throw new AppError(500, 'config_error', 'SPV organisation not configured');
  return spv;
}

type ScheduleInput = { installmentNo: number; dueDate: string; amount: number; interestAmount?: number; charges?: number };

async function insertInstallmentSchedule(invoiceId: string, rows?: ScheduleInput[]) {
  if (!rows?.length) return;
  await db.insert(s.installmentSchedules).values(rows.map((row) => ({
    invoiceId,
    installmentNo: row.installmentNo,
    dueDate: row.dueDate,
    amount: String(row.amount),
    interestAmount: String(row.interestAmount || 0),
    charges: String(row.charges || 0),
  })));
}

async function getPlatformOrg() {
  const [p] = await db.select().from(s.organisations).where(eq(s.organisations.orgType, 'platform')).limit(1);
  return p;
}

export async function createBuyerOriginatedInvoice(data: {
  buyerOrgId: string;
  supplierOrgId: string;
  invoiceNumber?: string;
  poReference?: string;
  faceValue: number;
  currency?: string;
  issueDate: string;
  dueDate: string;
  description?: string;
  interestRate?: number;
  installmentSchedule?: { installmentNo: number; dueDate: string; amount: number; interestAmount?: number; charges?: number }[];
  lineItems?: unknown[];
  origin?: string;
  supportingDocs?: unknown[];
  commitmentToPay?: boolean;
  bankStandingOrderRef?: string;
  standingOrderBank?: string;
  sourcePlatformOrgId?: string | null;
}, actorId?: string) {
  await assertProgrammeAllows({
    buyerOrgId: data.buyerOrgId,
    faceValue: data.faceValue,
    issueDate: data.issueDate,
    dueDate: data.dueDate,
  });
  await assertOrgsKycVerified([data.buyerOrgId, data.supplierOrgId]);

  if (!data.commitmentToPay) {
    throw new AppError(400, 'commitment_required', 'Buyer must record commitment to pay before posting an IOU');
  }

  const now = new Date();
  const iou = await nextIouRegistryId();
  const [inv] = await db.insert(s.invoices).values({
    iouRegistryId: iou,
    origin: data.origin || 'buyer_posted',
    originatorId: data.buyerOrgId,
    buyerOrgId: data.buyerOrgId,
    supplierOrgId: data.supplierOrgId,
    sourcePlatformOrgId: data.sourcePlatformOrgId || null,
    invoiceNumber: data.invoiceNumber,
    poReference: data.poReference,
    faceValue: String(data.faceValue),
    currency: data.currency || 'KES',
    issueDate: data.issueDate,
    dueDate: data.dueDate,
    interestRate: data.interestRate != null ? String(data.interestRate) : null,
    status: 'awaiting_opt_in',
    supportingDocs: data.supportingDocs || [],
    lineItems: data.lineItems || null,
    commitmentToPay: true,
    commitmentAckBy: actorId || null,
    commitmentAckAt: now,
    bankStandingOrderRef: data.bankStandingOrderRef || null,
    standingOrderBank: data.standingOrderBank || null,
    standingOrderSetAt: data.bankStandingOrderRef || data.standingOrderBank ? now : null,
    metadata: data.description ? { description: data.description } : {},
  }).returning();

  await db.insert(s.invoiceStatusHistory).values({
    invoiceId: inv.id, fromStatus: null, toStatus: 'awaiting_opt_in', changedBy: actorId || null, reason: 'Buyer posted IOU',
  });

  const [optIn] = await db.insert(s.optIns).values({
    invoiceId: inv.id,
    supplierOrgId: data.supplierOrgId,
    status: 'pending',
  }).returning();

  await insertInstallmentSchedule(inv.id, data.installmentSchedule);

  const scheduleNote = data.installmentSchedule?.length
    ? ` · ${data.installmentSchedule.length} instalment${data.installmentSchedule.length === 1 ? '' : 's'} (first due ${data.installmentSchedule[0].dueDate})`
    : '';
  await notifyOrgUsers(data.supplierOrgId, {
    type: 'opt_in_request',
    title: 'Opt-in / sell requested',
    body: `New IOU ${iou} — KES ${Number(data.faceValue).toLocaleString()}${scheduleNote}. Review and opt in or decline.`,
    referenceType: 'invoice',
    referenceId: inv.id,
    emailHtml: templates.optInRequest(iou, `KES ${Number(data.faceValue).toLocaleString()}`),
    emailSubject: emailSubjects.optIn(iou),
    smsBody: `IOUX: Opt-in requested for ${iou}${scheduleNote}`,
  });

  await writeAudit({
    actorId, action: 'invoice.created', resourceType: 'invoice', resourceId: inv.id,
    details: { origin: 'buyer_posted', iou },
  });

  emitPlatformWebhook(inv.id, 'iou.created', { origin: 'buyer_posted' });

  return { invoice: inv, optIn };
}

export async function createSupplierOriginatedInvoice(data: {
  buyerOrgId: string;
  supplierOrgId: string;
  invoiceNumber?: string;
  faceValue: number;
  listedAmount?: number;
  currency?: string;
  issueDate: string;
  dueDate: string;
  description?: string;
  supportingDocs?: unknown[];
  commitmentToPay?: boolean;
  bankStandingOrderRef?: string;
  sourcePlatformOrgId?: string | null;
  installmentSchedule?: { installmentNo: number; dueDate: string; amount: number; interestAmount?: number; charges?: number }[];
  lineItems?: unknown[];
}, actorId?: string) {
  await assertProgrammeAllows({
    buyerOrgId: data.buyerOrgId,
    faceValue: data.faceValue,
    issueDate: data.issueDate,
    dueDate: data.dueDate,
  });
  await assertOrgsKycVerified([data.buyerOrgId, data.supplierOrgId]);

  const listed = data.listedAmount != null ? data.listedAmount : data.faceValue;
  if (!(listed > 0) || listed > data.faceValue) {
    throw new AppError(400, 'invalid_listed_amount', 'listedAmount must be > 0 and ≤ face value');
  }

  const iou = await nextIouRegistryId();
  const [inv] = await db.insert(s.invoices).values({
    iouRegistryId: iou,
    origin: 'supplier_listed',
    originatorId: data.supplierOrgId,
    buyerOrgId: data.buyerOrgId,
    supplierOrgId: data.supplierOrgId,
    sourcePlatformOrgId: data.sourcePlatformOrgId || null,
    invoiceNumber: data.invoiceNumber,
    faceValue: String(data.faceValue),
    listedAmount: String(listed),
    currency: data.currency || 'KES',
    issueDate: data.issueDate,
    dueDate: data.dueDate,
    status: 'awaiting_buyer_verification',
    listingStatus: 'listed',
    supportingDocs: data.supportingDocs || [],
    lineItems: data.lineItems || null,
    commitmentToPay: Boolean(data.commitmentToPay),
    bankStandingOrderRef: data.bankStandingOrderRef || null,
    metadata: data.description ? { description: data.description } : {},
  }).returning();

  await db.insert(s.invoiceStatusHistory).values({
    invoiceId: inv.id, fromStatus: null, toStatus: 'awaiting_buyer_verification', changedBy: actorId || null, reason: 'Supplier listed invoice',
  });

  await insertInstallmentSchedule(inv.id, data.installmentSchedule);

  const { resolveActiveProgramme } = await import('./programme.js');
  const programme = await resolveActiveProgramme(data.buyerOrgId);
  const rule = programme?.buyerVerificationRule || 'required';
  const waiveVerification = rule === 'waived'
    || ((rule === 'waive_with_commitment' || rule === 'waived_if_commitment') && data.commitmentToPay && !!data.bankStandingOrderRef)
    || ((rule === 'waive_for_source' || rule === 'waived_for_partner') && !!data.sourcePlatformOrgId);
  if (waiveVerification) {
    await db.update(s.invoices).set({ status: 'listed', updatedAt: new Date() }).where(eq(s.invoices.id, inv.id));
    await db.insert(s.invoiceStatusHistory).values({
      invoiceId: inv.id, fromStatus: 'awaiting_buyer_verification', toStatus: 'listed', changedBy: actorId || null,
      reason: `Buyer verification waived by programme rule (${rule})`,
    });
    await writeAudit({
      actorId, action: 'invoice.verification_waived', resourceType: 'invoice', resourceId: inv.id,
      details: { iou, programmeId: programme?.id },
    });
    return { invoice: { ...inv, status: 'listed' }, verification: null };
  }

  const [verification] = await db.insert(s.buyerVerifications).values({
    invoiceId: inv.id,
    buyerOrgId: data.buyerOrgId,
    status: 'pending',
  }).returning();

  await notifyOrgUsers(data.buyerOrgId, {
    type: 'buyer_verification_request',
    title: 'Invoice verification required',
    body: `Supplier listed ${iou} against your organisation`,
    referenceType: 'invoice',
    referenceId: inv.id,
    emailHtml: templates.buyerVerificationRequest(iou, `KES ${Number(data.faceValue).toLocaleString()}`),
    emailSubject: emailSubjects.verification(iou),
    smsBody: `IOUX: Verify supplier invoice ${iou}`,
  });

  await writeAudit({
    actorId, action: 'invoice.created', resourceType: 'invoice', resourceId: inv.id,
    details: { origin: 'supplier_listed', iou },
  });

  emitPlatformWebhook(inv.id, 'iou.created', { origin: 'supplier_listed' });

  return { invoice: inv, verification };
}

export async function getOrCreateWallet(orgId: string) {
  const [existing] = await db.select().from(s.wallets).where(eq(s.wallets.orgId, orgId)).limit(1);
  if (existing) {
    // Best-effort PSP link when SimplyPay is configured (never blocks wallet read).
    if (simplyPayConfigured() && existing.pspStatus !== 'linked') {
      void ensurePspWallet(orgId).catch((e) => console.warn('[simplypay] ensure wallet', e));
    }
    return existing;
  }
  const [w] = await db.insert(s.wallets).values({ orgId, balance: '0' }).returning();
  if (simplyPayConfigured()) {
    void ensurePspWallet(orgId).catch((e) => console.warn('[simplypay] ensure wallet', e));
  }
  return w;
}

export async function walletCredit(orgId: string, amount: number, reference: string, description?: string) {
  const wallet = await getOrCreateWallet(orgId);
  const newBal = Number(wallet.balance) + amount;
  await db.insert(s.walletTransactions).values({
    walletId: wallet.id, type: 'credit', amount: String(amount), reference, description: description || null,
  });
  await db.update(s.wallets).set({ balance: String(newBal), updatedAt: new Date() }).where(eq(s.wallets.id, wallet.id));
  return newBal;
}

export async function walletDebit(orgId: string, amount: number, reference: string, description?: string) {
  const wallet = await getOrCreateWallet(orgId);
  const current = Number(wallet.balance);
  if (current < amount) {
    throw new AppError(400, 'insufficient_funds', 'Insufficient wallet balance');
  }
  const newBal = current - amount;
  await db.insert(s.walletTransactions).values({
    walletId: wallet.id, type: 'debit', amount: String(amount), reference, description: description || null,
  });
  await db.update(s.wallets).set({ balance: String(newBal), updatedAt: new Date() }).where(eq(s.wallets.id, wallet.id));
  return newBal;
}

async function calculateAssignmentFees(faceValue: number) {
  const configs = await db.select().from(s.feeConfigurations).where(eq(s.feeConfigurations.isActive, true));
  let total = 0;
  const lines: { feeConfigId: string; amount: number; appliesTo: string; label: string }[] = [];
  for (const c of configs) {
    if (c.feeType === 'per_payment_pct') continue; // applied on payment updates only
    let amount = 0;
    if (c.feeType === 'flat_fee' && c.flatAmount) {
      amount = Number(c.flatAmount);
    } else if (c.rateBps) {
      amount = Math.round(faceValue * (c.rateBps / 10000));
    }
    if (c.flatAmount && c.feeType !== 'flat_fee') amount += Number(c.flatAmount);
    if (amount > 0) {
      total += amount;
      lines.push({
        feeConfigId: c.id,
        amount,
        appliesTo: c.appliesTo,
        label: c.feeType.replace(/_/g, ' '),
      });
    }
  }
  return { total, lines };
}

async function calculatePerPaymentFees(paymentAmount: number) {
  const configs = await db.select().from(s.feeConfigurations).where(eq(s.feeConfigurations.isActive, true));
  let total = 0;
  const lines: { feeConfigId: string; amount: number; appliesTo: string }[] = [];
  for (const c of configs) {
    if (c.feeType !== 'per_payment_pct' && c.feeType !== 'transaction_pct') continue;
    // per_payment_pct always; transaction_pct only if applies_to includes payment flow via description tag
    if (c.feeType === 'transaction_pct' && !String(c.description || '').toLowerCase().includes('payment')) continue;
    let amount = 0;
    if (c.rateBps) amount = Math.round(paymentAmount * (c.rateBps / 10000));
    if (amount > 0) {
      total += amount;
      lines.push({ feeConfigId: c.id, amount, appliesTo: c.appliesTo });
    }
  }
  return { total, lines };
}

export async function quoteSale(input: { faceValue: number; tenorDays: number; buyerOrgId?: string }) {
  let band: { discountMin: number; discountMax: number; maxTenorDays: number } | undefined;
  if (input.buyerOrgId) {
    const programmes = await db.select().from(s.programmes).where(eq(s.programmes.status, 'active'));
    const prog = programmes.find((p) => p.buyerOrgId === input.buyerOrgId)
      || programmes.find((p) => !p.buyerOrgId);
    if (prog && prog.discountBandMinBps != null && prog.discountBandMaxBps != null && prog.maxTenorDays) {
      band = {
        discountMin: prog.discountBandMinBps / 100,
        discountMax: prog.discountBandMaxBps / 100,
        maxTenorDays: prog.maxTenorDays,
      };
    }
  }
  const price = priceReceivable({ faceValue: input.faceValue, tenorDays: input.tenorDays, band });
  const fees = await calculateAssignmentFees(input.faceValue);
  const supplierFeeShare = Math.round(fees.total / 2);
  return {
    ...price,
    currency: 'KES',
    discountAmount: input.faceValue - price.offerPrice,
    feeTotal: fees.total,
    supplierFeeShare,
    netProceeds: price.offerPrice - supplierFeeShare,
    feeLines: fees.lines.map((line) => ({ label: line.label, amount: line.amount })),
    pricingBasis: '4% plus 0.35% for every 30 days of tenor, then clamped to the active programme band. The supplier net deducts half of the sale fees. This is a recorded price, not a bank payment.',
  };
}

export async function createAssignment(opts: {
  invoiceId: string;
  type: AssignmentType | 'opt_in_auto' | 'offer_consent' | 'supplier_originated_auto' | 'standard_confirmation' | 'negotiated_offer';
  actorId?: string;
  offerId?: string;
  consentId?: string;
  discountBps?: number;
}) {
  const [inv] = await db.select().from(s.invoices).where(eq(s.invoices.id, opts.invoiceId)).limit(1);
  if (!inv) throw new AppError(404, 'not_found', 'Invoice not found');

  if (!inv.commitmentToPay || !inv.commitmentAckAt) {
    throw new AppError(
      400,
      'commitment_required',
      'Cannot sell without obligor commitment-to-pay acknowledgement',
    );
  }

  const face = Number(inv.listedAmount ?? inv.faceValue);
  await assertProgrammeAllows({
    buyerOrgId: inv.buyerOrgId,
    faceValue: face,
    issueDate: inv.issueDate,
    dueDate: inv.dueDate,
    discountRateBps: opts.discountBps,
  });

  const assignmentType = canonicalizeAssignmentType(opts.type);
  const spv = await getSpvOrg();
  const platform = await getPlatformOrg();
  const tenor = computeTenorDays(inv.issueDate, inv.dueDate);
  const priced = priceReceivable({
    faceValue: face,
    tenorDays: tenor,
  });
  let offerRow: typeof s.purchaseOffers.$inferSelect | undefined;
  if (opts.offerId) {
    [offerRow] = await db.select().from(s.purchaseOffers).where(eq(s.purchaseOffers.id, opts.offerId)).limit(1);
  }
  // Finding 2.4 — accepted offer purchase price wins over formula re-price.
  const bps = opts.discountBps ?? offerRow?.discountRateBps ?? priced.recommendedBps;
  const purchasePrice = offerRow?.purchasePrice != null
    ? Math.round(Number(offerRow.purchasePrice))
    : Math.round(face * (1 - bps / 10000));
  const fees = await calculateAssignmentFees(face);
  const supplierNet = purchasePrice - Math.round(fees.total / 2);
  const assignmentSpvOrgId = offerRow?.spvOrgId || spv.id;
  await assertOrgsKycVerified([inv.buyerOrgId, inv.supplierOrgId, assignmentSpvOrgId]);

  const [asgn] = await db.insert(s.assignments).values({
    invoiceId: inv.id,
    offerId: opts.offerId || null,
    consentId: opts.consentId || null,
    spvOrgId: assignmentSpvOrgId,
    supplierOrgId: inv.supplierOrgId,
    buyerOrgId: inv.buyerOrgId,
    assignmentType,
    purchasePrice: String(purchasePrice),
    faceValue: String(face),
    status: 'pending_settlement',
  }).returning();

  await db.insert(s.escrowLegs).values([
    { assignmentId: asgn.id, legType: 'disbursement_to_supplier', amount: String(supplierNet), status: 'pending' },
    { assignmentId: asgn.id, legType: 'collection_from_buyer', amount: String(face), status: 'pending' },
    { assignmentId: asgn.id, legType: 'fee_to_platform', amount: String(fees.total), status: 'pending' },
    { assignmentId: asgn.id, legType: 'payout_to_spv', amount: String(face - fees.total), status: 'pending' },
  ]);

  for (const line of fees.lines) {
    await db.insert(s.feeLedger).values({
      assignmentId: asgn.id,
      feeConfigId: line.feeConfigId,
      chargedToOrg: line.appliesTo === 'supplier' ? inv.supplierOrgId : assignmentSpvOrgId,
      amount: String(line.amount),
      status: 'accrued',
    });
  }
  if (fees.total > 0 && platform) {
    try {
      await walletCredit(platform.id, fees.total, `fee:accrual:${asgn.id}`, 'Simulated fee accrual to the platform ledger');
    } catch {
      /* ledger accrual must not block the assignment */
    }
  }

  // DvS: wallets and listing transfer happen at escrow disbursement (releaseEscrowLeg), not here.

  await transitionInvoice(inv.id, 'pending_settlement', opts.actorId, `Offer accepted — ${assignmentType} (awaiting settlement)`);
  await db.update(s.invoices).set({
    discountRateBps: bps,
    updatedAt: new Date(),
  }).where(eq(s.invoices.id, inv.id));

  await notifyOrgUsers(assignmentSpvOrgId, {
    type: 'assignment_pending_settlement',
    title: 'Receivable accepted — pending settlement',
    body: `${inv.iouRegistryId} — release escrow disbursement to complete DvS`,
    referenceType: 'assignment',
    referenceId: asgn.id,
    emailHtml: templates.assignmentCreated(inv.iouRegistryId || inv.id, assignmentType),
    emailSubject: emailSubjects.assignment(inv.iouRegistryId || inv.id),
    smsBody: `IOUX: ${inv.iouRegistryId} sold to SPV`,
  });
  await notifyOrgUsers(inv.buyerOrgId, {
    type: 'assignment_pending_settlement',
    title: 'Receivable accepted — pending settlement',
    body: `${inv.iouRegistryId} — payment and sale complete when SPV settles`,
    referenceType: 'assignment',
    referenceId: asgn.id,
    emailHtml: templates.assignmentCreated(inv.iouRegistryId || inv.id, assignmentType),
    emailSubject: emailSubjects.assignment(inv.iouRegistryId || inv.id),
  });
  await notifyOrgUsers(inv.supplierOrgId, {
    type: 'assignment_pending_settlement',
    title: 'Receivable accepted — pending settlement',
    body: `${inv.iouRegistryId} — funds release when SPV completes payment`,
    referenceType: 'assignment',
    referenceId: asgn.id,
    emailHtml: templates.assignmentCreated(inv.iouRegistryId || inv.id, assignmentType),
    emailSubject: emailSubjects.assignment(inv.iouRegistryId || inv.id),
  });

  try {
    const [supplier] = await db.select().from(s.organisations).where(eq(s.organisations.id, inv.supplierOrgId)).limit(1);
    const [buyer] = await db.select().from(s.organisations).where(eq(s.organisations.id, inv.buyerOrgId)).limit(1);
    const signatureImage = (await loadOrgSignatureImage(spv.id))
      || (await loadOrgSignatureImage(inv.supplierOrgId));
    const note = await generatePurchaseNote({
      orgId: inv.supplierOrgId,
      iouRegistryId: inv.iouRegistryId || inv.id,
      supplierName: supplier?.name || 'Supplier',
      buyerName: buyer?.name || 'Buyer',
      spvName: spv.name,
      faceValue: face,
      purchasePrice,
      discountAmount: Math.max(0, face - purchasePrice),
      feeTotal: fees.total,
      supplierFeeShare: Math.round(fees.total / 2),
      netProceeds: purchasePrice - Math.round(fees.total / 2),
      currency: inv.currency || 'KES',
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      invoiceNumber: inv.invoiceNumber,
      assignmentId: asgn.id,
      signatureImage,
    });
    await db.insert(s.orgDocuments).values({
      orgId: inv.supplierOrgId,
      invoiceId: inv.id,
      docType: 'purchase_note',
      fileUrl: note.url,
      uploadedBy: opts.actorId || null,
    });
    await notifyOrgUsers(inv.supplierOrgId, {
      type: 'purchase_note',
      title: `Purchase note ready: ${inv.iouRegistryId}`,
      body: `Face ${inv.currency || 'KES'} ${face.toLocaleString()}. Net proceeds ${inv.currency || 'KES'} ${(purchasePrice - Math.round(fees.total / 2)).toLocaleString()}. Open Documents to download the PDF.`,
      referenceType: 'invoice',
      referenceId: inv.id,
      emailHtml: templates.purchaseNote({
        iouId: inv.iouRegistryId || inv.id,
        face: `${inv.currency || 'KES'} ${face.toLocaleString()}`,
        net: `${inv.currency || 'KES'} ${(purchasePrice - Math.round(fees.total / 2)).toLocaleString()}`,
      }),
      emailSubject: emailSubjects.purchaseNote(inv.iouRegistryId || inv.id),
    });
  } catch (e) {
    console.warn('[pdf] purchase note generation failed', e);
  }

  await writeAudit({
    actorId: opts.actorId,
    action: 'assignment.created',
    resourceType: 'assignment',
    resourceId: asgn.id,
    details: { type: assignmentType, legacyType: opts.type, invoiceId: inv.id, dvs: 'pending_settlement' },
  });

  return asgn;
}

/** DvS settlement: SPV payment + IOU delivery (assignment activation) on disbursement. */
async function completeAssignmentSettlement(opts: {
  assignmentId: string;
  escrowLegId: string;
  actorId?: string;
}): Promise<void> {
  const [asgn] = await db.select().from(s.assignments).where(eq(s.assignments.id, opts.assignmentId)).limit(1);
  if (!asgn) return;
  if (asgn.status === 'active') return;

  const [inv] = await db.select().from(s.invoices).where(eq(s.invoices.id, asgn.invoiceId)).limit(1);
  if (!inv) return;

  // Multi-SPV: debit the SPV that owns this assignment (offer.spvOrgId), not the first SPV org.
  const [spv] = await db.select().from(s.organisations).where(eq(s.organisations.id, asgn.spvOrgId)).limit(1);
  if (!spv || spv.orgType !== 'spv') {
    throw new AppError(500, 'config_error', 'Assignment SPV organisation missing or invalid');
  }
  const platform = await getPlatformOrg();
  const purchasePrice = Number(asgn.purchasePrice);
  const face = Number(asgn.faceValue);
  const fees = await calculateAssignmentFees(face);
  const supplierNet = purchasePrice - Math.round(fees.total / 2);
  const localReference = `IOUX-TXN-${opts.escrowLegId.replace(/-/g, '').slice(0, 12)}`;

  // Prefer SimplyPay wallet transfer when configured; always keep local ledger for ops visibility.
  let pspTransfer: Awaited<ReturnType<typeof transferWallet>> | null = null;
  try {
    pspTransfer = await transferWallet({
      fromOrgId: spv.id,
      toOrgId: asgn.supplierOrgId,
      amount: supplierNet,
      currency: inv.currency || 'KES',
      reference: localReference,
      description: `Disbursement for ${inv.iouRegistryId || inv.id}`,
      metadata: { assignmentId: asgn.id, escrowLegId: opts.escrowLegId, invoiceId: inv.id, spvOrgId: spv.id },
    });
  } catch (e) {
    console.error('[simplypay] disbursement transfer failed', e);
    throw e;
  }

  await walletDebit(spv.id, purchasePrice, `settlement:${asgn.id}`, 'Purchase of receivable (DvS)');
  await walletCredit(asgn.supplierOrgId, supplierNet, `settlement:${asgn.id}`, 'Receivable sale proceeds');
  if (platform && fees.total > 0) {
    await walletCredit(platform.id, fees.total, `fee:${asgn.id}`, 'Platform fees');
  }

  await db.update(s.assignments).set({ status: 'active' }).where(eq(s.assignments.id, asgn.id));
  await db.update(s.invoices).set({
    listingStatus: 'sold',
    updatedAt: new Date(),
  }).where(eq(s.invoices.id, inv.id));

  const paymentReference = pspTransfer?.reference || localReference;
  const outstandingBuyer = face;
  const paymentMethod = pspTransfer && !pspTransfer.simulated ? 'simplypay_transfer' : 'spv_disbursement';

  // Registry row so disbursements appear in Payments (same table as partner repayments).
  await db.insert(s.paymentUpdates).values({
    invoiceId: inv.id,
    source: 'escrow_disbursement',
    amountPaid: String(supplierNet),
    outstandingBalance: String(outstandingBuyer),
    paymentMethod,
    afyaxReference: paymentReference,
  });

  await transitionInvoice(
    inv.id,
    'disbursed',
    opts.actorId,
    pspTransfer?.simulated
      ? 'Delivery vs settlement — simulated ledger disbursement recorded'
      : 'Delivery vs settlement — SimplyPay transfer + sale completed',
    {
      assignmentId: asgn.id,
      escrowLegId: opts.escrowLegId,
      purchasePrice,
      settlementAmount: supplierNet,
      paymentReference,
      iouxTransactionId: opts.escrowLegId,
      dvs: true,
      psp: pspTransfer ? {
        provider: pspTransfer.provider,
        simulated: pspTransfer.simulated,
        status: pspTransfer.status,
        reference: pspTransfer.reference,
      } : null,
    },
  );

  // Disbursement receipt PDF for supplier + SPV (buyer obligation still outstanding).
  try {
    const [buyerOrg] = await db.select().from(s.organisations).where(eq(s.organisations.id, inv.buyerOrgId)).limit(1);
    const [supplierOrg] = await db.select().from(s.organisations).where(eq(s.organisations.id, asgn.supplierOrgId)).limit(1);
    const signatureImage = (await loadOrgSignatureImage(spv.id))
      || (await loadOrgSignatureImage(asgn.supplierOrgId));
    const receiptOpts = {
      iouRegistryId: inv.iouRegistryId || inv.id,
      invoiceNumber: inv.invoiceNumber,
      buyerName: buyerOrg?.name || 'Buyer',
      supplierName: supplierOrg?.name || 'Supplier',
      spvName: spv.name,
      currency: inv.currency || 'KES',
      amountPaid: supplierNet,
      outstandingBalance: outstandingBuyer,
      reference: paymentReference,
      paymentMethod: 'spv_disbursement',
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      kind: 'disbursement' as const,
      signatureImage,
    };
    const supplierReceipt = await generatePaymentReceipt({ ...receiptOpts, orgId: asgn.supplierOrgId });
    await db.insert(s.orgDocuments).values({
      orgId: asgn.supplierOrgId,
      invoiceId: inv.id,
      docType: 'payment_receipt',
      fileUrl: supplierReceipt.url,
    });
    const spvReceipt = await generatePaymentReceipt({ ...receiptOpts, orgId: spv.id });
    await db.insert(s.orgDocuments).values({
      orgId: spv.id,
      invoiceId: inv.id,
      docType: 'payment_receipt',
      fileUrl: spvReceipt.url,
    });
    await notifyOrgUsers(asgn.supplierOrgId, {
      type: 'payment_receipt',
      title: `Disbursement receipt: ${inv.iouRegistryId || inv.id}`,
      body: `SPV disbursed ${inv.currency || 'KES'} ${supplierNet.toLocaleString()}. Download the PDF from Documents.`,
      referenceType: 'invoice',
      referenceId: inv.id,
      emailHtml: templates.paymentReceipt({
        iouId: inv.iouRegistryId || inv.id,
        paid: `${inv.currency || 'KES'} ${supplierNet.toLocaleString()}`,
        outstanding: `${inv.currency || 'KES'} ${outstandingBuyer.toLocaleString()}`,
      }),
      emailSubject: emailSubjects.paymentReceipt(inv.iouRegistryId || inv.id),
    });
  } catch (e) {
    console.warn('[pdf] disbursement receipt failed', e);
  }
}

export async function respondToOptIn(
  optInId: string,
  accept: boolean,
  userId: string,
  declineReason?: string,
  listedAmount?: number,
) {
  const [opt] = await db.select().from(s.optIns).where(eq(s.optIns.id, optInId)).limit(1);
  if (!opt) throw new AppError(404, 'not_found', 'Opt-in not found');
  if (opt.status !== 'pending') throw new AppError(400, 'invalid_state', 'Opt-in already responded');

  await db.update(s.optIns).set({
    status: accept ? 'accepted' : 'declined',
    declineReason: accept ? null : (declineReason || 'Declined'),
    respondedBy: userId,
    respondedAt: new Date(),
  }).where(eq(s.optIns.id, optInId));

  if (accept) {
    const [inv] = await db.select().from(s.invoices).where(eq(s.invoices.id, opt.invoiceId)).limit(1);
    if (!inv) throw new AppError(404, 'not_found', 'Invoice not found');
    const face = Number(inv.faceValue);
    // Finding 2.4 — if an accepted/pending SPV offer exists, that price is authoritative.
    const offers = await db.select().from(s.purchaseOffers).where(eq(s.purchaseOffers.invoiceId, inv.id));
    const acceptedOffer = offers.find((o) => o.status === 'accepted')
      || offers.find((o) => o.status === 'pending');
    let listed = listedAmount != null ? listedAmount : (inv.listedAmount != null ? Number(inv.listedAmount) : face);
    let discountBps: number | undefined;
    let offerId: string | undefined;
    if (acceptedOffer) {
      listed = Number(acceptedOffer.faceValue);
      discountBps = acceptedOffer.discountRateBps;
      offerId = acceptedOffer.id;
      if (acceptedOffer.status === 'pending') {
        await db.update(s.purchaseOffers).set({ status: 'accepted', respondedAt: new Date() })
          .where(eq(s.purchaseOffers.id, acceptedOffer.id));
        await db.update(s.purchaseOffers).set({ status: 'superseded', respondedAt: new Date() })
          .where(and(
            eq(s.purchaseOffers.invoiceId, inv.id),
            eq(s.purchaseOffers.status, 'pending'),
          ));
      }
    }
    if (!(listed > 0) || listed > face) {
      throw new AppError(400, 'invalid_listed_amount', 'Amount to sell must be > 0 and ≤ face value');
    }
    await db.update(s.invoices).set({
      listedAmount: String(listed),
      discountRateBps: discountBps ?? inv.discountRateBps,
      metadata: {
        ...(inv.metadata as object || {}),
        ...(offerId ? {
          acceptedOfferId: offerId,
          acceptedPurchasePrice: acceptedOffer ? Number(acceptedOffer.purchasePrice) : undefined,
          acceptedDiscountBps: discountBps,
        } : {}),
      },
      updatedAt: new Date(),
    }).where(eq(s.invoices.id, inv.id));
    // Hybrid path: SPV bid first sets offer_received; opt-in that consumes the offer
    // must pass through offer_accepted before createAssignment → pending_settlement.
    if (offerId && inv.status === 'offer_received') {
      await transitionInvoice(inv.id, 'offer_accepted', userId, 'Opt-in accepted pending SPV offer');
    }
    const asgn = await createAssignment({
      invoiceId: opt.invoiceId,
      type: offerId ? 'negotiated_offer' : 'standard_confirmation',
      actorId: userId,
      offerId,
      discountBps,
    });
    return { optIn: opt, assignment: asgn };
  }

  await transitionInvoice(opt.invoiceId, 'opt_in_declined', userId, declineReason);
  const [inv] = await db.select().from(s.invoices).where(eq(s.invoices.id, opt.invoiceId)).limit(1);
  if (inv) {
    const iou = inv.iouRegistryId || inv.id;
    await notifyOrgUsers(inv.buyerOrgId, {
      type: 'opt_in_declined',
      title: 'Supplier declined opt-in',
      body: `${iou} declined`,
      referenceType: 'invoice',
      referenceId: inv.id,
      emailHtml: templates.optInDeclined(iou, declineReason),
      emailSubject: emailSubjects.optInDeclined(iou),
    });
  }
  return { optIn: opt, assignment: null };
}

export async function respondToBuyerVerification(
  verificationId: string,
  accept: boolean,
  userId: string,
  rejectReason?: string,
  opts?: { bankStandingOrderRef?: string; standingOrderBank?: string },
) {
  const [v] = await db.select().from(s.buyerVerifications).where(eq(s.buyerVerifications.id, verificationId)).limit(1);
  if (!v) throw new AppError(404, 'not_found', 'Verification not found');
  if (v.status !== 'pending') throw new AppError(400, 'invalid_state', 'Already responded');

  if (!accept) {
    const reason = (rejectReason || '').trim();
    if (!reason) {
      throw new AppError(400, 'reason_required', 'A decline reason is required when rejecting verification');
    }
  }

  await db.update(s.buyerVerifications).set({
    status: accept ? 'verified' : 'rejected',
    rejectReason: accept ? null : (rejectReason || '').trim(),
    verifiedBy: userId,
    verifiedAt: new Date(),
  }).where(eq(s.buyerVerifications.id, verificationId));

  if (accept) {
    const now = new Date();
    // Path B: verification *is* obligor acknowledgement — record commitment before assign
    const patch: Partial<typeof s.invoices.$inferInsert> = {
      commitmentToPay: true,
      commitmentAckBy: userId,
      commitmentAckAt: now,
      updatedAt: now,
    };
    if (opts?.bankStandingOrderRef) {
      patch.bankStandingOrderRef = opts.bankStandingOrderRef;
      patch.standingOrderSetAt = now;
    }
    if (opts?.standingOrderBank) {
      patch.standingOrderBank = opts.standingOrderBank;
      patch.standingOrderSetAt = now;
    }
    await db.update(s.invoices).set(patch).where(eq(s.invoices.id, v.invoiceId));

    const asgn = await createAssignment({ invoiceId: v.invoiceId, type: 'standard_confirmation', actorId: userId });
    return { verification: v, assignment: asgn };
  }

  await transitionInvoice(v.invoiceId, 'buyer_rejected', userId, rejectReason);
  const [inv] = await db.select().from(s.invoices).where(eq(s.invoices.id, v.invoiceId)).limit(1);
  if (inv) {
    const iou = inv.iouRegistryId || inv.id;
    await notifyOrgUsers(inv.supplierOrgId, {
      type: 'verification_rejected',
      title: 'Buyer rejected verification',
      body: `${iou} was rejected`,
      referenceType: 'invoice',
      referenceId: inv.id,
      emailHtml: templates.verificationRejected(iou, rejectReason),
      emailSubject: emailSubjects.verificationRejected(iou),
    });
  }
  return { verification: v, assignment: null };
}

export async function releaseEscrowLeg(legId: string, actorId?: string) {
  const automation = await getSettlementAutomation();
  if (automation.killSwitch) {
    throw new AppError(423, 'settlement_paused', 'Settlement kill switch is on — disbursements are paused by an operator');
  }

  const [leg] = await db.select().from(s.escrowLegs).where(eq(s.escrowLegs.id, legId)).limit(1);
  if (!leg) throw new AppError(404, 'not_found', 'Escrow leg not found');
  if (!leg.legType.includes('disbursement')) {
    throw new AppError(400, 'invalid_leg', 'Not a disbursement leg');
  }

  // Allow resume when a prior attempt marked the leg released but settlement did not finish.
  let resume = false;
  if (leg.status === 'released' && leg.legType === 'disbursement_to_supplier') {
    const [asgn] = await db.select().from(s.assignments).where(eq(s.assignments.id, leg.assignmentId)).limit(1);
    if (asgn && asgn.status !== 'active') {
      resume = true;
    } else {
      throw new AppError(400, 'invalid_state', 'Leg not pending');
    }
  } else if (leg.status !== 'pending') {
    throw new AppError(400, 'invalid_state', 'Leg not pending');
  }

  if (leg.legType === 'disbursement_to_supplier') {
    const [asgn] = await db.select().from(s.assignments).where(eq(s.assignments.id, leg.assignmentId)).limit(1);
    if (asgn) {
      // Settle first — only mark released after success so a PSP failure does not stick the desk.
      await completeAssignmentSettlement({
        assignmentId: asgn.id,
        escrowLegId: leg.id,
        actorId,
      });
      if (!resume) {
        await db.update(s.escrowLegs).set({ status: 'released', executedAt: new Date() }).where(eq(s.escrowLegs.id, legId));
      }
      const [inv] = await db.select().from(s.invoices).where(eq(s.invoices.id, asgn.invoiceId)).limit(1);
      const iou = inv?.iouRegistryId || asgn.invoiceId;
      const amount = `KES ${Number(leg.amount).toLocaleString()}`;
      await notifyOrgUsers(asgn.spvOrgId, {
        type: 'escrow_disbursed',
        title: 'Escrow disbursement recorded',
        body: `${iou} — ${amount}. Receipt filed under Documents / Payments.`,
        referenceType: 'escrow_leg',
        referenceId: leg.id,
        emailHtml: templates.escrowDisbursedRecorded(iou, amount),
        emailSubject: emailSubjects.escrowDisburse(iou),
      });
      await notifyOrgUsers(asgn.supplierOrgId, {
        type: 'escrow_disbursed',
        title: 'Escrow disbursement recorded',
        body: `${iou} — ${amount} credited to supplier. Receipt filed under Documents / Payments.`,
        referenceType: 'escrow_leg',
        referenceId: leg.id,
        emailHtml: templates.escrowDisbursedRecorded(iou, amount),
        emailSubject: emailSubjects.escrowDisburse(iou),
      });
    }
  } else if (!resume) {
    await db.update(s.escrowLegs).set({ status: 'released', executedAt: new Date() }).where(eq(s.escrowLegs.id, legId));
  }

  const [fresh] = await db.select().from(s.escrowLegs).where(eq(s.escrowLegs.id, legId)).limit(1);
  return fresh || leg;
}

export async function collectEscrowLeg(legId: string, _actorId?: string) {
  const [leg] = await db.select().from(s.escrowLegs).where(eq(s.escrowLegs.id, legId)).limit(1);
  if (!leg) throw new AppError(404, 'not_found', 'Escrow leg not found');
  if (leg.status !== 'pending') throw new AppError(400, 'invalid_state', 'Leg not pending');
  if (!leg.legType.includes('collection')) {
    throw new AppError(400, 'invalid_leg', 'Not a collection leg');
  }

  await db.update(s.escrowLegs).set({ status: 'collected', executedAt: new Date() }).where(eq(s.escrowLegs.id, legId));

  const [asgn] = await db.select().from(s.assignments).where(eq(s.assignments.id, leg.assignmentId)).limit(1);
  if (asgn) {
    const [inv] = await db.select().from(s.invoices).where(eq(s.invoices.id, asgn.invoiceId)).limit(1);
    const iou = inv?.iouRegistryId || asgn.invoiceId;
    const amount = `KES ${Number(leg.amount).toLocaleString()}`;
    await notifyOrgUsers(asgn.spvOrgId, {
      type: 'escrow_collected',
      title: 'Escrow collection recorded',
      body: `${iou} — ${amount} (simulated ledger)`,
      referenceType: 'escrow_leg',
      referenceId: leg.id,
      emailHtml: templates.escrowCollectionRecorded(iou, amount),
      emailSubject: emailSubjects.escrowCollect(iou),
    });
    await notifyOrgUsers(asgn.buyerOrgId, {
      type: 'escrow_collected',
      title: 'Escrow collection recorded',
      body: `${iou} — ${amount} (simulated ledger)`,
      referenceType: 'escrow_leg',
      referenceId: leg.id,
      emailHtml: templates.escrowCollectionRecorded(iou, amount),
      emailSubject: emailSubjects.escrowCollect(iou),
    });
  }
  return leg;
}

export async function applyPaymentUpdate(data: {
  invoiceId?: string;
  iouRegistryId?: string;
  amountPaid: number;
  outstandingBalance: number;
  nextDueDate?: string;
  paymentMethod?: string;
  afyaxReference?: string;
  source?: string;
  paymentDate?: string;
  payerReference?: string;
  collectedBy?: string;
  externalPaymentId?: string;
}) {
  let inv;
  if (data.invoiceId) {
    [inv] = await db.select().from(s.invoices).where(eq(s.invoices.id, data.invoiceId)).limit(1);
  } else if (data.iouRegistryId) {
    [inv] = await db.select().from(s.invoices).where(eq(s.invoices.iouRegistryId, data.iouRegistryId)).limit(1);
  }
  if (!inv) throw new AppError(404, 'IOU_NOT_FOUND', 'Invoice not found');
  if (inv.status === 'settled') {
    throw new AppError(400, 'IOU_SETTLED', 'IOU is already settled');
  }

  const [asgnEarly] = await db.select().from(s.assignments).where(eq(s.assignments.invoiceId, inv.id)).limit(1);
  const soldToSpv = Boolean(asgnEarly && ['active', 'settled', 'pending'].includes(asgnEarly.status));
  // After purchase, collections belong to SPV until vendor remits (servicer model).
  const remittanceStatus = soldToSpv && (data.source || 'afyax') === 'afyax'
    ? 'unremitted'
    : 'n_a';

  const [paymentRow] = await db.insert(s.paymentUpdates).values({
    invoiceId: inv.id,
    source: data.source || 'afyax',
    amountPaid: String(data.amountPaid),
    outstandingBalance: String(data.outstandingBalance),
    nextDueDate: data.nextDueDate || null,
    paymentMethod: data.paymentMethod || null,
    afyaxReference: data.afyaxReference || null,
    paymentDate: data.paymentDate || null,
    payerReference: data.payerReference || null,
    collectedBy: data.collectedBy || (soldToSpv ? 'supplier' : null),
    externalPaymentId: data.externalPaymentId || null,
    remittanceStatus,
  }).returning();

  // R3 — listed but unsold: keep SPV offer book honest (cap listed amount + pending offers).
  const listedUnsold = !soldToSpv && (
    inv.listingStatus === 'listed'
    || ['listed', 'verified', 'offer_received', 'pending_opt_in'].includes(inv.status)
  );
  if (listedUnsold) {
    const priorListed = Number(inv.listedAmount ?? inv.faceValue);
    const capped = Math.max(0, Math.min(priorListed, data.outstandingBalance));
    await db.update(s.invoices).set({
      listedAmount: String(capped),
      metadata: {
        ...(inv.metadata as object || {}),
        outstandingBalance: data.outstandingBalance,
        lastPaymentAt: new Date().toISOString(),
      },
      updatedAt: new Date(),
    }).where(eq(s.invoices.id, inv.id));

    const openOffers = await db.select().from(s.purchaseOffers).where(
      and(eq(s.purchaseOffers.invoiceId, inv.id), eq(s.purchaseOffers.status, 'pending')),
    );
    for (const offer of openOffers) {
      const face = Number(offer.faceValue);
      if (capped + 0.001 < face) {
        const ratio = face > 0 ? capped / face : 0;
        const newPrice = Math.round(Number(offer.purchasePrice) * ratio * 100) / 100;
        await db.update(s.purchaseOffers).set({
          faceValue: String(capped),
          purchasePrice: String(newPrice),
        }).where(eq(s.purchaseOffers.id, offer.id));
      }
    }
  } else {
    await db.update(s.invoices).set({
      metadata: {
        ...(inv.metadata as object || {}),
        outstandingBalance: data.outstandingBalance,
        lastPaymentAt: new Date().toISOString(),
      },
      updatedAt: new Date(),
    }).where(eq(s.invoices.id, inv.id));
  }

  // Apply payment against earliest unpaid installments (recording only — settlement partner moved the cash)
  const installments = await db.select().from(s.installmentSchedules)
    .where(eq(s.installmentSchedules.invoiceId, inv.id))
    .orderBy(asc(s.installmentSchedules.installmentNo));
  let remaining = data.amountPaid;
  for (const row of installments) {
    if (remaining <= 0) break;
    if (row.status === 'paid') continue;
    const due = Number(row.amount) - Number(row.paidAmount || 0);
    if (due <= 0) continue;
    const apply = Math.min(remaining, due);
    const newPaid = Number(row.paidAmount || 0) + apply;
    const fullyPaid = newPaid >= Number(row.amount) - 0.001;
    await db.update(s.installmentSchedules).set({
      paidAmount: String(newPaid),
      status: fullyPaid ? 'paid' : 'partial',
      paidAt: fullyPaid ? new Date() : row.paidAt,
    }).where(eq(s.installmentSchedules.id, row.id));
    remaining -= apply;
  }

  const asgn = asgnEarly;
  if (asgn && soldToSpv) {
    // Local ledger only — cash still sits with vendor until remittance (R5).
    await walletCredit(asgn.spvOrgId, data.amountPaid, `payment:${inv.id}`, 'Buyer payment via AfyaX (owed to SPV)');

    const payFees = await calculatePerPaymentFees(data.amountPaid);
    const platform = await getPlatformOrg();
    if (payFees.total > 0 && platform) {
      await walletDebit(asgn.spvOrgId, payFees.total, `fee:payment:${inv.id}`, 'Per-payment platform fee');
      await walletCredit(platform.id, payFees.total, `fee:payment:${inv.id}`, 'Per-payment platform fee');
      for (const line of payFees.lines) {
        await db.insert(s.feeLedger).values({
          assignmentId: asgn.id,
          feeConfigId: line.feeConfigId,
          chargedToOrg: asgn.spvOrgId,
          amount: String(line.amount),
          status: 'collected',
        });
      }
    }

    await notifyOrgUsers(asgn.spvOrgId, {
      type: 'payment_received',
      title: `Payment update recorded: KES ${data.amountPaid.toLocaleString()}`,
      body: `On ${inv.iouRegistryId}. Outstanding (as reported): KES ${data.outstandingBalance.toLocaleString()}`,
      referenceType: 'invoice',
      referenceId: inv.id,
      emailHtml: templates.paymentReceived(
        `KES ${data.amountPaid.toLocaleString()}`,
        `KES ${data.outstandingBalance.toLocaleString()}`,
        inv.iouRegistryId || inv.id,
      ),
      emailSubject: emailSubjects.payment(inv.iouRegistryId || undefined),
      smsBody: `IOUX: Payment update KES ${data.amountPaid} on ${inv.iouRegistryId}`,
    });
    await notifyOrgUsers(inv.buyerOrgId, {
      type: 'payment_received',
      title: `Payment update recorded: KES ${data.amountPaid.toLocaleString()}`,
      body: `On ${inv.iouRegistryId}. Outstanding: KES ${data.outstandingBalance.toLocaleString()}`,
      referenceType: 'invoice',
      referenceId: inv.id,
      emailHtml: templates.paymentReceived(
        `KES ${data.amountPaid.toLocaleString()}`,
        `KES ${data.outstandingBalance.toLocaleString()}`,
        inv.iouRegistryId || inv.id,
      ),
      emailSubject: emailSubjects.payment(inv.iouRegistryId || undefined),
    });
    try {
      const [buyerOrg] = await db.select().from(s.organisations).where(eq(s.organisations.id, inv.buyerOrgId)).limit(1);
      const [supplierOrg] = await db.select().from(s.organisations).where(eq(s.organisations.id, inv.supplierOrgId)).limit(1);
      const receipt = await generatePaymentReceipt({
        orgId: inv.buyerOrgId,
        iouRegistryId: inv.iouRegistryId || inv.id,
        invoiceNumber: inv.invoiceNumber,
        buyerName: buyerOrg?.name || 'Buyer',
        supplierName: supplierOrg?.name || 'Supplier',
        currency: inv.currency || 'KES',
        amountPaid: data.amountPaid,
        outstandingBalance: data.outstandingBalance,
        reference: data.afyaxReference,
        paymentMethod: data.paymentMethod,
        issueDate: inv.issueDate,
        dueDate: inv.dueDate,
      });
      await db.insert(s.orgDocuments).values({
        orgId: inv.buyerOrgId,
        invoiceId: inv.id,
        docType: 'payment_receipt',
        fileUrl: receipt.url,
      });
      await notifyOrgUsers(inv.buyerOrgId, {
        type: 'payment_receipt',
        title: `Payment receipt: ${inv.iouRegistryId}`,
        body: `Recorded ${inv.currency || 'KES'} ${data.amountPaid.toLocaleString()}. Outstanding ${inv.currency || 'KES'} ${data.outstandingBalance.toLocaleString()}. Download the PDF from Documents.`,
        referenceType: 'invoice',
        referenceId: inv.id,
        emailHtml: templates.paymentReceipt({
          iouId: inv.iouRegistryId || inv.id,
          paid: `${inv.currency || 'KES'} ${data.amountPaid.toLocaleString()}`,
          outstanding: `${inv.currency || 'KES'} ${data.outstandingBalance.toLocaleString()}`,
        }),
        emailSubject: emailSubjects.paymentReceipt(inv.iouRegistryId || inv.id),
      });
    } catch (e) {
      console.warn('[pdf] payment receipt failed', e);
    }
  }

  // Outbound lifecycle: payment_updated on every recorded repayment; settled when balance hits 0.
  // Delivered only when the platform integration has the event enabled + lifecycle URL configured.
  emitPlatformWebhook(inv.id, 'iou.payment_updated', {
    amountPaid: data.amountPaid,
    outstandingBalance: data.outstandingBalance,
    paymentMethod: data.paymentMethod || null,
    afyaxReference: data.afyaxReference || null,
    iouxTransactionId: paymentRow.id,
    remittanceStatus,
    source: data.source || 'afyax',
  });

  if (data.outstandingBalance <= 0) {
    await transitionInvoice(inv.id, 'settled', null, 'Fully paid');
    if (asgn) {
      await db.update(s.assignments).set({ status: 'settled' }).where(eq(s.assignments.id, asgn.id));
    }
    const iou = inv.iouRegistryId || inv.id;
    const settledPayload = {
      type: 'invoice_settled',
      title: 'Invoice settled',
      body: `${iou} marked settled (partner-reported zero balance)`,
      referenceType: 'invoice',
      referenceId: inv.id,
      emailHtml: templates.invoiceSettled(iou),
      emailSubject: emailSubjects.settled(iou),
    };
    if (asgn) {
      await notifyOrgUsers(asgn.spvOrgId, settledPayload);
      await notifyOrgUsers(asgn.supplierOrgId, settledPayload);
    }
    await notifyOrgUsers(inv.buyerOrgId, settledPayload);
  }

  return {
    ok: true,
    duplicate: false,
    invoiceId: inv.id,
    iouRegistryId: inv.iouRegistryId,
    iouxTransactionId: paymentRow.id,
    amountPaid: data.amountPaid,
    outstandingBalance: data.outstandingBalance,
    received: true,
    settled: data.outstandingBalance <= 0,
    remittanceStatus,
  };
}

/**
 * P0.6 — Explicit settlement recording (partner-reported; IOUX does not move cash).
 * Closes collection escrow legs, marks invoice/assignment settled, notifies parties.
 */
export async function recordSettlement(opts: {
  invoiceId?: string;
  iouRegistryId?: string;
  actorId?: string;
  source?: string;
  note?: string;
  amountPaid?: number;
}) {
  let inv;
  if (opts.invoiceId) {
    [inv] = await db.select().from(s.invoices).where(eq(s.invoices.id, opts.invoiceId)).limit(1);
  } else if (opts.iouRegistryId) {
    [inv] = await db.select().from(s.invoices).where(eq(s.invoices.iouRegistryId, opts.iouRegistryId)).limit(1);
  }
  if (!inv) throw new AppError(404, 'not_found', 'Invoice not found');

  if (inv.status === 'settled') {
    return { invoiceId: inv.id, alreadySettled: true };
  }

  const [asgn] = await db.select().from(s.assignments).where(eq(s.assignments.invoiceId, inv.id)).limit(1);

  if (asgn) {
    const legs = await db.select().from(s.escrowLegs).where(eq(s.escrowLegs.assignmentId, asgn.id));
    for (const leg of legs) {
      if (leg.status === 'pending' && (leg.legType.includes('collection') || leg.legType.includes('payout') || leg.legType.includes('fee'))) {
        await db.update(s.escrowLegs).set({
          status: 'released',
          executedAt: new Date(),
        }).where(eq(s.escrowLegs.id, leg.id));
      }
    }
    await db.update(s.assignments).set({ status: 'settled' }).where(eq(s.assignments.id, asgn.id));
  }

  await transitionInvoice(inv.id, 'settled', opts.actorId || null, opts.note || `Settlement recorded (${opts.source || 'manual'})`);

  const iou = inv.iouRegistryId || inv.id;
  const settledPayload = {
    type: 'invoice_settled',
    title: 'Settlement recorded',
    body: `${iou} marked settled${opts.note ? ` — ${opts.note}` : ''} (partner-reported; IOUX does not move cash)`,
    referenceType: 'invoice',
    referenceId: inv.id,
    emailHtml: templates.invoiceSettled(iou),
    emailSubject: emailSubjects.settled(iou),
  };
  if (asgn) {
    await notifyOrgUsers(asgn.spvOrgId, settledPayload);
    await notifyOrgUsers(asgn.supplierOrgId, settledPayload);
  }
  await notifyOrgUsers(inv.buyerOrgId, settledPayload);

  await writeAudit({
    actorId: opts.actorId,
    action: 'settlement.recorded',
    resourceType: 'invoice',
    resourceId: inv.id,
    details: { source: opts.source || 'manual', note: opts.note, amountPaid: opts.amountPaid },
  });

  return { invoiceId: inv.id, settled: true, assignmentId: asgn?.id };
}

export async function listInvoicesForOrg(orgId: string, role: string) {
  if (role === 'admin' || role === 'spv') {
    return db.select().from(s.invoices).orderBy(desc(s.invoices.createdAt));
  }
  if (role === 'buyer') {
    return db.select().from(s.invoices).where(eq(s.invoices.buyerOrgId, orgId)).orderBy(desc(s.invoices.createdAt));
  }
  return db.select().from(s.invoices).where(eq(s.invoices.supplierOrgId, orgId)).orderBy(desc(s.invoices.createdAt));
}
