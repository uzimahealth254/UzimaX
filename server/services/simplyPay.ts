/**
 * SMPLY Pay adapter (https://api.smplypay.com).
 *
 * Auth: HMAC-SHA256 per https://smplypay.com/docs/api-reference
 *   Headers: X-Api-Key-Id, X-Timestamp, X-Nonce, X-Signature
 *   Canonical: `{timestamp}\n{METHOD}\n{path_and_query}\n{nonce}\n{body}`
 *
 * Credential tiers:
 * - Partner key (env SIMPLYPAY_API_KEY_ID / SIMPLYPAY_API_SECRET) → create accounts/wallets only
 * - Per-org account keys (stored on wallets) → balance, transfers, escrow, webhooks
 *
 * Mode off / missing partner key → local simulated ledger.
 */
import crypto from 'crypto';
import dns from 'dns';
import { eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import * as s from '../db/schema.js';
import { AppError } from '../lib/errors.js';

// Prefer IPv4 — some Windows/Node environments time out on IPv6 to api.smplypay.com
try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  /* older Node */
}

export type SimplyPayMode = 'off' | 'sandbox' | 'live';

const DEFAULT_BASE = 'https://api.smplypay.com';

export function simplyPayMode(): SimplyPayMode {
  const raw = (process.env.SIMPLYPAY_MODE || 'off').toLowerCase();
  if (raw === 'sandbox' || raw === 'live') return raw;
  return 'off';
}

export function simplyPayConfigured(): boolean {
  if (simplyPayMode() === 'off') return false;
  return Boolean(partnerKeyId() && partnerSecret());
}

function partnerKeyId(): string {
  return process.env.SIMPLYPAY_API_KEY_ID || process.env.SIMPLYPAY_API_KEY || '';
}

function partnerSecret(): string {
  return process.env.SIMPLYPAY_API_SECRET || process.env.SIMPLYPAY_API_KEY_SECRET || '';
}

function baseUrl(): string {
  return (process.env.SIMPLYPAY_BASE_URL || DEFAULT_BASE).replace(/\/$/, '');
}

function webhookFallbackSecret(): string {
  return process.env.SIMPLYPAY_WEBHOOK_SECRET || '';
}

function publicWebhookUrl(): string | undefined {
  const explicit = process.env.SIMPLYPAY_WEBHOOK_URL?.trim();
  if (explicit) return explicit;
  const apiBase = (process.env.IOUX_API_BASE_URL || '').replace(/\/$/, '');
  if (apiBase.startsWith('https://')) return `${apiBase}/webhooks/simplypay`;
  return undefined;
}

/** AES-256-GCM seal for per-org API secrets at rest. */
function credentialsKey(): Buffer {
  const raw = process.env.SIMPLYPAY_CREDENTIALS_KEY || process.env.JWT_SECRET || 'ioux-dev-simplypay';
  return crypto.createHash('sha256').update(raw).digest();
}

export function sealSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', credentialsKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${enc.toString('base64url')}`;
}

export function openSecret(sealed: string | null | undefined): string | null {
  if (!sealed) return null;
  if (!sealed.startsWith('v1:')) return sealed; // legacy / plaintext fallback
  const [, ivB64, tagB64, dataB64] = sealed.split(':');
  if (!ivB64 || !tagB64 || !dataB64) return null;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', credentialsKey(), Buffer.from(ivB64, 'base64url'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(dataB64, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    // Wrong SIMPLYPAY_CREDENTIALS_KEY / JWT_SECRET vs seal key — treat as missing creds.
    return null;
  }
}

export function buildCanonicalString(
  timestamp: string,
  method: string,
  pathAndQuery: string,
  nonce: string,
  body: string,
): string {
  return [timestamp, method.toUpperCase(), pathAndQuery, nonce, body].join('\n');
}

export function signRequest(secret: string, canonical: string): string {
  return crypto.createHmac('sha256', secret).update(canonical, 'utf8').digest('hex');
}

type Creds = { keyId: string; secret: string };

