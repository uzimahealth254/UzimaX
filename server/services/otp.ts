import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { eq, and, isNull, gt } from 'drizzle-orm';
import { db } from '../db/client.js';
import * as s from '../db/schema.js';
import { AppError } from '../lib/errors.js';
import { sendEmail, templates, emailSubjects } from './email.js';
import { demoOtpAllowed } from '../lib/security.js';

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const failCounts = new Map<string, { count: number; resetAt: number }>();

/** Fast HMAC for short-lived codes (bcrypt was adding ~200–400ms per issue/verify). */
const OTP_PEPPER =
  process.env.OTP_SECRET ||
  process.env.JWT_SECRET ||
  process.env.SESSION_SECRET ||
  'uzima-otp-dev-pepper';

function failKey(userId: string, purpose: string) {
  return `${userId}:${purpose}`;
}

function hashOtp(code: string): string {
  return crypto.createHmac('sha256', OTP_PEPPER).update(code).digest('hex');
}

async function codesMatch(code: string, storedHash: string): Promise<boolean> {
  // Legacy rows hashed with bcrypt ($2a/$2b)
  if (storedHash.startsWith('$2')) {
    return bcrypt.compare(code, storedHash);
  }
  const a = Buffer.from(hashOtp(code));
  const b = Buffer.from(storedHash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function issueOtp(opts: {
  userId: string;
  purpose: string;
  email?: string | null;
}): Promise<{ demoHint?: string }> {
  await db.update(s.otpCodes).set({ consumedAt: new Date() }).where(and(
    eq(s.otpCodes.userId, opts.userId),
    eq(s.otpCodes.purpose, opts.purpose),
    isNull(s.otpCodes.consumedAt),
  ));
  failCounts.delete(failKey(opts.userId, opts.purpose));

  const useDemo = demoOtpAllowed();
  const code = useDemo
    ? (process.env.DEMO_OTP || '123456')
    : String(crypto.randomInt(100000, 1000000));

  const codeHash = hashOtp(code);
  await db.insert(s.otpCodes).values({
    userId: opts.userId,
    purpose: opts.purpose,
    codeHash,
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  });

  // Respond immediately — do not block the HTTP request on the email provider.
  // In demo mode, skip the provider entirely so smoke / local accept flows do not burn Resend quota;
  // the code is returned as demoHint for the UI.
  if (opts.email && !(useDemo && process.env.NODE_ENV !== 'production')) {
    const isReset = opts.purpose === 'password_reset';
    const purposeLabel = opts.purpose.replace(/[:_]/g, ' ').trim();
    void sendEmail({
      to: opts.email,
      subject: isReset ? emailSubjects.passwordReset() : emailSubjects.otp(purposeLabel),
      html: isReset ? templates.passwordReset(code) : templates.otp(code, purposeLabel),
      text: `Your IOU Exchange code is ${code}. It expires in 10 minutes.`,
      template: isReset ? 'password_reset' : 'otp',
    }).catch((err) => {
      console.error('[otp] email send failed', err instanceof Error ? err.message : err);
    });
  } else if (opts.email && useDemo) {
    console.info('[otp] demo mode — provider send skipped', { to: opts.email, purpose: opts.purpose });
  }

  // Demo / local: surface the code so maker-checker flows complete without mailbox access.
  if (useDemo) {
    return { demoHint: code };
  }
  return {};
}

export async function verifyOtp(userId: string, purpose: string, code: string): Promise<void> {
  const fk = failKey(userId, purpose);
  const now = Date.now();
  const bucket = failCounts.get(fk);
  if (bucket && bucket.resetAt > now && bucket.count >= MAX_ATTEMPTS) {
    throw new AppError(429, 'otp_locked', 'Too many invalid OTP attempts — request a new code');
  }

  const rows = await db.select().from(s.otpCodes).where(and(
    eq(s.otpCodes.userId, userId),
    eq(s.otpCodes.purpose, purpose),
    isNull(s.otpCodes.consumedAt),
    gt(s.otpCodes.expiresAt, new Date()),
  ));

  if (rows.length === 0) {
    throw new AppError(400, 'invalid_otp', 'Invalid or expired OTP');
  }

  for (const row of rows.reverse()) {
    if (await codesMatch(code, row.codeHash)) {
      await db.update(s.otpCodes).set({ consumedAt: new Date() }).where(eq(s.otpCodes.id, row.id));
      failCounts.delete(fk);
      return;
    }
  }

  const next = (!bucket || bucket.resetAt <= now)
    ? { count: 1, resetAt: now + OTP_TTL_MS }
    : { count: bucket.count + 1, resetAt: bucket.resetAt };
  failCounts.set(fk, next);
  if (next.count >= MAX_ATTEMPTS) {
    await db.update(s.otpCodes).set({ consumedAt: new Date() }).where(and(
      eq(s.otpCodes.userId, userId),
      eq(s.otpCodes.purpose, purpose),
      isNull(s.otpCodes.consumedAt),
    ));
    throw new AppError(429, 'otp_locked', 'Too many invalid OTP attempts — request a new code');
  }
  throw new AppError(400, 'invalid_otp', 'Invalid or expired OTP');
}
