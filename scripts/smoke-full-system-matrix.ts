/**
 * Full-system E2E matrix: join → finish (settled / declines / cancel / edges).
 * Requires: npm run dev:api, seeded demo, ALLOW_DEMO_OTP, AFYAX_WEBHOOK_SECRET
 *
 * Usage: npx tsx scripts/smoke-full-system-matrix.ts
 */
import 'dotenv/config';
import crypto from 'crypto';

const BASE = process.env.API_URL || 'http://localhost:8787/api/v1';
const PASS = process.env.DEMO_PASSWORD || 'Uzima2026!';
const AFYAX_KEY = process.env.AFYAX_DEMO_API_KEY || 'uzima_afyax_demo_key_9c2e1b7f';
const WEBHOOK_SECRET = process.env.AFYAX_WEBHOOK_SECRET || '';

type Result = {
  id: string;
  wave: string;
  name: string;
  finalStatus: string | null;
  pass: boolean;
  detail: string;
};

const results: Result[] = [];

function record(r: Result) {
  results.push(r);
  console.log(`${r.pass ? 'PASS' : 'FAIL'} [${r.wave}] ${r.id} — ${r.name} → ${r.finalStatus ?? 'n/a'}`);
  if (!r.pass) console.log(`     ${r.detail}`);
}

async function json(
  method: string,
  path: string,
  body?: unknown,
  token?: string,
  apiKey?: string,
  extraHeaders?: Record<string, string>,
) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(extraHeaders || {}) };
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

async function jsonRaw(
  method: string,
  path: string,
  body: unknown,
  headers: Record<string, string>,
) {
  const raw = JSON.stringify(body);
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: raw,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, raw };
}

async function login(email: string, password = PASS) {
  const data = await json('POST', '/auth/login', { email, password });
  return {
    token: data.accessToken as string,
    orgId: (data.user?.organisationId || data.user?.orgId) as string,
    partyId: data.user?.uzimaPartyId as string | undefined,
    mustChangePassword: !!data.user?.mustChangePassword,
    userId: data.user?.id as string | undefined,
  };
}

async function otpFor(path: string, token: string) {
  try {
    const res = await json('POST', path, {}, token);
    return res.demoHint as string | undefined;
  } catch {
    return undefined;
  }
}

function dates(daysDue = 45) {
  return {
    issueDate: new Date().toISOString().slice(0, 10),
    dueDate: new Date(Date.now() + daysDue * 86400000).toISOString().slice(0, 10),
  };
}

async function invoiceStatus(id: string, token: string) {
  const inv = await json('GET', `/invoices/${id}`, undefined, token);
  return { status: inv.status as string, face: Number(inv.faceValue || inv.amount || 0), iou: inv.iouRegistryId as string, listed: inv.listedAmount != null ? Number(inv.listedAmount) : null };
}

async function assignmentFor(invoiceId: string, token: string) {
  const asgn = await json('GET', '/assignments', undefined, token);
  return ((asgn.data as any[]) || []).find((a) => a.invoiceId === invoiceId) || null;
}

async function releaseDisbursement(invoiceId: string, spvTok: string) {
  const asgn = await assignmentFor(invoiceId, spvTok);
  if (!asgn) return { released: false, reason: 'no assignment' as string };
  const escrow = await json('GET', '/escrow', undefined, spvTok);
  const list = (escrow.data || []) as any[];
  const leg = list.find(
    (l) => l.assignmentId === asgn.id && String(l.legType || '').includes('disbursement') && l.status !== 'released',
  );
  if (!leg) return { released: false, reason: 'no pending disbursement', assignmentId: asgn.id };
  await json('POST', `/escrow/${leg.id}/release`, {}, spvTok);
  return { released: true, legId: leg.id, assignmentId: asgn.id };
}

async function settleViaWebhook(iouRegistryId: string, face: number) {
  if (!WEBHOOK_SECRET) throw new Error('AFYAX_WEBHOOK_SECRET missing');
  const body = {
    iouRegistryId,
    amountPaid: face,
    outstandingBalance: 0,
    paymentMethod: 'bank',
    idempotencyKey: `e2e-settle-${iouRegistryId}-${Date.now()}`,
  };
  const raw = JSON.stringify(body);
  const ts = String(Math.floor(Date.now() / 1000));
  const sig = crypto.createHmac('sha256', WEBHOOK_SECRET).update(`${ts}.${raw}`).digest('hex');
  const res = await fetch(`${BASE}/webhooks/payment-update`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Api-Key': AFYAX_KEY,
      'X-Afyax-Timestamp': ts,
      'X-Afyax-Signature': `sha256=${sig}`,
    },
    body: raw,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`payment-update → ${res.status} ${JSON.stringify(data)}`);
  return data;
}

async function pathAToSettled(
  buyerTok: string,
  supplierTok: string,
  spvTok: string,
  supplierOrgId: string,
  label: string,
  extras?: { listedAmount?: number },
) {
  const stamp = Date.now();
  const face = 800000;
  const inv = await json(
    'POST',
    '/invoices',
    {
      origin: 'buyer_posted',
      supplierOrgId,
      invoiceNumber: `${label}-${stamp}`,
      faceValue: face,
      currency: 'KES',
      ...dates(),
      description: `Full matrix ${label}`,
      commitmentToPay: true,
    },
    buyerTok,
  );
  const opts = await json('GET', '/opt-ins', undefined, supplierTok);
  const pending = (opts.data as any[]).find((o) => o.invoiceId === inv.id && o.status === 'pending');
  if (!pending) throw new Error('no pending opt-in');
  const otp = await otpFor(`/opt-ins/${pending.id}/request-otp`, supplierTok);
  await json(
    'POST',
    `/opt-ins/${pending.id}/respond`,
    { accept: true, otp, listedAmount: extras?.listedAmount },
    supplierTok,
  );
  const escrow = await releaseDisbursement(inv.id, spvTok);
  if (!escrow.released) throw new Error(`escrow failed ${JSON.stringify(escrow)}`);
  const meta = await invoiceStatus(inv.id, spvTok);
  await settleViaWebhook(meta.iou, extras?.listedAmount ?? face);
  const after = await invoiceStatus(inv.id, spvTok);
  return { invoiceId: inv.id, ...after };
}

// ─── Wave 1: Join ───────────────────────────────────────────────

