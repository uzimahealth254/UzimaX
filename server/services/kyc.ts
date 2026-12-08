import { inArray } from 'drizzle-orm';
import { db } from '../db/client.js';
import * as s from '../db/schema.js';
import { AppError } from '../lib/errors.js';

/**
 * KYC trade gate. Every organisation that takes part in a receivable (buyer, supplier, SPV)
 * must have metadata.kycStatus === 'verified' before the trade can start or progress.
 * Enforced by default. Set KYC_ENFORCE=false only for local demos that predate KYC data.
 */
export function kycEnforced(): boolean {
  return process.env.KYC_ENFORCE !== 'false';
}

export async function assertOrgsKycVerified(orgIds: Array<string | null | undefined>): Promise<void> {
  if (!kycEnforced()) return;
  const ids = [...new Set(orgIds.filter((id): id is string => Boolean(id)))];
  if (!ids.length) return;
  const rows = await db
    .select({ id: s.organisations.id, name: s.organisations.name, metadata: s.organisations.metadata })
    .from(s.organisations)
    .where(inArray(s.organisations.id, ids));
  for (const org of rows) {
    const kyc = (org.metadata as Record<string, unknown> | null)?.kycStatus;
    if (kyc !== 'verified') {
      throw new AppError(
        403,
        'kyc_not_verified',
        `${org.name} KYC is ${kyc ? String(kyc) : 'not recorded'}; an admin must verify KYC before this trade can proceed`,
      );
    }
  }
}