async function simplyFetch<T = unknown>(
  method: string,
  pathAndQuery: string,
  creds: Creds,
  bodyObj?: Record<string, unknown> | null,
): Promise<{ ok: boolean; status: number; data: T; raw: string }> {
  const body = bodyObj == null ? '' : JSON.stringify(bodyObj);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = crypto.randomBytes(16).toString('hex');
  const canonical = buildCanonicalString(timestamp, method, pathAndQuery, nonce, body);
  const signature = signRequest(creds.secret, canonical);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Api-Key-Id': creds.keyId,
    'X-Timestamp': timestamp,
    'X-Nonce': nonce,
    'X-Signature': signature,
  };
  if (body) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl()}${pathAndQuery}`, {
    method: method.toUpperCase(),
    headers,
    body: body || undefined,
    signal: AbortSignal.timeout(25000),
  });
  const raw = await res.text();
  let data: T;
  try {
    data = raw ? JSON.parse(raw) as T : ({} as T);
  } catch {
    data = { raw } as T;
  }
  return { ok: res.ok, status: res.status, data, raw };
}

function partnerCreds(): Creds {
  const keyId = partnerKeyId();
  const secret = partnerSecret();
  if (!keyId || !secret) {
    throw new AppError(503, 'simplypay_not_configured', 'SMPLY Pay partner key id/secret missing');
  }
  return { keyId, secret };
}

type WalletRow = typeof s.wallets.$inferSelect;

function accountCredsFromWallet(wallet: WalletRow): Creds | null {
  const keyId = wallet.pspApiKeyId;
  const secret = openSecret(wallet.pspApiKeySecretEnc);
  if (!keyId || !secret) return null;
  return { keyId, secret };
}

export type EnsureWalletResult = {
  provider: 'simplypay' | 'simulated';
  walletId: string;
  pspWalletId: string | null;
  pspUserId: string | null;
  status: string;
  simulated: boolean;
};

async function resolveOrgContact(orgId: string, orgName?: string): Promise<{
  email: string;
  businessName: string;
  phone?: string;
}> {
  const [org] = await db.select().from(s.organisations).where(eq(s.organisations.id, orgId)).limit(1);
  const [user] = await db.select().from(s.users).where(eq(s.users.orgId, orgId)).limit(1);
  const party = org?.uzimaPartyId || orgId.slice(0, 8);
  const meta = (typeof org?.metadata === 'object' && org?.metadata) ? org.metadata as {
    email?: string;
    smplyEmail?: string;
  } : {};
  // Prefer explicit SMPLY/ops contact on the org — OTP emails go to the SMPLY account owner email.
  const email = (typeof meta.smplyEmail === 'string' && meta.smplyEmail.includes('@') && meta.smplyEmail)
    || (typeof meta.email === 'string' && meta.email.includes('@') && meta.email)
    || user?.email
    || `smply+${party.toLowerCase()}@partners.ioux.africa`;
  return {
    email,
    businessName: orgName || org?.name || `IOUX ${party}`,
    phone: user?.phone || undefined,
  };
}

/** Ensure IOUX wallet row exists; create SMPLY partner account + wallet when configured. */
export async function ensurePspWallet(orgId: string, opts?: {
  orgName?: string;
  externalRef?: string;
  email?: string;
  /** Create a new SMPLY account even if already linked (e.g. dead inbox → real email). */
  forceRelink?: boolean;
}): Promise<EnsureWalletResult> {
  let [wallet] = await db.select().from(s.wallets).where(eq(s.wallets.orgId, orgId)).limit(1);
  if (!wallet) {
    [wallet] = await db.insert(s.wallets).values({ orgId, balance: '0' }).returning();
  }

  if (!simplyPayConfigured()) {
    return {
      provider: 'simulated',
      walletId: wallet.id,
      pspWalletId: wallet.pspWalletId,
      pspUserId: wallet.pspAccountKey,
      status: wallet.pspStatus || 'unlinked',
      simulated: true,
    };
  }

  if (
    !opts?.forceRelink
    && wallet.pspWalletId
    && wallet.pspStatus === 'linked'
    && accountCredsFromWallet(wallet)
  ) {
    return {
      provider: 'simplypay',
      walletId: wallet.id,
      pspWalletId: wallet.pspWalletId,
      pspUserId: wallet.pspAccountKey,
      status: 'linked',
      simulated: false,
    };
  }

  const contact = await resolveOrgContact(orgId, opts?.orgName);
  if (opts?.email) contact.email = opts.email;

  const webhookUrl = publicWebhookUrl();
  const body: Record<string, unknown> = {
    email: contact.email,
    business_name: contact.businessName,
  };
  if (contact.phone) body.phone_number = contact.phone;
  if (webhookUrl) body.webhook_url = webhookUrl;

  const { ok, status, data, raw } = await simplyFetch<{
    user_id?: string;
    wallet_id?: string;
    api_key_id?: string;
    api_key_secret?: string;
    webhook_id?: string;
    webhook_secret?: string;
    message?: string;
  }>('POST', '/api/v1/partner/accounts', partnerCreds(), body);

  if (!ok) {
    await db.update(s.wallets).set({
      pspProvider: 'simplypay',
      pspStatus: 'error',
      updatedAt: new Date(),
    }).where(eq(s.wallets.id, wallet.id));
    throw new AppError(
      502,
      'simplypay_wallet_failed',
      `SMPLY partner account create failed (${status}): ${data.message || raw.slice(0, 240)}`,
    );
  }

  const pspWalletId = data.wallet_id || null;
  const pspUserId = data.user_id || null;
  await db.update(s.wallets).set({
    pspProvider: 'simplypay',
    pspWalletId,
    pspAccountKey: pspUserId,
    pspApiKeyId: data.api_key_id || null,
    pspApiKeySecretEnc: data.api_key_secret ? sealSecret(data.api_key_secret) : null,
    pspWebhookSecretEnc: data.webhook_secret ? sealSecret(data.webhook_secret) : null,
    pspStatus: pspWalletId && data.api_key_id && data.api_key_secret ? 'linked' : 'error',
    pspLinkedAt: pspWalletId ? new Date() : null,
    updatedAt: new Date(),
  }).where(eq(s.wallets.id, wallet.id));

  return {
    provider: 'simplypay',
    walletId: wallet.id,
    pspWalletId,
    pspUserId,
    status: pspWalletId ? 'linked' : 'error',
    simulated: false,
  };
}

/**
 * Replace a linked SMPLY account whose OTP email is dead/wrong.
 * Creates a new partner account with `email`, migrates KES balance, then updates IOUX wallet row.
 */
export async function relinkPspWalletWithEmail(opts: {
  orgId: string;
  email: string;
  orgName?: string;
}): Promise<{
  linked: EnsureWalletResult;
  emailUsed: string;
  migrated: { amount: number; from: string; to: string; ok: boolean; error?: string } | null;
}> {
  const email = opts.email.trim().toLowerCase();
  if (!email.includes('@')) {
    throw new AppError(400, 'invalid_email', 'A real inbox email is required for SMPLY OTP delivery');
  }

  let [wallet] = await db.select().from(s.wallets).where(eq(s.wallets.orgId, opts.orgId)).limit(1);
  if (!wallet) {
    [wallet] = await db.insert(s.wallets).values({ orgId: opts.orgId, balance: '0' }).returning();
  }

  const oldCreds = accountCredsFromWallet(wallet);
  const oldPspWalletId = wallet.pspWalletId;
  let oldBalance = 0;
  if (oldCreds && oldPspWalletId && wallet.pspStatus === 'linked') {
    try {
      const bal = await getWalletBalance(opts.orgId);
      oldBalance = bal.simulated ? 0 : bal.balance;
    } catch {
      oldBalance = 0;
    }
  }

  // Persist preferred OTP inbox on the organisation.
  const [org] = await db.select().from(s.organisations).where(eq(s.organisations.id, opts.orgId)).limit(1);
  if (org) {
    const meta = (typeof org.metadata === 'object' && org.metadata) ? { ...org.metadata } : {};
    meta.email = email;
    meta.smplyEmail = email;
    await db.update(s.organisations).set({ metadata: meta, updatedAt: new Date() }).where(eq(s.organisations.id, org.id));
  }

  const linked = await ensurePspWallet(opts.orgId, {
    orgName: opts.orgName || org?.name,
    email,
    forceRelink: true,
  });

  let migrated: { amount: number; from: string; to: string; ok: boolean; error?: string } | null = null;
  if (
    oldCreds
    && oldPspWalletId
    && linked.pspWalletId
    && oldPspWalletId !== linked.pspWalletId
    && oldBalance > 0
  ) {
    const amountStr = String(Math.round(oldBalance * 100) / 100);
    const pathAndQuery = `/api/v1/wallets/${encodeURIComponent(oldPspWalletId)}/transfers`;
    const { ok, status, data, raw } = await simplyFetch<{ message?: string }>(
      'POST',
      pathAndQuery,
      oldCreds,
      {
        destination_wallet_id: linked.pspWalletId,
        currency: 'KES',
        amount: amountStr,
        reference: `relink-${Date.now()}`.slice(0, 255),
        description: 'Migrate balance after SMPLY account email relink',
      },
    );
    migrated = {
      amount: oldBalance,
      from: oldPspWalletId,
      to: linked.pspWalletId,
      ok,
      error: ok ? undefined : `transfer ${status}: ${data.message || raw.slice(0, 200)}`,
    };
  }

  return { linked, emailUsed: email, migrated };
}

export type TransferResult = {
  simulated: boolean;
  reference: string;
  provider: 'simplypay' | 'simulated';
  status: 'completed' | 'pending' | 'failed';
  transferId?: string;
  raw?: unknown;
};

/** Wallet-to-wallet transfer via account API key on the source wallet. */
export async function transferWallet(opts: {
  fromOrgId: string;
  toOrgId: string;
  amount: number;
  currency?: string;
  reference: string;
  description?: string;
  metadata?: Record<string, unknown>;
}): Promise<TransferResult> {
  let from: Awaited<ReturnType<typeof ensurePspWallet>>;
  let to: Awaited<ReturnType<typeof ensurePspWallet>>;
  try {
    from = await ensurePspWallet(opts.fromOrgId);
    to = await ensurePspWallet(opts.toOrgId);
  } catch (e) {
    if (simplyPayMode() === 'live') {
      // Live mode never reports a simulated transfer as money moved (fail closed).
      throw new AppError(502, 'psp_unavailable', 'SMPLY wallet unavailable; transfer not executed');
    }
    // Keep purchase/disbursement moving on ledger when partner account link fails (common in UAT).
    console.warn('[simplypay] wallet ensure failed — using simulated transfer', e);
    return {
      simulated: true,
      reference: opts.reference,
      provider: 'simulated',
      status: 'completed',
    };
  }

  if (!simplyPayConfigured() || from.simulated || to.simulated) {
    if (simplyPayMode() === 'live') {
      throw new AppError(502, 'psp_wallet_not_linked', 'Both organisations must have a linked SMPLY wallet before live settlement');
    }
    return {
      simulated: true,
      reference: opts.reference,
      provider: 'simulated',
      status: 'completed',
    };
  }

  if (!from.pspWalletId || !to.pspWalletId) {
    if (simplyPayMode() === 'live') {
      throw new AppError(502, 'psp_wallet_not_linked', 'SMPLY wallet id missing for a party; transfer not executed');
    }
    console.warn('[simplypay] missing psp wallet id — using simulated transfer', {
      fromOrgId: opts.fromOrgId,
      toOrgId: opts.toOrgId,
      fromWallet: from.pspWalletId,
      toWallet: to.pspWalletId,
      toStatus: to.status,
    });
    return {
      simulated: true,
      reference: opts.reference,
      provider: 'simulated',
      status: 'completed',
    };
  }

  const [fromWallet] = await db.select().from(s.wallets).where(eq(s.wallets.orgId, opts.fromOrgId)).limit(1);
  const creds = fromWallet ? accountCredsFromWallet(fromWallet) : null;
  if (!creds) {
    throw new AppError(400, 'psp_creds_missing', 'Source org is missing SMPLY account API credentials — re-link wallet');
  }

  const amountStr = String(opts.amount);
  const pathAndQuery = `/api/v1/wallets/${encodeURIComponent(from.pspWalletId)}/transfers`;
  const { ok, status, data, raw } = await simplyFetch<{
    id?: string;
    reference?: string;
    message?: string;
  }>('POST', pathAndQuery, creds, {
    destination_wallet_id: to.pspWalletId,
    currency: opts.currency || 'KES',
    amount: amountStr,
    reference: opts.reference.slice(0, 255),
    description: (opts.description || '').slice(0, 500) || undefined,
  });

  if (!ok) {
    throw new AppError(
      502,
      'simplypay_transfer_failed',
      `SMPLY transfer failed (${status}): ${data.message || raw.slice(0, 240)}`,
    );
  }

  return {
    simulated: false,
    reference: String(data.reference || opts.reference),
    transferId: data.id,
    provider: 'simplypay',
    status: 'completed',
    raw: data,
  };
}

export async function getWalletBalance(orgId: string): Promise<{
  simulated: boolean;
  balance: number;
  currency: string;
  pspWalletId: string | null;
}> {
  const ensured = await ensurePspWallet(orgId);
  const [wallet] = await db.select().from(s.wallets).where(eq(s.wallets.orgId, orgId)).limit(1);
  if (!simplyPayConfigured() || ensured.simulated || !ensured.pspWalletId || !wallet) {
    return {
      simulated: true,
      balance: Number(wallet?.balance || 0),
      currency: wallet?.currency || 'KES',
      pspWalletId: ensured.pspWalletId,
    };
  }

  const creds = accountCredsFromWallet(wallet);
  if (!creds) {
    return {
      simulated: false,
      balance: Number(wallet.balance || 0),
      currency: wallet.currency || 'KES',
      pspWalletId: ensured.pspWalletId,
    };
  }

  const pathAndQuery = `/api/v1/wallets/${encodeURIComponent(ensured.pspWalletId)}/balance`;
  const { ok, data } = await simplyFetch<Array<{ currency: string; amount: string }>>('GET', pathAndQuery, creds);
  if (!ok || !Array.isArray(data)) {
    return {
      simulated: false,
      balance: Number(wallet.balance || 0),
      currency: wallet.currency || 'KES',
      pspWalletId: ensured.pspWalletId,
    };
  }
  const kes = data.find((r) => r.currency === 'KES');
  return {
    simulated: false,
    balance: Number(kes?.amount || 0),
    currency: 'KES',
    pspWalletId: ensured.pspWalletId,
  };
}

/**
 * Verify SMPLY webhook delivery.
 * Canonical: `{timestamp}\nPOST\n{path}\n{nonce}\n{body}` signed with the webhook registration secret.
 */
export function verifySimplyPayWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  timestamp?: string,
  nonce?: string,
  requestPath = '/api/v1/webhooks/simplypay',
  webhookSecret?: string | null,
): boolean {
  const secret = webhookSecret || webhookFallbackSecret();
  if (!secret) return simplyPayMode() === 'off';
  if (!signatureHeader || !timestamp || !nonce) return false;
  const canonical = buildCanonicalString(timestamp, 'POST', requestPath, nonce, rawBody);
  const expected = signRequest(secret, canonical);
  const a = Buffer.from(expected);
  const b = Buffer.from(signatureHeader.replace(/^sha256=/i, ''));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function getSettlementAutomation(): Promise<{
  autoDisburse: boolean;
  autoCollect: boolean;
  killSwitch: boolean;
  simplyPayMode: SimplyPayMode;
  simplyPayConfigured: boolean;
}> {
  const [row] = await db.select().from(s.platformSettings).where(eq(s.platformSettings.key, 'settlement_automation')).limit(1);
  const v = (row?.value || {}) as {
    autoDisburse?: boolean;
    autoCollect?: boolean;
    killSwitch?: boolean;
  };
  return {
    autoDisburse: v.autoDisburse !== false,
    autoCollect: Boolean(v.autoCollect),
    killSwitch: Boolean(v.killSwitch),
    simplyPayMode: simplyPayMode(),
    simplyPayConfigured: simplyPayConfigured(),
  };
}

export async function setSettlementAutomation(opts: {
  autoDisburse?: boolean;
  autoCollect?: boolean;
  killSwitch?: boolean;
}, actorId?: string) {
  const current = await getSettlementAutomation();
  const next = {
    autoDisburse: opts.autoDisburse ?? current.autoDisburse,
    autoCollect: opts.autoCollect ?? current.autoCollect,
    killSwitch: opts.killSwitch ?? current.killSwitch,
  };
  await db.insert(s.platformSettings).values({
    key: 'settlement_automation',
    value: next,
    updatedBy: actorId || null,
    updatedAt: new Date(),
  }).onConflictDoUpdate({
    target: s.platformSettings.key,
    set: { value: next, updatedBy: actorId || null, updatedAt: new Date() },
  });
  return { ...next, simplyPayMode: simplyPayMode(), simplyPayConfigured: simplyPayConfigured() };
}

export function simplyPayStatusCard() {
  return {
    mode: simplyPayMode(),
    configured: simplyPayConfigured(),
    baseUrl: process.env.SIMPLYPAY_BASE_URL || DEFAULT_BASE,
    hasPartnerKey: Boolean(partnerKeyId() && partnerSecret()),
    hasApiKey: Boolean(partnerKeyId() && partnerSecret()),
    hasWebhookSecret: Boolean(process.env.SIMPLYPAY_WEBHOOK_SECRET),
    webhookUrl: publicWebhookUrl() || null,
    docs: 'https://smplypay.com/docs/api-reference',
  };
}

/**
 * Smoke: partner-signed call with an intentionally invalid body.
 * Expect 422 (HMAC accepted, validation failed) — not 401 (bad signature).
 */
/** M-Pesa STK push into a wallet (account API key). */
export async function initiateStkDeposit(opts: {
  orgId: string;
  phoneNumber: string;
  amount: number;
}): Promise<{
  simulated: boolean;
  id: string;
  status: string;
  checkoutRequestId?: string;
  phoneNumber: string;
  amount: string;
  pspWalletId: string | null;
  raw?: unknown;
}> {
  const ensured = await ensurePspWallet(opts.orgId);
  const phone = opts.phoneNumber.replace(/\s+/g, '');
  const amountStr = String(Math.round(opts.amount * 100) / 100);

  if (!simplyPayConfigured() || ensured.simulated || !ensured.pspWalletId) {
    return {
      simulated: true,
      id: `sim-stk-${Date.now()}`,
      status: 'pending',
      phoneNumber: phone,
      amount: amountStr,
      pspWalletId: ensured.pspWalletId,
    };
  }

  const [wallet] = await db.select().from(s.wallets).where(eq(s.wallets.orgId, opts.orgId)).limit(1);
  const creds = wallet ? accountCredsFromWallet(wallet) : null;
  if (!creds) {
    throw new AppError(400, 'psp_creds_missing', 'Org is missing SMPLY account API credentials — re-link wallet');
  }

  const pathAndQuery = `/api/v1/wallets/${encodeURIComponent(ensured.pspWalletId)}/deposits/stk`;
  const { ok, status, data, raw } = await simplyFetch<{
    id?: string;
    status?: string;
    checkout_request_id?: string;
    amount?: string;
    phone_number?: string;
    message?: string;
  }>('POST', pathAndQuery, creds, {
    phone_number: phone,
    amount: amountStr,
  });

  if (!ok) {
    throw new AppError(
      502,
      'simplypay_stk_failed',
      `SMPLY STK deposit failed (${status}): ${data.message || raw.slice(0, 240)}`,
    );
  }

  return {
    simulated: false,
    id: String(data.id || ''),
    status: String(data.status || 'pending'),
    checkoutRequestId: data.checkout_request_id,
    phoneNumber: data.phone_number || phone,
    amount: data.amount || amountStr,
    pspWalletId: ensured.pspWalletId,
    raw: data,
  };
}

export async function getStkDepositStatus(opts: {
  orgId: string;
  depositId: string;
}): Promise<{ simulated: boolean; id: string; status: string; raw?: unknown }> {
  const ensured = await ensurePspWallet(opts.orgId);
  if (!simplyPayConfigured() || ensured.simulated || !ensured.pspWalletId) {
    return { simulated: true, id: opts.depositId, status: 'pending' };
  }
  const [wallet] = await db.select().from(s.wallets).where(eq(s.wallets.orgId, opts.orgId)).limit(1);
  const creds = wallet ? accountCredsFromWallet(wallet) : null;
  if (!creds) throw new AppError(400, 'psp_creds_missing', 'Missing SMPLY account credentials');

  const pathAndQuery = `/api/v1/wallets/${encodeURIComponent(ensured.pspWalletId)}/deposits/stk/${encodeURIComponent(opts.depositId)}`;
  const { ok, status, data, raw } = await simplyFetch<{ id?: string; status?: string; message?: string }>(
    'GET',
    pathAndQuery,
    creds,
  );
  if (!ok) {
    throw new AppError(502, 'simplypay_stk_status_failed', `STK status failed (${status}): ${data.message || raw.slice(0, 200)}`);
  }
  return { simulated: false, id: String(data.id || opts.depositId), status: String(data.status || 'pending'), raw: data };
}

export type MpesaWithdrawalView = {
  simulated: boolean;
  id: string;
  status: string;
  amount: string;
  feeAmount: string;
  netAmount: string;
  destinationDescription: string;
  phoneNumber: string;
  pspWalletId: string | null;
  /** OTP is emailed to the SMPLY account owner — not returned by the API. */
  otpHint: string;
  raw?: unknown;
};

async function requireLiveWalletCreds(orgId: string): Promise<{
  pspWalletId: string;
  creds: Creds;
}> {
  const ensured = await ensurePspWallet(orgId);
  if (!simplyPayConfigured() || ensured.simulated || !ensured.pspWalletId) {
    throw new AppError(400, 'psp_wallet_not_linked', 'Link this organisation to SMPLY Pay before live withdrawals');
  }
  const [wallet] = await db.select().from(s.wallets).where(eq(s.wallets.orgId, orgId)).limit(1);
  const creds = wallet ? accountCredsFromWallet(wallet) : null;
  if (!creds) {
    throw new AppError(400, 'psp_creds_missing', 'Org is missing SMPLY account API credentials — re-link wallet');
  }
  return { pspWalletId: ensured.pspWalletId, creds };
}

/** Initiate KES → M-Pesa phone withdrawal (pending until OTP confirm). */
export async function initiateMpesaWithdrawal(opts: {
  orgId: string;
  phoneNumber: string;
  amount: number;
  feePaidBy?: 'recipient' | 'sender';
}): Promise<MpesaWithdrawalView> {
  const { pspWalletId, creds } = await requireLiveWalletCreds(opts.orgId);
  const phone = opts.phoneNumber.replace(/\s+/g, '');
  const amountStr = String(Math.round(opts.amount * 100) / 100);
  const pathAndQuery = `/api/v1/wallets/${encodeURIComponent(pspWalletId)}/withdrawals`;
  const body: Record<string, unknown> = {
    amount: amountStr,
    destination_type: 'phone',
    phone_number: phone,
  };
  if (opts.feePaidBy) body.fee_paid_by = opts.feePaidBy;

  const { ok, status, data, raw } = await simplyFetch<{
    id?: string;
    status?: string;
    amount?: string;
    fee_amount?: string;
    net_amount?: string;
    destination_description?: string;
    message?: string;
  }>('POST', pathAndQuery, creds, body);

  if (!ok) {
    throw new AppError(
      502,
      'simplypay_withdraw_failed',
      `SMPLY withdrawal failed (${status}): ${data.message || raw.slice(0, 240)}`,
    );
  }

  return {
    simulated: false,
    id: String(data.id || ''),
    status: String(data.status || 'pending'),
    amount: String(data.amount || amountStr),
    feeAmount: String(data.fee_amount || '0'),
    netAmount: String(data.net_amount || '0'),
    destinationDescription: String(data.destination_description || `phone ${phone}`),
    phoneNumber: phone,
    pspWalletId,
    otpHint: 'Check the email on the SMPLY wallet account for the one-time code, then confirm in IOUX.',
    raw: data,
  };
}

/** Confirm pending withdrawal with emailed OTP — settles or fails in one call. */
export async function confirmMpesaWithdrawal(opts: {
  orgId: string;
  withdrawalId: string;
  code: string;
}): Promise<MpesaWithdrawalView> {
  const { pspWalletId, creds } = await requireLiveWalletCreds(opts.orgId);
  const pathAndQuery = `/api/v1/withdrawals/${encodeURIComponent(opts.withdrawalId)}/confirm-otp`;
  const { ok, status, data, raw } = await simplyFetch<{
    id?: string;
    status?: string;
    amount?: string;
    fee_amount?: string;
    net_amount?: string;
    destination_description?: string;
    message?: string;
  }>('POST', pathAndQuery, creds, { code: opts.code.trim() });

  if (!ok) {
    throw new AppError(
      502,
      'simplypay_withdraw_confirm_failed',
      `SMPLY withdrawal confirm failed (${status}): ${data.message || raw.slice(0, 240)}`,
    );
  }

  return {
    simulated: false,
    id: String(data.id || opts.withdrawalId),
    status: String(data.status || 'unknown'),
    amount: String(data.amount || '0'),
    feeAmount: String(data.fee_amount || '0'),
    netAmount: String(data.net_amount || '0'),
    destinationDescription: String(data.destination_description || ''),
    phoneNumber: '',
    pspWalletId,
    otpHint: '',
    raw: data,
  };
}

/** Paybill instructions for a wallet (unique account number per wallet). */
export async function getPaybillDepositInstructions(orgId: string): Promise<{
  simulated: boolean;
  businessShortCode: string;
  accountNumber: string;
  pspWalletId: string | null;
  raw?: unknown;
}> {
  const ensured = await ensurePspWallet(orgId);
  if (!simplyPayConfigured() || ensured.simulated || !ensured.pspWalletId) {
    return {
      simulated: true,
      businessShortCode: process.env.SIMPLYPAY_PAYBILL_SHORTCODE || '174379',
      accountNumber: `SIM-${orgId.slice(0, 8).toUpperCase()}`,
      pspWalletId: ensured.pspWalletId,
    };
  }

  const [wallet] = await db.select().from(s.wallets).where(eq(s.wallets.orgId, orgId)).limit(1);
  const creds = wallet ? accountCredsFromWallet(wallet) : null;
  if (!creds) throw new AppError(400, 'psp_creds_missing', 'Missing SMPLY account credentials');

  const pathAndQuery = `/api/v1/wallets/${encodeURIComponent(ensured.pspWalletId)}/deposits/paybill`;
  const { ok, status, data, raw } = await simplyFetch<{
    business_short_code?: string;
    account_number?: string;
    message?: string;
  }>('GET', pathAndQuery, creds);

  if (!ok) {
    throw new AppError(
      502,
      'simplypay_paybill_failed',
      `SMPLY paybill lookup failed (${status}): ${data.message || raw.slice(0, 240)}`,
    );
  }

  return {
    simulated: false,
    businessShortCode: String(data.business_short_code || ''),
    accountNumber: String(data.account_number || ''),
    pspWalletId: ensured.pspWalletId,
    raw: data,
  };
}

export async function smokeTestPartnerAuth(): Promise<{
  ok: boolean;
  status: number;
  message: string;
  raw: string;
}> {
  if (!simplyPayConfigured()) {
    return { ok: false, status: 0, message: 'not configured', raw: '' };
  }
  const { status, data, raw } = await simplyFetch<{ message?: string }>(
    'POST',
    '/api/v1/partner/accounts',
    partnerCreds(),
    { email: 'not-an-email' },
  );
  const message = data.message || raw.slice(0, 200);
  return {
    ok: status === 422,
    status,
    message: status === 422
      ? `Partner HMAC OK (422 validation as expected): ${message}`
      : status === 401
        ? `Auth failed (check key id/secret): ${message}`
        : `Unexpected ${status}: ${message}`,
    raw,
  };
}