async function wave1() {
  console.log('\n=== WAVE 1 — Join rails ===');
  const admin = await login('admin@ioux.africa');
  const stamp = Date.now();

  // J2+J3
  try {
    const buyerOrg = await json(
      'POST',
      '/organisations',
      {
        name: `Matrix Buyer ${stamp}`,
        orgType: 'buyer',
        registrationNo: `MB-${stamp}`,
        kraPin: `P${stamp}B`,
        address: 'Nairobi',
        contactEmail: `matrix.buyer.${stamp}@example.com`,
        kycStatus: 'pending',
      },
      admin.token,
    );
    const supplierOrg = await json(
      'POST',
      '/organisations',
      {
        name: `Matrix Supplier ${stamp}`,
        orgType: 'supplier',
        registrationNo: `MS-${stamp}`,
        kraPin: `P${stamp}S`,
        address: 'Mombasa',
        contactEmail: `matrix.supplier.${stamp}@example.com`,
        kycStatus: 'pending',
      },
      admin.token,
    );
    // Production step: admin verifies KYC before the org can trade (KYC trade gate)
    await json('PATCH', `/organisations/${buyerOrg.id}`, { kycStatus: 'verified' }, admin.token);
    await json('PATCH', `/organisations/${supplierOrg.id}`, { kycStatus: 'verified' }, admin.token);
    const tempPass = `Matrix!${stamp}Aa`;
    const buyerEmail = `matrix.buyer.${stamp}@example.com`;
    const supplierEmail = `matrix.supplier.${stamp}@example.com`;
    await json(
      'POST',
      '/admin/users/invite',
      { email: buyerEmail, fullName: 'Matrix Buyer', role: 'buyer', orgId: buyerOrg.id, temporaryPassword: tempPass },
      admin.token,
    );
    await json(
      'POST',
      '/admin/users/invite',
      { email: supplierEmail, fullName: 'Matrix Supplier', role: 'supplier', orgId: supplierOrg.id, temporaryPassword: tempPass },
      admin.token,
    );
    const buyerLogin = await login(buyerEmail, tempPass);
    if (!buyerLogin.mustChangePassword) throw new Error('expected mustChangePassword');
    await json('POST', '/auth/change-password', { currentPassword: tempPass, newPassword: `Changed!${stamp}Aa` }, buyerLogin.token);
    const buyer2 = await login(buyerEmail, `Changed!${stamp}Aa`);

    // KYC-G1: a supplier whose KYC is not verified cannot be put on an IOU (trade gate)
    try {
      const pendingSupplier = await json(
        'POST',
        '/organisations',
        {
          name: `Matrix Pending Supplier ${stamp}`,
          orgType: 'supplier',
          registrationNo: `MPS-${stamp}`,
          kraPin: `P${stamp}X`,
          address: 'Kisumu',
          contactEmail: `matrix.pending.${stamp}@example.com`,
          kycStatus: 'pending',
        },
        admin.token,
      );
      const blocked = await jsonRaw(
        'POST',
        '/invoices',
        {
          origin: 'buyer_posted',
          supplierOrgId: pendingSupplier.id,
          invoiceNumber: `KYC-G1-${stamp}`,
          faceValue: 100000,
          currency: 'KES',
          ...dates(),
          description: 'KYC-G1 gate test',
          commitmentToPay: true,
        },
        { Authorization: `Bearer ${buyer2.token}` },
      );
      const code = (blocked.data as any)?.error;
      record({
        id: 'KYC-G1',
        wave: 'W1',
        name: 'Pending-KYC supplier blocked from IOU',
        finalStatus: 'blocked',
        pass: blocked.status === 403 && code === 'kyc_not_verified',
        detail: `status=${blocked.status} error=${code}`,
      });
    } catch (e) {
      record({ id: 'KYC-G1', wave: 'W1', name: 'Pending-KYC supplier blocked from IOU', finalStatus: null, pass: false, detail: String(e) });
    }

    record({
      id: 'J2+J3',
      wave: 'W1',
      name: 'Admin create orgs + invite + change password',
      finalStatus: 'active',
      pass: !!buyer2.token && !!supplierOrg.id,
      detail: `buyerOrg=${buyerOrg.uzimaPartyId} supplierOrg=${supplierOrg.uzimaPartyId}`,
    });
    return { admin, buyerOrg, supplierOrg, buyerEmail, supplierEmail, tempPass: `Changed!${stamp}Aa`, stamp };
  } catch (e) {
    record({ id: 'J2+J3', wave: 'W1', name: 'Admin create orgs + invite', finalStatus: null, pass: false, detail: String(e) });
    throw e;
  }
}

