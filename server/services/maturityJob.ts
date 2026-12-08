import { eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import * as s from '../db/schema.js';
import { writeAudit } from '../middleware/audit.js';
import { transitionInvoice } from './core.js';

const DEFAULT_INTERVAL_MS = 60 * 60 * 1000;
const STARTUP_DELAY_MS = 30 * 1000;

/**
 * Move disbursed receivables past their due date to `matured`.
 * `defaulted` is intentionally NOT automatic: the grace period and default decision are an ops call,
 * made via POST /invoices/:id/lifecycle with a reason.
 * Safe to call repeatedly: only `disbursed` rows are considered, and per-invoice failures are isolated.
 */
export async function runMaturityScan(opts: { actorId?: string | null } = {}) {
  const today = new Date().toISOString().slice(0, 10);
  const candidates = await db.select().from(s.invoices).where(eq(s.invoices.status, 'disbursed'));
  const due = candidates.filter((inv) => inv.dueDate && inv.dueDate <= today);
  const matured: string[] = [];
  const failed: Array<{ invoiceId: string; error: string }> = [];

  for (const inv of due) {
    try {
      await transitionInvoice(inv.id, 'matured', opts.actorId ?? null, 'Past due — maturity scan');
      await writeAudit({
        actorId: opts.actorId ?? null,
        action: 'invoice.matured_scan',
        resourceType: 'invoice',
        resourceId: inv.id,
        details: { from: 'disbursed', to: 'matured', dueDate: inv.dueDate },
      });
      matured.push(inv.iouRegistryId || inv.id);
    } catch (e) {
      failed.push({ invoiceId: inv.id, error: e instanceof Error ? e.message : String(e) });
    }
  }

  return { scanned: candidates.length, matured: matured.length, iouRegistryIds: matured, failed };
}

/**
 * In-process scheduler. Runs once shortly after boot, then every MATURITY_JOB_INTERVAL_MS (default hourly).
 * Disable with MATURITY_JOB_ENABLED=false. Run a single API instance, or the scan may run once per instance
 * (harmless, because the scan is idempotent, but noisier in logs).
 */
export function startMaturityScheduler(): NodeJS.Timeout | null {
  if (process.env.MATURITY_JOB_ENABLED === 'false') {
    console.info('[maturity] scheduler disabled (MATURITY_JOB_ENABLED=false)');
    return null;
  }
  const intervalMs = Number(process.env.MATURITY_JOB_INTERVAL_MS) || DEFAULT_INTERVAL_MS;
  let running = false;

  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const result = await runMaturityScan();
      if (result.matured || result.failed.length) {
        console.info('[maturity] scan', { scanned: result.scanned, matured: result.matured, failed: result.failed.length });
      }
    } catch (e) {
      console.error('[maturity] scan failed', e);
    } finally {
      running = false;
    }
  };

  setTimeout(() => void tick(), STARTUP_DELAY_MS).unref();
  const timer = setInterval(() => void tick(), intervalMs);
  timer.unref();
  console.info(`[maturity] scheduler started (every ${Math.round(intervalMs / 60000)} min)`);
  return timer;
}
