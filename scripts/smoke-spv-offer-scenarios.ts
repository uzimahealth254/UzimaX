/**
 * Full back-to-back E2E for SPV offer / assignment scenarios S1–S5.
 * Requires: npm run dev:api (+ seeded demo accounts)
 *
 * Usage: npx tsx scripts/smoke-spv-offer-scenarios.ts
 */
const BASE = process.env.API_URL || 'http://localhost:8787/api/v1';
const PASS = process.env.DEMO_PASSWORD || 'Uzima2026!';
const AFYAX_KEY = process.env.AFYAX_DEMO_API_KEY || 'uzima_afyax_demo_key_9c2e1b7f';

type Result = {
  id: string;
  name: string;
  makeOfferUsed: boolean;
  assignmentType: string | null;
  finalStatus: string | null;
  escrowReleased: boolean;
  pass: boolean;
  detail: string;
};

const results: Result[] = [];

async function json(method: string, path: string, body?: unknown, token?: string, apiKey?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (apiKey) headers['X-Api-Key'] = apiKey;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${JSON.stringify(data)}`);
  return data;
}

async function login(email: string) {
  const data = await json('POST', '/auth/login', { email, password: PASS });
  return {
    token: data.accessToken as string,
    orgId: (data.user?.organisationId || data.user?.orgId) as string,
    partyId: data.user?.uzimaPartyId as string | undefined,
  };
}

async function otpFor(path: string, token: string): Promise<string | undefined> {
  try {
    const res = await json('POST', path, {}, token);
    return res.demoHint as string | undefined;
  } catch {
    return undefined;
  }
}

async function invoiceStatus(id: string, token: string) {
  const inv = await json('GET', `/invoices/${id}`, undefined, token);
  return inv.status as string;
}

async function assignmentFor(invoiceId: string, token: string) {
  const asgn = await json('GET', '/assignments', undefined, token);
  const row = (asgn.data as any[]).find((a) => a.invoiceId === invoiceId);
  return row || null;
}

async function releaseDisbursement(invoiceId: string, spvTok: string) {
  const asgn = await assignmentFor(invoiceId, spvTok);
  if (!asgn) return { released: false, reason: 'no assignment' };
  const escrow = await json('GET', '/escrow', undefined, spvTok);
  const legs = (escrow.data || escrow) as any[];
  const list = Array.isArray(legs) ? legs : [];
  const leg = list.find(
    (l) =>
      l.assignmentId === asgn.id &&
      String(l.legType || '').includes('disbursement') &&
      l.status !== 'released',
  );
  if (!leg) return { released: false, reason: 'no pending disbursement leg', assignmentId: asgn.id };
  await json('POST', `/escrow/${leg.id}/release`, {}, spvTok);
  return { released: true, legId: leg.id, assignmentId: asgn.id };
}

function dates(daysDue = 45) {
  const issue = new Date().toISOString().slice(0, 10);
  const due = new Date(Date.now() + daysDue * 86400000).toISOString().slice(0, 10);
  return { issueDate: issue, dueDate: due };
}

async function resolveOrgIds(buyerOrgId: string, supplierOrgId: string) {
  if (!buyerOrgId || !supplierOrgId) throw new Error('Could not resolve buyer/supplier org ids');
  return { buyerOrgId, supplierOrgId };
}

async function runS1(buyerTok: string, supplierTok: string, spvTok: string, supplierOrgId: string) {
  const stamp = Date.now();
  const inv = await json(
    'POST',
    '/invoices',
    {
      origin: 'buyer_posted',
      supplierOrgId,
      invoiceNumber: `E2E-S1-${stamp}`,
      faceValue: 800000,
      currency: 'KES',
      ...dates(),
      description: 'E2E S1 Path A standard — no Make offer',
      commitmentToPay: true,
    },
    buyerTok,
  );
  const statusOpen = await invoiceStatus(inv.id, buyerTok);
  if (statusOpen !== 'awaiting_opt_in') throw new Error(`S1 expected awaiting_opt_in, got ${statusOpen}`);

  const opts = await json('GET', '/opt-ins', undefined, supplierTok);
  const pending = (opts.data as any[]).find((o) => o.invoiceId === inv.id && o.status === 'pending');
  if (!pending) throw new Error('S1: no pending opt-in');
  const otp = await otpFor(`/opt-ins/${pending.id}/request-otp`, supplierTok);
  await json('POST', `/opt-ins/${pending.id}/respond`, { accept: true, otp }, supplierTok);

  const asgn = await assignmentFor(inv.id, spvTok);
  const statusAfter = await invoiceStatus(inv.id, spvTok);
  const escrow = await releaseDisbursement(inv.id, spvTok);
  const finalStatus = await invoiceStatus(inv.id, spvTok);

  const pass =
    asgn?.assignmentType === 'standard_confirmation' &&
    ['pending_settlement', 'assigned', 'disbursed'].includes(statusAfter) &&
    escrow.released;

  results.push({
    id: 'S1',
    name: 'Path A standard (no Make offer)',
    makeOfferUsed: false,
    assignmentType: asgn?.assignmentType || null,
    finalStatus,
    escrowReleased: escrow.released,
    pass: !!pass,
    detail: `iou=${inv.iouRegistryId} open=${statusOpen} afterOptIn=${statusAfter} type=${asgn?.assignmentType} escrow=${JSON.stringify(escrow)}`,
  });
}

async function runS2(buyerTok: string, supplierTok: string, spvTok: string, buyerOrgId: string) {
  const stamp = Date.now();
  const inv = await json(
    'POST',
    '/invoices',
    {
      origin: 'supplier_listed',
      buyerOrgId,
      invoiceNumber: `E2E-S2-${stamp}`,
      faceValue: 650000,
      currency: 'KES',
      ...dates(30),
      description: 'E2E S2 Path B standard — no Make offer',
      supportingDocs: [{ name: 'invoice.pdf', url: '/mock/docs/invoice.pdf', docType: 'invoice' }],
    },
    supplierTok,
  );
  const statusOpen = await invoiceStatus(inv.id, supplierTok);
  if (statusOpen !== 'awaiting_buyer_verification') {
    throw new Error(`S2 expected awaiting_buyer_verification, got ${statusOpen}`);
  }

  const vers = await json('GET', '/buyer-verifications', undefined, buyerTok);
  const pending = (vers.data as any[]).find((v) => v.invoiceId === inv.id && v.status === 'pending');
  if (!pending) throw new Error('S2: no pending buyer verification');
  const otp = await otpFor(`/buyer-verifications/${pending.id}/request-otp`, buyerTok);
  await json('POST', `/buyer-verifications/${pending.id}/respond`, { accept: true, otp }, buyerTok);

  const asgn = await assignmentFor(inv.id, spvTok);
  const statusAfter = await invoiceStatus(inv.id, spvTok);
  const escrow = await releaseDisbursement(inv.id, spvTok);
  const finalStatus = await invoiceStatus(inv.id, spvTok);

  const pass =
    asgn?.assignmentType === 'standard_confirmation' &&
    ['pending_settlement', 'assigned', 'disbursed'].includes(statusAfter) &&
    escrow.released;

  results.push({
    id: 'S2',
    name: 'Path B standard (no Make offer)',
    makeOfferUsed: false,
    assignmentType: asgn?.assignmentType || null,
    finalStatus,
    escrowReleased: escrow.released,
    pass: !!pass,
    detail: `iou=${inv.iouRegistryId} open=${statusOpen} afterVerify=${statusAfter} type=${asgn?.assignmentType} escrow=${JSON.stringify(escrow)}`,
  });
}

async function runS3(buyerTok: string, supplierTok: string, spvTok: string, supplierOrgId: string) {
  const stamp = Date.now();
  // Negotiated path: buyer_posted → SPV offer → supplier accept offer → buyer consent → escrow.
  const inv = await json(
    'POST',
    '/invoices',
    {
      origin: 'buyer_posted',
      supplierOrgId,
      invoiceNumber: `E2E-S3-${stamp}`,
      faceValue: 900000,
      currency: 'KES',
      ...dates(),
      description: 'E2E S3 Negotiated Make offer',
      commitmentToPay: true,
    },
    buyerTok,
  );

  const offer = await json(
    'POST',
    '/offers',
    { invoiceId: inv.id, discountRate: 4.5 },
    spvTok,
  );
  const afterOffer = await invoiceStatus(inv.id, spvTok);
  if (afterOffer !== 'offer_received') throw new Error(`S3 expected offer_received, got ${afterOffer}`);

  const otpOffer = await otpFor(`/offers/${offer.id}/request-otp`, supplierTok);
  await json('POST', `/offers/${offer.id}/respond`, { accept: true, otp: otpOffer }, supplierTok);
  const afterAccept = await invoiceStatus(inv.id, supplierTok);
  if (afterAccept !== 'offer_accepted') throw new Error(`S3 expected offer_accepted, got ${afterAccept}`);

  const consents = await json('GET', '/consents', undefined, buyerTok);
  const consent = (consents.data as any[]).find((c) => c.invoiceId === inv.id && c.status === 'pending');
  if (!consent) throw new Error('S3: no pending consent');
  const otpConsent = await otpFor(`/consents/${consent.id}/request-otp`, buyerTok);
  if (!otpConsent) throw new Error('S3: no consent OTP demoHint');
  await json('POST', `/consents/${consent.id}/confirm-sign`, { otp: otpConsent }, buyerTok);

  const asgn = await assignmentFor(inv.id, spvTok);
  const statusAfter = await invoiceStatus(inv.id, spvTok);
  const escrow = await releaseDisbursement(inv.id, spvTok);
  const finalStatus = await invoiceStatus(inv.id, spvTok);

  const pass =
    asgn?.assignmentType === 'negotiated_offer' &&
    ['pending_settlement', 'assigned', 'disbursed'].includes(statusAfter) &&
    escrow.released;

  results.push({
    id: 'S3',
    name: 'Negotiated offer (Make offer → accept → consent)',
    makeOfferUsed: true,
    assignmentType: asgn?.assignmentType || null,
    finalStatus,
    escrowReleased: escrow.released,
    pass: !!pass,
    detail: `iou=${inv.iouRegistryId} offer=${offer.id} afterOffer=${afterOffer} afterAccept=${afterAccept} afterConsent=${statusAfter} type=${asgn?.assignmentType} escrow=${JSON.stringify(escrow)}`,
  });
}

async function runS4(buyerTok: string, supplierTok: string, spvTok: string, supplierOrgId: string) {
  const stamp = Date.now();
  const inv = await json(
    'POST',
    '/invoices',
    {
      origin: 'buyer_posted',
      supplierOrgId,
      invoiceNumber: `E2E-S4-${stamp}`,
      faceValue: 720000,
      currency: 'KES',
      ...dates(),
      description: 'E2E S4 Hybrid — offer then opt-in',
      commitmentToPay: true,
    },
    buyerTok,
  );

  const offer = await json(
    'POST',
    '/offers',
    { invoiceId: inv.id, discountRate: 5 },
    spvTok,
  );
  const afterOffer = await invoiceStatus(inv.id, spvTok);

  const opts = await json('GET', '/opt-ins', undefined, supplierTok);
  const pending = (opts.data as any[]).find((o) => o.invoiceId === inv.id && o.status === 'pending');
  if (!pending) throw new Error('S4: no pending opt-in after bid (opt-in may have been cleared)');
  const otp = await otpFor(`/opt-ins/${pending.id}/request-otp`, supplierTok);
  await json(
    'POST',
    `/opt-ins/${pending.id}/respond`,
    { accept: true, otp, listedAmount: 720000 },
    supplierTok,
  );

  const asgn = await assignmentFor(inv.id, spvTok);
  const statusAfter = await invoiceStatus(inv.id, spvTok);
  const escrow = await releaseDisbursement(inv.id, spvTok);
  const finalStatus = await invoiceStatus(inv.id, spvTok);

  // Hybrid: opt-in consuming pending offer → negotiated_offer
  const pass =
    asgn?.assignmentType === 'negotiated_offer' &&
    ['pending_settlement', 'assigned', 'disbursed'].includes(statusAfter) &&
    escrow.released;

  results.push({
    id: 'S4',
    name: 'Hybrid: bid on awaiting_opt_in then opt-in',
    makeOfferUsed: true,
    assignmentType: asgn?.assignmentType || null,
    finalStatus,
    escrowReleased: escrow.released,
    pass: !!pass,
    detail: `iou=${inv.iouRegistryId} offer=${offer.id} afterOffer=${afterOffer} afterOptIn=${statusAfter} type=${asgn?.assignmentType} escrow=${JSON.stringify(escrow)}`,
  });
}

async function runS5(
  spvTok: string,
  buyerPartyId: string,
  supplierPartyId: string,
) {
  const stamp = Date.now();
  if (!buyerPartyId || !supplierPartyId) throw new Error('S5: missing party ids');

  const created = await json(
    'POST',
    '/external/invoices',
    {
      submissionType: 'buyer_credit_sale',
      buyerPartyId,
      supplierPartyId,
      invoiceNumber: `E2E-S5-${stamp}`,
      faceValue: 550000,
      currency: 'KES',
      ...dates(),
      description: 'E2E S5 Partner API Path A — supplier off-portal',
      commitmentToPay: true,
    },
    undefined,
    AFYAX_KEY,
  );

  const iouRegistryId = created.iouRegistryId as string;
  const invoiceId = (created.invoiceId || created.id) as string;

  const optIn = await json(
    'POST',
    '/external/opt-ins',
    {
      iouRegistryId,
      decision: 'accept',
      actorEmail: 'supplier@ioux.africa',
      evidence: 'E2E S5 AfyaX opt-in button simulation',
    },
    undefined,
    AFYAX_KEY,
  );

  const asgn = await assignmentFor(invoiceId, spvTok);
  const statusAfter = await invoiceStatus(invoiceId, spvTok);
  const escrow = await releaseDisbursement(invoiceId, spvTok);
  const finalStatus = await invoiceStatus(invoiceId, spvTok);

  const pass =
    asgn?.assignmentType === 'standard_confirmation' &&
    ['pending_settlement', 'assigned', 'disbursed'].includes(statusAfter) &&
    escrow.released &&
    !!optIn.assignmentId;

  results.push({
    id: 'S5',
    name: 'Partner API Path A (supplier stays in AfyaX)',
    makeOfferUsed: false,
    assignmentType: asgn?.assignmentType || null,
    finalStatus,
    escrowReleased: escrow.released,
    pass: !!pass,
    detail: `iou=${iouRegistryId} apiStatus=${optIn.status} afterOptIn=${statusAfter} type=${asgn?.assignmentType} assignmentId=${optIn.assignmentId} escrow=${JSON.stringify(escrow)}`,
  });
}

async function main() {
  console.log('=== SPV offer scenarios E2E (S1–S5) ===');
  await json('GET', '/health');

  const buyer = await login('buyer@ioux.africa');
  const supplier = await login('supplier@ioux.africa');
  const spv = await login('spv@ioux.africa');
  const buyerTok = buyer.token;
  const supplierTok = supplier.token;
  const spvTok = spv.token;
  const { buyerOrgId, supplierOrgId } = await resolveOrgIds(buyer.orgId, supplier.orgId);
  console.log({ buyerOrgId, supplierOrgId, buyerPartyId: buyer.partyId, supplierPartyId: supplier.partyId });

  console.log('\n--- S1 Path A standard ---');
  try {
    await runS1(buyerTok, supplierTok, spvTok, supplierOrgId);
  } catch (e) {
    results.push({
      id: 'S1',
      name: 'Path A standard (no Make offer)',
      makeOfferUsed: false,
      assignmentType: null,
      finalStatus: null,
      escrowReleased: false,
      pass: false,
      detail: String(e),
    });
  }

  console.log('\n--- S2 Path B standard ---');
  try {
    await runS2(buyerTok, supplierTok, spvTok, buyerOrgId);
  } catch (e) {
    results.push({
      id: 'S2',
      name: 'Path B standard (no Make offer)',
      makeOfferUsed: false,
      assignmentType: null,
      finalStatus: null,
      escrowReleased: false,
      pass: false,
      detail: String(e),
    });
  }

  console.log('\n--- S3 Negotiated ---');
  try {
    await runS3(buyerTok, supplierTok, spvTok, supplierOrgId);
  } catch (e) {
    results.push({
      id: 'S3',
      name: 'Negotiated offer (Make offer → accept → consent)',
      makeOfferUsed: true,
      assignmentType: null,
      finalStatus: null,
      escrowReleased: false,
      pass: false,
      detail: String(e),
    });
  }

  console.log('\n--- S4 Hybrid ---');
  try {
    await runS4(buyerTok, supplierTok, spvTok, supplierOrgId);
  } catch (e) {
    results.push({
      id: 'S4',
      name: 'Hybrid: bid on awaiting_opt_in then opt-in',
      makeOfferUsed: true,
      assignmentType: null,
      finalStatus: null,
      escrowReleased: false,
      pass: false,
      detail: String(e),
    });
  }

  console.log('\n--- S5 Partner API ---');
  try {
    await runS5(spvTok, buyer.partyId!, supplier.partyId!);
  } catch (e) {
    results.push({
      id: 'S5',
      name: 'Partner API Path A (supplier stays in AfyaX)',
      makeOfferUsed: false,
      assignmentType: null,
      finalStatus: null,
      escrowReleased: false,
      pass: false,
      detail: String(e),
    });
  }

  console.log('\n=== RESULTS ===');
  for (const r of results) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'} ${r.id} | makeOffer=${r.makeOfferUsed} | type=${r.assignmentType} | status=${r.finalStatus} | escrow=${r.escrowReleased}`);
    console.log(`     ${r.detail}`);
  }
  const failed = results.filter((r) => !r.pass);
  if (failed.length) {
    console.error(`\n${failed.length} scenario(s) failed`);
    process.exit(1);
  }
  console.log('\nAll scenarios passed');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