async function wave1PartnerAndAccess(ctx: Awaited<ReturnType<typeof wave1>>) {
  const stamp = ctx.stamp;

  // J6+J7
  try {
    const buyerParty = await json(
      'POST',
      '/parties',
      {
        name: `API Buyer ${stamp}`,
        orgType: 'buyer',
        afyaxId: `afyax-buyer-${stamp}`,
        contactEmail: `api.buyer.${stamp}@example.com`,
        kycStatus: 'verified',
      },
      undefined,
      AFYAX_KEY,
    );
    const supplierParty = await json(
      'POST',
      '/parties',
      {
        name: `API Supplier ${stamp}`,
        orgType: 'supplier',
        afyaxId: `afyax-supplier-${stamp}`,
        contactEmail: `api.supplier.${stamp}@example.com`,
        kycStatus: 'verified',
      },
      undefined,
      AFYAX_KEY,
    );
    const apiUser = await json(
      'POST',
      '/users',
      {
        email: `api.supplier.user.${stamp}@example.com`,
        fullName: 'API Supplier User',
        role: 'supplier',
        orgId: supplierParty.id || supplierParty.organisationId,
        uzimaPartyId: supplierParty.uzimaPartyId,
        isSignatory: true,
        capacity: 'both',
        sendInviteEmail: false,
      },
      undefined,
      AFYAX_KEY,
    );
    record({
      id: 'J6+J7',
      wave: 'W1',
      name: 'Partner parties + user (supplier never needs portal)',
      finalStatus: 'created',
      pass: !!(buyerParty.uzimaPartyId && supplierParty.uzimaPartyId && apiUser.id),
      detail: `buyer=${buyerParty.uzimaPartyId} supplier=${supplierParty.uzimaPartyId} user=${apiUser.email}`,
    });
    Object.assign(ctx, { apiBuyerParty: buyerParty, apiSupplierParty: supplierParty, apiSupplierEmail: apiUser.email });
  } catch (e) {
    record({ id: 'J6+J7', wave: 'W1', name: 'Partner parties + user', finalStatus: null, pass: false, detail: String(e) });
  }

  // J4+J5
  try {
    const proposer = await login('buyer@ioux.africa');
    const email = `access.mate.${stamp}@example.com`;
    const reqRow = await json(
      'POST',
      '/access-requests',
      { fullName: 'Access Mate', email, capacity: 'checker', isSignatory: true },
      proposer.token,
    );
    const decided = await json(
      'POST',
      `/access-requests/${reqRow.id}/decide`,
      { decision: 'approved' },
      ctx.admin.token,
    );
    if (!decided.inviteToken) throw new Error('demo inviteToken missing — restart API after demo token patch');
    const acceptPass = `Accept!${stamp}Aa1`;
    await json('POST', '/access-requests/accept', { token: decided.inviteToken, password: acceptPass });
    const mate = await login(email, acceptPass);
    record({
      id: 'J4+J5',
      wave: 'W1',
      name: 'Access request approve + accept-invite',
      finalStatus: 'accepted',
      pass: !!mate.token,
      detail: `email=${email} org=${mate.orgId}`,
    });
  } catch (e) {
    record({ id: 'J4+J5', wave: 'W1', name: 'Access request + accept', finalStatus: null, pass: false, detail: String(e) });
  }

  // J8 credential invite (spot)
  try {
    const invite = await json(
      'POST',
      '/credential-invites',
      {
        contactEmail: `cred.${stamp}@example.com`,
        contactName: 'Cred Contact',
        orgId: ctx.buyerOrg.id,
        projectName: `Matrix key ${stamp}`,
        environment: 'sandbox',
        scopes: ['invoices:read', 'invoices:write'],
      },
      ctx.admin.token,
    );
    const token = invite.inviteToken || invite.token;
    if (!token) {
      record({
        id: 'J8',
        wave: 'W1',
        name: 'Credential invite created (claim token may be email-only)',
        finalStatus: invite.status || 'created',
        pass: !!invite.id,
        detail: `id=${invite.id} — raw claim token not in response (expected if not demo-exposed)`,
      });
    } else {
      const claimed = await json('POST', '/credential-invites/claim', { token });
      record({
        id: 'J8',
        wave: 'W1',
        name: 'Credential invite claim',
        finalStatus: 'claimed',
        pass: !!(claimed.apiKey || claimed.key),
        detail: `prefix=${(claimed.apiKey || claimed.key || '').slice(0, 12)}`,
      });
    }
  } catch (e) {
    record({ id: 'J8', wave: 'W1', name: 'Credential invite', finalStatus: null, pass: false, detail: String(e) });
  }

  return ctx;
}

// ─── Wave 2: Happy paths to settled ─────────────────────────────

async function wave2() {
  console.log('\n=== WAVE 2 — Happy paths to settled ===');
  const buyer = await login('buyer@ioux.africa');
  const supplier = await login('supplier@ioux.africa');
  const spv = await login('spv@ioux.africa');

  // HP-A1
  try {
    const r = await pathAToSettled(buyer.token, supplier.token, spv.token, supplier.orgId, 'HP-A1');
    record({ id: 'HP-A1', wave: 'W2', name: 'Path A standard → settled', finalStatus: r.status, pass: r.status === 'settled', detail: `iou=${r.iou}` });
  } catch (e) {
    record({ id: 'HP-A1', wave: 'W2', name: 'Path A standard → settled', finalStatus: null, pass: false, detail: String(e) });
  }

  // HP-A2
  try {
    const stamp = Date.now();
    const inv = await json(
      'POST',
      '/invoices',
      {
        origin: 'supplier_listed',
        buyerOrgId: buyer.orgId,
        invoiceNumber: `HP-A2-${stamp}`,
        faceValue: 650000,
        currency: 'KES',
        ...dates(30),
        description: 'HP-A2 Path B',
        supportingDocs: [{ name: 'invoice.pdf', url: '/mock/docs/invoice.pdf', docType: 'invoice' }],
      },
      supplier.token,
    );
    const vers = await json('GET', '/buyer-verifications', undefined, buyer.token);
    const pending = (vers.data as any[]).find((v) => v.invoiceId === inv.id && v.status === 'pending');
    const otp = await otpFor(`/buyer-verifications/${pending.id}/request-otp`, buyer.token);
    await json('POST', `/buyer-verifications/${pending.id}/respond`, { accept: true, otp }, buyer.token);
    const escrow = await releaseDisbursement(inv.id, spv.token);
    if (!escrow.released) throw new Error(JSON.stringify(escrow));
    const meta = await invoiceStatus(inv.id, spv.token);
    await settleViaWebhook(meta.iou, 650000);
    const after = await invoiceStatus(inv.id, spv.token);
    record({ id: 'HP-A2', wave: 'W2', name: 'Path B standard → settled', finalStatus: after.status, pass: after.status === 'settled', detail: `iou=${after.iou}` });
  } catch (e) {
    record({ id: 'HP-A2', wave: 'W2', name: 'Path B standard → settled', finalStatus: null, pass: false, detail: String(e) });
  }

  // HP-A3 negotiated
  try {
    const stamp = Date.now();
    const inv = await json(
      'POST',
      '/invoices',
      {
        origin: 'buyer_posted',
        supplierOrgId: supplier.orgId,
        invoiceNumber: `HP-A3-${stamp}`,
        faceValue: 900000,
        currency: 'KES',
        ...dates(),
        description: 'HP-A3 negotiated',
        commitmentToPay: true,
      },
      buyer.token,
    );
    const offer = await json('POST', '/offers', { invoiceId: inv.id, discountRate: 4.5 }, spv.token);
    const otpOffer = await otpFor(`/offers/${offer.id}/request-otp`, supplier.token);
    await json('POST', `/offers/${offer.id}/respond`, { accept: true, otp: otpOffer }, supplier.token);
    const consents = await json('GET', '/consents', undefined, buyer.token);
    const consent = (consents.data as any[]).find((c) => c.invoiceId === inv.id && c.status === 'pending');
    const otpConsent = await otpFor(`/consents/${consent.id}/request-otp`, buyer.token);
    await json('POST', `/consents/${consent.id}/confirm-sign`, { otp: otpConsent }, buyer.token);
    const escrow = await releaseDisbursement(inv.id, spv.token);
    if (!escrow.released) throw new Error(JSON.stringify(escrow));
    const meta = await invoiceStatus(inv.id, spv.token);
    await settleViaWebhook(meta.iou, 900000);
    const after = await invoiceStatus(inv.id, spv.token);
    const asgn = await assignmentFor(inv.id, spv.token);
    record({
      id: 'HP-A3',
      wave: 'W2',
      name: 'Negotiated offer → settled',
      finalStatus: after.status,
      pass: after.status === 'settled' && asgn?.assignmentType === 'negotiated_offer',
      detail: `iou=${after.iou} type=${asgn?.assignmentType}`,
    });
  } catch (e) {
    record({ id: 'HP-A3', wave: 'W2', name: 'Negotiated → settled', finalStatus: null, pass: false, detail: String(e) });
  }

  // HP-A4 hybrid
  try {
    const stamp = Date.now();
    const inv = await json(
      'POST',
      '/invoices',
      {
        origin: 'buyer_posted',
        supplierOrgId: supplier.orgId,
        invoiceNumber: `HP-A4-${stamp}`,
        faceValue: 720000,
        currency: 'KES',
        ...dates(),
        description: 'HP-A4 hybrid',
        commitmentToPay: true,
      },
      buyer.token,
    );
    await json('POST', '/offers', { invoiceId: inv.id, discountRate: 5 }, spv.token);
    const opts = await json('GET', '/opt-ins', undefined, supplier.token);
    const pending = (opts.data as any[]).find((o) => o.invoiceId === inv.id && o.status === 'pending');
    const otp = await otpFor(`/opt-ins/${pending.id}/request-otp`, supplier.token);
    await json('POST', `/opt-ins/${pending.id}/respond`, { accept: true, otp }, supplier.token);
    const escrow = await releaseDisbursement(inv.id, spv.token);
    if (!escrow.released) throw new Error(JSON.stringify(escrow));
    const meta = await invoiceStatus(inv.id, spv.token);
    await settleViaWebhook(meta.iou, 720000);
    const after = await invoiceStatus(inv.id, spv.token);
    const asgn = await assignmentFor(inv.id, spv.token);
    record({
      id: 'HP-A4',
      wave: 'W2',
      name: 'Hybrid bid+opt-in → settled',
      finalStatus: after.status,
      pass: after.status === 'settled' && asgn?.assignmentType === 'negotiated_offer',
      detail: `iou=${after.iou} type=${asgn?.assignmentType}`,
    });
  } catch (e) {
    record({ id: 'HP-A4', wave: 'W2', name: 'Hybrid → settled', finalStatus: null, pass: false, detail: String(e) });
  }

  // HP-A5 API Path A
  try {
    const stamp = Date.now();
    const created = await json(
      'POST',
      '/external/invoices',
      {
        submissionType: 'buyer_credit_sale',
        buyerPartyId: buyer.partyId,
        supplierPartyId: supplier.partyId,
        invoiceNumber: `HP-A5-${stamp}`,
        faceValue: 550000,
        currency: 'KES',
        ...dates(),
        description: 'HP-A5 API Path A',
        commitmentToPay: true,
      },
      undefined,
      AFYAX_KEY,
    );
    const invoiceId = created.invoiceId || created.id;
    await json(
      'POST',
      '/external/opt-ins',
      {
        iouRegistryId: created.iouRegistryId,
        decision: 'accept',
        actorEmail: 'supplier@ioux.africa',
        evidence: 'HP-A5 E2E',
      },
      undefined,
      AFYAX_KEY,
    );
    const escrow = await releaseDisbursement(invoiceId, spv.token);
    if (!escrow.released) throw new Error(JSON.stringify(escrow));
    await settleViaWebhook(created.iouRegistryId, 550000);
    const after = await invoiceStatus(invoiceId, spv.token);
    record({
      id: 'HP-A5',
      wave: 'W2',
      name: 'API Path A (supplier off-portal) → settled',
      finalStatus: after.status,
      pass: after.status === 'settled',
      detail: `iou=${created.iouRegistryId}`,
    });
  } catch (e) {
    record({ id: 'HP-A5', wave: 'W2', name: 'API Path A → settled', finalStatus: null, pass: false, detail: String(e) });
  }

  // HP-A6 API Path B
  try {
    const stamp = Date.now();
    const created = await json(
      'POST',
      '/external/invoices',
      {
        submissionType: 'supplier_list',
        buyerPartyId: buyer.partyId,
        supplierPartyId: supplier.partyId,
        invoiceNumber: `HP-A6-${stamp}`,
        faceValue: 480000,
        currency: 'KES',
        ...dates(30),
        description: 'HP-A6 API Path B',
        supportingDocs: [{ name: 'inv.pdf', url: '/mock/docs/invoice.pdf', docType: 'invoice' }],
        commitmentToPay: true,
      },
      undefined,
      AFYAX_KEY,
    );
    const invoiceId = created.invoiceId || created.id;
    const vers = await json('GET', '/buyer-verifications', undefined, buyer.token);
    const pending = (vers.data as any[]).find((v) => v.invoiceId === invoiceId && v.status === 'pending');
    if (!pending) throw new Error(`expected verification, status=${created.status}`);
    const otp = await otpFor(`/buyer-verifications/${pending.id}/request-otp`, buyer.token);
    await json('POST', `/buyer-verifications/${pending.id}/respond`, { accept: true, otp }, buyer.token);
    const escrow = await releaseDisbursement(invoiceId, spv.token);
    if (!escrow.released) throw new Error(JSON.stringify(escrow));
    await settleViaWebhook(created.iouRegistryId, 480000);
    const after = await invoiceStatus(invoiceId, spv.token);
    record({
      id: 'HP-A6',
      wave: 'W2',
      name: 'API Path B → settled',
      finalStatus: after.status,
      pass: after.status === 'settled',
      detail: `iou=${created.iouRegistryId}`,
    });
  } catch (e) {
    record({ id: 'HP-A6', wave: 'W2', name: 'API Path B → settled', finalStatus: null, pass: false, detail: String(e) });
  }

  return { buyer, supplier, spv };
}

// ─── Wave 3: Gates / variants ───────────────────────────────────

async function wave3(actors: Awaited<ReturnType<typeof wave2>>) {
  console.log('\n=== WAVE 3 — Gates / variants ===');
  const { buyer, supplier, spv } = actors;
  const admin = await login('admin@ioux.africa');

  // HP-V2 waive — patch the buyer's primary programme (avoid duplicate-programme find races)
  let primaryProgId: string | null = null;
  try {
    const stamp = Date.now();
    const progs = await json('GET', '/programmes', undefined, admin.token);
    const list = (progs.data || progs) as any[];
    const primary = list.find((p) => p.buyerOrgId === buyer.orgId && p.status === 'active')
      || list.find((p) => !p.buyerOrgId && p.status === 'active');
    if (!primary?.id) throw new Error('no programme to patch for waive');
    primaryProgId = primary.id;
    await json('PATCH', `/programmes/${primary.id}`, { buyerVerificationRule: 'waived' }, admin.token);
    // Pause other buyer-specific programmes so resolveActiveProgramme hits the waived one
    for (const p of list.filter((x) => x.buyerOrgId === buyer.orgId && x.id !== primary.id && x.status === 'active')) {
      await json('PATCH', `/programmes/${p.id}`, { status: 'paused' }, admin.token);
    }
    const inv = await json(
      'POST',
      '/invoices',
      {
        origin: 'supplier_listed',
        buyerOrgId: buyer.orgId,
        invoiceNumber: `HP-V2-${stamp}`,
        faceValue: 510000,
        currency: 'KES',
        ...dates(30),
        description: 'HP-V2 waived',
        supportingDocs: [{ name: 'invoice.pdf', url: '/mock/docs/invoice.pdf', docType: 'invoice' }],
        commitmentToPay: true,
      },
      supplier.token,
    );
    const open = await invoiceStatus(inv.id, supplier.token);
    if (open.status !== 'listed') throw new Error(`expected listed after waive, got ${open.status}`);
    const offer = await json('POST', '/offers', { invoiceId: inv.id, discountRate: 4.5 }, spv.token);
    const otpOffer = await otpFor(`/offers/${offer.id}/request-otp`, supplier.token);
    await json('POST', `/offers/${offer.id}/respond`, { accept: true, otp: otpOffer }, supplier.token);
    const consents = await json('GET', '/consents', undefined, buyer.token);
    const consent = (consents.data as any[]).find((c) => c.invoiceId === inv.id && c.status === 'pending');
    const otpConsent = await otpFor(`/consents/${consent.id}/request-otp`, buyer.token);
    await json('POST', `/consents/${consent.id}/confirm-sign`, { otp: otpConsent }, buyer.token);
    const escrow = await releaseDisbursement(inv.id, spv.token);
    if (!escrow.released) throw new Error(JSON.stringify(escrow));
    await settleViaWebhook(open.iou, 510000);
    const after = await invoiceStatus(inv.id, spv.token);
    await json('PATCH', `/programmes/${primary.id}`, { buyerVerificationRule: 'required' }, admin.token);
    record({
      id: 'HP-V2',
      wave: 'W3',
      name: 'Verification waived → negotiated → settled',
      finalStatus: after.status,
      pass: after.status === 'settled',
      detail: `iou=${after.iou} open=${open.status}`,
    });
  } catch (e) {
    if (primaryProgId) {
      try { await json('PATCH', `/programmes/${primaryProgId}`, { buyerVerificationRule: 'required' }, admin.token); } catch { /* ignore */ }
    }
    record({ id: 'HP-V2', wave: 'W3', name: 'Waive verify', finalStatus: null, pass: false, detail: String(e) });
  }

  // HP-P1 partial
  try {
    const r = await pathAToSettled(buyer.token, supplier.token, spv.token, supplier.orgId, 'HP-P1', { listedAmount: 400000 });
    record({
      id: 'HP-P1',
      wave: 'W3',
      name: 'Partial sale listedAmount < face → settled',
      finalStatus: r.status,
      pass: r.status === 'settled',
      detail: `iou=${r.iou} listed=${r.listed}`,
    });
  } catch (e) {
    record({ id: 'HP-P1', wave: 'W3', name: 'Partial sale', finalStatus: null, pass: false, detail: String(e) });
  }

  // NP-1 opt-in decline
  try {
    const stamp = Date.now();
    const inv = await json(
      'POST',
      '/invoices',
      {
        origin: 'buyer_posted',
        supplierOrgId: supplier.orgId,
        invoiceNumber: `NP-1-${stamp}`,
        faceValue: 300000,
        currency: 'KES',
        ...dates(),
        description: 'NP-1 decline',
        commitmentToPay: true,
      },
      buyer.token,
    );
    const opts = await json('GET', '/opt-ins', undefined, supplier.token);
    const pending = (opts.data as any[]).find((o) => o.invoiceId === inv.id && o.status === 'pending');
    await json('POST', `/opt-ins/${pending.id}/respond`, { accept: false, declineReason: 'Not selling' }, supplier.token);
    const after = await invoiceStatus(inv.id, buyer.token);
    record({
      id: 'NP-1',
      wave: 'W3',
      name: 'Opt-in decline',
      finalStatus: after.status,
      pass: after.status === 'opt_in_declined',
      detail: `iou=${after.iou}`,
    });
  } catch (e) {
    record({ id: 'NP-1', wave: 'W3', name: 'Opt-in decline', finalStatus: null, pass: false, detail: String(e) });
  }

  // NP-2 buyer reject
  try {
    const stamp = Date.now();
    const inv = await json(
      'POST',
      '/invoices',
      {
        origin: 'supplier_listed',
        buyerOrgId: buyer.orgId,
        invoiceNumber: `NP-2-${stamp}`,
        faceValue: 310000,
        currency: 'KES',
        ...dates(30),
        description: 'NP-2 reject',
        supportingDocs: [{ name: 'invoice.pdf', url: '/mock/docs/invoice.pdf', docType: 'invoice' }],
      },
      supplier.token,
    );
    const vers = await json('GET', '/buyer-verifications', undefined, buyer.token);
    const pending = (vers.data as any[]).find((v) => v.invoiceId === inv.id && v.status === 'pending');
    await json(
      'POST',
      `/buyer-verifications/${pending.id}/respond`,
      { accept: false, rejectReason: 'amount_mismatch' },
      buyer.token,
    );
    const after = await invoiceStatus(inv.id, supplier.token);
    record({
      id: 'NP-2',
      wave: 'W3',
      name: 'Buyer verify reject',
      finalStatus: after.status,
      pass: after.status === 'buyer_rejected',
      detail: `iou=${after.iou}`,
    });
  } catch (e) {
    record({ id: 'NP-2', wave: 'W3', name: 'Buyer reject', finalStatus: null, pass: false, detail: String(e) });
  }

  // NP-5 withdraw
  try {
    const stamp = Date.now();
    const created = await json(
      'POST',
      '/external/invoices',
      {
        submissionType: 'buyer_credit_sale',
        buyerPartyId: buyer.partyId,
        supplierPartyId: supplier.partyId,
        invoiceNumber: `NP-5-${stamp}`,
        faceValue: 220000,
        currency: 'KES',
        ...dates(),
        description: 'NP-5 withdraw',
        commitmentToPay: true,
      },
      undefined,
      AFYAX_KEY,
    );
    const invoiceId = created.invoiceId || created.id;
    await json('POST', `/external/invoices/${invoiceId}/withdraw`, {}, undefined, AFYAX_KEY);
    const after = await invoiceStatus(invoiceId, spv.token);
    record({
      id: 'NP-5',
      wave: 'W3',
      name: 'Partner withdraw pre-sale',
      finalStatus: after.status,
      pass: after.status === 'cancelled',
      detail: `iou=${created.iouRegistryId}`,
    });
  } catch (e) {
    record({ id: 'NP-5', wave: 'W3', name: 'Withdraw', finalStatus: null, pass: false, detail: String(e) });
  }

  // NP-3 offer decline
  try {
    const stamp = Date.now();
    const inv = await json(
      'POST',
      '/invoices',
      {
        origin: 'buyer_posted',
        supplierOrgId: supplier.orgId,
        invoiceNumber: `NP-3-${stamp}`,
        faceValue: 330000,
        currency: 'KES',
        ...dates(),
        description: 'NP-3 offer decline',
        commitmentToPay: true,
      },
      buyer.token,
    );
    const offer = await json('POST', '/offers', { invoiceId: inv.id, discountRate: 4.5 }, spv.token);
    await json('POST', `/offers/${offer.id}/respond`, { accept: false }, supplier.token);
    const after = await invoiceStatus(inv.id, spv.token);
    record({
      id: 'NP-3',
      wave: 'W3',
      name: 'Offer decline reopens to listed',
      finalStatus: after.status,
      pass: after.status === 'listed',
      detail: `iou=${after.iou}`,
    });
  } catch (e) {
    record({ id: 'NP-3', wave: 'W3', name: 'Offer decline', finalStatus: null, pass: false, detail: String(e) });
  }

  // NP-4 consent decline
  try {
    const stamp = Date.now();
    const inv = await json(
      'POST',
      '/invoices',
      {
        origin: 'buyer_posted',
        supplierOrgId: supplier.orgId,
        invoiceNumber: `NP-4-${stamp}`,
        faceValue: 340000,
        currency: 'KES',
        ...dates(),
        description: 'NP-4 consent decline',
        commitmentToPay: true,
      },
      buyer.token,
    );
    const offer = await json('POST', '/offers', { invoiceId: inv.id, discountRate: 4.5 }, spv.token);
    const otpOffer = await otpFor(`/offers/${offer.id}/request-otp`, supplier.token);
    await json('POST', `/offers/${offer.id}/respond`, { accept: true, otp: otpOffer }, supplier.token);
    const consents = await json('GET', '/consents', undefined, buyer.token);
    const consent = (consents.data as any[]).find((c) => c.invoiceId === inv.id && c.status === 'pending');
    await json('POST', `/consents/${consent.id}/decline`, { reason: 'Terms not acceptable' }, buyer.token);
    const after = await invoiceStatus(inv.id, spv.token);
    record({
      id: 'NP-4',
      wave: 'W3',
      name: 'Consent decline reopens to listed',
      finalStatus: after.status,
      pass: after.status === 'listed',
      detail: `iou=${after.iou}`,
    });
  } catch (e) {
    record({ id: 'NP-4', wave: 'W3', name: 'Consent decline', finalStatus: null, pass: false, detail: String(e) });
  }
}

// ─── Wave 4: Edges ──────────────────────────────────────────────

async function wave4(actors: Awaited<ReturnType<typeof wave2>>) {
  console.log('\n=== WAVE 4 — Edge finish / ops ===');
  const { buyer, supplier, spv } = actors;
  const admin = await login('admin@ioux.africa');

  // NP-15 Scenario D — early repay while unsold
  try {
    const stamp = Date.now();
    const face = 600000;
    const inv = await json(
      'POST',
      '/invoices',
      {
        origin: 'buyer_posted',
        supplierOrgId: supplier.orgId,
        invoiceNumber: `NP-15-${stamp}`,
        faceValue: face,
        currency: 'KES',
        ...dates(),
        description: 'Scenario D early repay',
        commitmentToPay: true,
      },
      buyer.token,
    );
    const meta0 = await invoiceStatus(inv.id, buyer.token);
    // Partial payment while awaiting_opt_in / unsold
    const body = {
      iouRegistryId: meta0.iou,
      amountPaid: 200000,
      outstandingBalance: 400000,
      paymentMethod: 'bank',
      idempotencyKey: `e2e-scenD-${stamp}`,
    };
    const raw = JSON.stringify(body);
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = crypto.createHmac('sha256', WEBHOOK_SECRET).update(`${ts}.${raw}`).digest('hex');
    const payRes = await fetch(`${BASE}/webhooks/payment-update`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': AFYAX_KEY,
        'X-Afyax-Timestamp': ts,
        'X-Afyax-Signature': `sha256=${sig}`,
      },
      body: raw,
    });
    const payData = await payRes.json().catch(() => ({}));
    if (!payRes.ok) throw new Error(`early pay → ${payRes.status} ${JSON.stringify(payData)}`);

    const opts = await json('GET', '/opt-ins', undefined, supplier.token);
    const pending = (opts.data as any[]).find((o) => o.invoiceId === inv.id && o.status === 'pending');
    if (pending) {
      const otp = await otpFor(`/opt-ins/${pending.id}/request-otp`, supplier.token);
      await json('POST', `/opt-ins/${pending.id}/respond`, { accept: true, otp, listedAmount: 400000 }, supplier.token);
      const escrow = await releaseDisbursement(inv.id, spv.token);
      if (escrow.released) {
        await settleViaWebhook(meta0.iou, 400000);
      }
    }
    const after = await invoiceStatus(inv.id, spv.token);
    record({
      id: 'NP-15',
      wave: 'W4',
      name: 'Scenario D early repay then sell residual',
      finalStatus: after.status,
      pass: ['settled', 'pending_settlement', 'disbursed', 'awaiting_opt_in'].includes(after.status),
      detail: `iou=${after.iou} status=${after.status} listed=${after.listed} payOk=${payRes.ok}`,
    });
  } catch (e) {
    record({ id: 'NP-15', wave: 'W4', name: 'Scenario D', finalStatus: null, pass: false, detail: String(e) });
  }

  // NP-7 kill switch
  try {
    const stamp = Date.now();
    await json('PUT', '/settlement/automation', { killSwitch: true }, admin.token);
    const inv = await json(
      'POST',
      '/invoices',
      {
        origin: 'buyer_posted',
        supplierOrgId: supplier.orgId,
        invoiceNumber: `NP-7-${stamp}`,
        faceValue: 250000,
        currency: 'KES',
        ...dates(),
        description: 'NP-7 kill switch',
        commitmentToPay: true,
      },
      buyer.token,
    );
    const opts = await json('GET', '/opt-ins', undefined, supplier.token);
    const pending = (opts.data as any[]).find((o) => o.invoiceId === inv.id && o.status === 'pending');
    const otp = await otpFor(`/opt-ins/${pending.id}/request-otp`, supplier.token);
    await json('POST', `/opt-ins/${pending.id}/respond`, { accept: true, otp }, supplier.token);
    const asgn = await assignmentFor(inv.id, spv.token);
    const escrow = await json('GET', '/escrow', undefined, spv.token);
    const leg = ((escrow.data || []) as any[]).find(
      (l) => l.assignmentId === asgn?.id && String(l.legType || '').includes('disbursement') && l.status !== 'released',
    );
    let blocked = false;
    let code = 0;
    if (leg) {
      const raw = await jsonRaw('POST', `/escrow/${leg.id}/release`, {}, { Authorization: `Bearer ${spv.token}` });
      code = raw.status;
      blocked = raw.status === 423;
    }
    await json('PUT', '/settlement/automation', { killSwitch: false }, admin.token);
    record({
      id: 'NP-7',
      wave: 'W4',
      name: 'Kill switch blocks escrow release',
      finalStatus: blocked ? 'settlement_paused' : `http_${code}`,
      pass: blocked,
      detail: `releaseStatus=${code}`,
    });
  } catch (e) {
    try {
      await json('PUT', '/settlement/automation', { killSwitch: false }, admin.token);
    } catch { /* ignore */ }
    record({ id: 'NP-7', wave: 'W4', name: 'Kill switch', finalStatus: null, pass: false, detail: String(e) });
  }

  // HP-K1 packaging (after a fresh assign to pending_settlement / disbursed)
  try {
    const stamp = Date.now();
    const inv = await json(
      'POST',
      '/invoices',
      {
        origin: 'buyer_posted',
        supplierOrgId: supplier.orgId,
        invoiceNumber: `HP-K1-${stamp}`,
        faceValue: 270000,
        currency: 'KES',
        ...dates(),
        description: 'HP-K1 package',
        commitmentToPay: true,
      },
      buyer.token,
    );
    const opts = await json('GET', '/opt-ins', undefined, supplier.token);
    const pending = (opts.data as any[]).find((o) => o.invoiceId === inv.id && o.status === 'pending');
    const otp = await otpFor(`/opt-ins/${pending.id}/request-otp`, supplier.token);
    await json('POST', `/opt-ins/${pending.id}/respond`, { accept: true, otp }, supplier.token);
    const asgn = await assignmentFor(inv.id, spv.token);
    const pkg = await json(
      'POST',
      '/packages',
      { packageRef: `PKG-E2E-${stamp}`, assignmentIds: [asgn.id] },
      spv.token,
    );
    const after = await invoiceStatus(inv.id, spv.token);
    record({
      id: 'HP-K1',
      wave: 'W4',
      name: 'Packaging after assignment',
      finalStatus: after.status,
      pass: after.status === 'packaged' && !!pkg.id,
      detail: `pkg=${pkg.packageRef} iou=${after.iou}`,
    });
  } catch (e) {
    record({ id: 'HP-K1', wave: 'W4', name: 'Packaging', finalStatus: null, pass: false, detail: String(e) });
  }

  // NP-13 matured → defaulted via ops lifecycle API
  try {
    const stamp = Date.now();
    const inv = await json(
      'POST',
      '/invoices',
      {
        origin: 'buyer_posted',
        supplierOrgId: supplier.orgId,
        invoiceNumber: `NP-13-${stamp}`,
        faceValue: 280000,
        currency: 'KES',
        ...dates(),
        description: 'NP-13 matured/defaulted',
        commitmentToPay: true,
      },
      buyer.token,
    );
    const opts = await json('GET', '/opt-ins', undefined, supplier.token);
    const pending = (opts.data as any[]).find((o) => o.invoiceId === inv.id && o.status === 'pending');
    const otp = await otpFor(`/opt-ins/${pending.id}/request-otp`, supplier.token);
    await json('POST', `/opt-ins/${pending.id}/respond`, { accept: true, otp }, supplier.token);
    const escrow = await releaseDisbursement(inv.id, spv.token);
    if (!escrow.released) throw new Error(JSON.stringify(escrow));
    const matured = await json(
      'POST',
      `/invoices/${inv.id}/lifecycle`,
      { toStatus: 'matured', reason: 'E2E past due' },
      admin.token,
    );
    const defaulted = await json(
      'POST',
      `/invoices/${inv.id}/lifecycle`,
      { toStatus: 'defaulted', reason: 'E2E default' },
      admin.token,
    );
    record({
      id: 'NP-13',
      wave: 'W4',
      name: 'Matured → defaulted via lifecycle API',
      finalStatus: defaulted.status,
      pass: matured.status === 'matured' && defaulted.status === 'defaulted',
      detail: `iou=${matured.iouRegistryId} matured=${matured.status} defaulted=${defaulted.status}`,
    });
  } catch (e) {
    record({ id: 'NP-13', wave: 'W4', name: 'Matured/defaulted', finalStatus: null, pass: false, detail: String(e) });
  }

  // NP-14 automatic maturity scan — disbursed past due → matured (same code path as the scheduler)
  try {
    const stamp = Date.now();
    const issue = new Date(Date.now() - 4 * 86400000).toISOString().slice(0, 10);
    const due = new Date(Date.now() - 1 * 86400000).toISOString().slice(0, 10);
    const inv = await json(
      'POST',
      '/invoices',
      {
        origin: 'buyer_posted',
        supplierOrgId: supplier.orgId,
        invoiceNumber: `NP-14-${stamp}`,
        faceValue: 150000,
        currency: 'KES',
        issueDate: issue,
        dueDate: due,
        description: 'NP-14 maturity scan',
        commitmentToPay: true,
      },
      buyer.token,
    );
    const opts = await json('GET', '/opt-ins', undefined, supplier.token);
    const pending = (opts.data as any[]).find((o) => o.invoiceId === inv.id && o.status === 'pending');
    const otp = await otpFor(`/opt-ins/${pending.id}/request-otp`, supplier.token);
    await json('POST', `/opt-ins/${pending.id}/respond`, { accept: true, otp }, supplier.token);
    const escrow = await releaseDisbursement(inv.id, spv.token);
    if (!escrow.released) throw new Error(JSON.stringify(escrow));
    const before = await invoiceStatus(inv.id, admin.token);
    const scan = await json('POST', '/admin/lifecycle/mark-matured', {}, admin.token);
    const after = await invoiceStatus(inv.id, admin.token);
    record({
      id: 'NP-14',
      wave: 'W4',
      name: 'Maturity scan: disbursed past due → matured',
      finalStatus: after.status,
      pass: before.status === 'disbursed' && after.status === 'matured' && Array.isArray(scan.failed),
      detail: `before=${before.status} after=${after.status} scanned=${scan.scanned} matured=${scan.matured} failed=${scan.failed?.length ?? 'n/a'}`,
    });
  } catch (e) {
    record({ id: 'NP-14', wave: 'W4', name: 'Maturity scan', finalStatus: null, pass: false, detail: String(e) });
  }

  // HP-M1 multi-SPV — second SPV offers, assignment + debit belong to that SPV
  try {
    const stamp = Date.now();
    const spv2Org = await json(
      'POST',
      '/organisations',
      {
        name: `Matrix SPV2 ${stamp}`,
        orgType: 'spv',
        registrationNo: `SPV2-${stamp}`,
        kraPin: `S2${stamp}`,
        address: 'Nairobi',
        contactEmail: `spv2.${stamp}@example.com`,
        kycStatus: 'verified',
      },
      admin.token,
    );
    const spv2Email = `spv2.${stamp}@example.com`;
    const spv2Pass = `SpvTwo!${stamp}Aa`;
    await json(
      'POST',
      '/admin/users/invite',
      {
        email: spv2Email,
        fullName: 'SPV Two',
        role: 'spv',
        orgId: spv2Org.id,
        temporaryPassword: spv2Pass,
      },
      admin.token,
    );
    const funded = await json(
      'POST',
      `/admin/wallets/${spv2Org.id}/credit`,
      { amount: 50_000_000, description: 'E2E fund SPV2' },
      admin.token,
    );
    const balBefore = Number(funded.wallet?.balance ?? 0);
    const spv2 = await login(spv2Email, spv2Pass);
    const inv = await json(
      'POST',
      '/invoices',
      {
        origin: 'buyer_posted',
        supplierOrgId: supplier.orgId,
        invoiceNumber: `HP-M1-${stamp}`,
        faceValue: 400000,
        currency: 'KES',
        ...dates(),
        description: 'HP-M1 multi-SPV',
        commitmentToPay: true,
      },
      buyer.token,
    );
    const offer = await json('POST', '/offers', { invoiceId: inv.id, discountRate: 4.5 }, spv2.token);
    if (offer.spvOrgId !== spv2Org.id) throw new Error(`offer.spvOrgId=${offer.spvOrgId} expected ${spv2Org.id}`);
    const otpOffer = await otpFor(`/offers/${offer.id}/request-otp`, supplier.token);
    await json('POST', `/offers/${offer.id}/respond`, { accept: true, otp: otpOffer }, supplier.token);
    const consents = await json('GET', '/consents', undefined, buyer.token);
    const consent = (consents.data as any[]).find((c) => c.invoiceId === inv.id && c.status === 'pending');
    const otpConsent = await otpFor(`/consents/${consent.id}/request-otp`, buyer.token);
    await json('POST', `/consents/${consent.id}/confirm-sign`, { otp: otpConsent }, buyer.token);
    const asgn = await assignmentFor(inv.id, admin.token);
    if (!asgn || asgn.spvOrgId !== spv2Org.id) {
      throw new Error(`assignment.spvOrgId=${asgn?.spvOrgId} expected ${spv2Org.id}`);
    }
    const escrow = await releaseDisbursement(inv.id, spv2.token);
    if (!escrow.released) throw new Error(JSON.stringify(escrow));
    const walletAfter = await json('GET', `/admin/wallets/${spv2Org.id}`, undefined, admin.token);
    const bal = Number(walletAfter.wallet?.balance ?? 0);
    const debits = ((walletAfter.transactions || []) as any[]).filter((t) => t.type === 'debit');
    // Funded 50M; purchase price ~ 400k * 0.955 → balance should drop on SPV2 (not primary SPV)
    const after = await invoiceStatus(inv.id, spv2.token);
    record({
      id: 'HP-M1',
      wave: 'W4',
      name: 'Multi-SPV offer + debit assignment SPV',
      finalStatus: after.status,
      pass: after.status === 'disbursed' && asgn.spvOrgId === spv2Org.id && bal < balBefore && debits.length > 0,
      detail: `iou=${after.iou} spvOrgId=${asgn.spvOrgId} balBefore=${balBefore} balAfter=${bal} debits=${debits.length}`,
    });
  } catch (e) {
    record({ id: 'HP-M1', wave: 'W4', name: 'Multi-SPV', finalStatus: null, pass: false, detail: String(e) });
  }
}

async function main() {
  console.log('=== Full-system E2E matrix (join → finish) ===');
  await json('GET', '/health');
  if (!WEBHOOK_SECRET) throw new Error('Set AFYAX_WEBHOOK_SECRET');

  const joinCtx = await wave1();
  await wave1PartnerAndAccess(joinCtx);
  const actors = await wave2();
  await wave3(actors);
  await wave4(actors);

  console.log('\n=== SUMMARY ===');
  const failed = results.filter((r) => !r.pass);
  const passed = results.filter((r) => r.pass);
  console.log(`Passed: ${passed.length} / ${results.length}`);
  for (const r of results) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'} ${r.id.padEnd(8)} ${r.name} → ${r.finalStatus}`);
  }
  if (failed.length) {
    console.error(`\n${failed.length} failed`);
    process.exit(1);
  }
  console.log('\nAll matrix cases passed');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
