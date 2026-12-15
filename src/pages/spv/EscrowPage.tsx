import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '@/hooks/usePlatformData';
import { useActor } from '@/hooks/useActor';
import PageHeader from '@/components/layout/PageHeader';
import StatusBadge from '@/components/shared/StatusBadge';
import DataTable from '@/components/shared/DataTable';
import { formatCurrency, formatDate } from '@/lib/utils';
import { exportToCsv } from '@/lib/exportUtils';
import { EscrowLeg } from '@/types';
import { toast } from 'sonner';
import EmptyState from '@/components/shared/EmptyState';
import { QuerySurface } from '@/components/shared/QueryState';

export default function EscrowPage() {
  const { escrowLegs, releaseEscrow, collectEscrow, loading, error, refetchAll } = useData();
  const actor = useActor();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const visible = useMemo(() => escrowLegs.filter((l) => {
    if (status && l.status !== status) return false;
    if (min && l.amount < Number(min)) return false;
    if (max && l.amount > Number(max)) return false;
    const blob = `${l.iouRegistryId} ${l.counterparty} ${l.type}`.toLowerCase();
    if (q && !blob.includes(q.toLowerCase())) return false;
    return true;
  }), [escrowLegs, status, q, min, max]);

  const disbursements = visible.filter(l => l.type === 'disbursement');
  const collections = visible.filter(l => l.type === 'collection');

  const columns = (kind: 'disbursement' | 'collection') => [
    {
      key: 'iou',
      header: 'IOU',
      primary: true,
      render: (l: EscrowLeg) => (
        l.invoiceId ? (
          <Link to={`/spv/registry/${l.invoiceId}`} className="font-mono text-xs font-semibold text-[#0E1F1A] hover:underline" onClick={(e) => e.stopPropagation()}>
            {l.iouRegistryId || l.invoiceId.slice(0, 8)}
          </Link>
        ) : (
          <span className="font-mono text-xs font-semibold">{l.iouRegistryId}</span>
        )
      ),
    },
    { key: 'party', header: kind === 'disbursement' ? 'Supplier' : 'Buyer', render: (l: EscrowLeg) => <span className="font-medium">{l.counterparty}</span> },
    { key: 'amount', header: 'Amount', render: (l: EscrowLeg) => <span className="font-mono font-semibold">{formatCurrency(l.amount)}</span> },
    {
      key: 'schedule',
      header: 'Instalments',
      hideOnMobile: true,
      render: (l: EscrowLeg) => (
        l.installmentCount ? (
          <span className="text-[11px] text-[#5A6B7D]">
            <span className="font-mono font-semibold text-[#0E1F1A]">{formatCurrency(l.installmentsPaid || 0)}</span>
            {' / '}
            <span className="font-mono">{formatCurrency(l.installmentsDue || 0)}</span>
            {l.nextInstallmentDue ? (
              <span className="block text-[10px]">Next {formatDate(l.nextInstallmentDue)}{l.nextInstallmentAmount != null ? ` · ${formatCurrency(l.nextInstallmentAmount)}` : ''}</span>
            ) : null}
          </span>
        ) : (
          <span className="text-[11px] text-[#5A6B7D]">—</span>
        )
      ),
    },
    { key: 'due', header: 'Due', hideOnMobile: true, render: (l: EscrowLeg) => formatDate(l.dueDate) },
    { key: 'status', header: 'Status', render: (l: EscrowLeg) => <StatusBadge status={l.status} /> },
    {
      key: 'action',
      header: '',
      render: (l: EscrowLeg) => {
        if (kind === 'disbursement' && l.status === 'pending') {
          return (
            <div className="flex items-center gap-1.5 justify-end">
              {l.invoiceId && (
                <Link
                  to={`/spv/registry/${l.invoiceId}`}
                  onClick={(e) => e.stopPropagation()}
                  className="min-h-[32px] px-2 py-1 text-[11px] font-bold rounded-md border border-[#0E1F1A]/15 text-[#0E1F1A] hover:bg-[#f7faf6]"
                >
                  Details
                </Link>
              )}
              <button
                type="button"
                className="min-h-[32px] px-2.5 py-1 text-[11px] font-bold rounded-md bg-[#0E1F1A] text-white hover:bg-[#1A3A2E]"
                onClick={async (e) => {
                  e.stopPropagation();
                  try {
                    await releaseEscrow(l.id, actor);
                    toast.success('Disbursement recorded — receipt filed under Payments / Documents');
                  } catch (err: any) {
                    toast.error(err.response?.data?.message || err.message || 'Disbursement failed');
                  }
                }}
              >
                Release disbursement
              </button>
            </div>
          );
        }
        if (kind === 'collection' && l.status === 'pending') {
          return (
            <div className="flex items-center gap-1.5 justify-end">
              {l.invoiceId && (
                <Link
                  to={`/spv/registry/${l.invoiceId}`}
                  onClick={(e) => e.stopPropagation()}
                  className="min-h-[32px] px-2 py-1 text-[11px] font-bold rounded-md border border-[#0E1F1A]/15 text-[#0E1F1A] hover:bg-[#f7faf6]"
                >
                  Details
                </Link>
              )}
              <button
                type="button"
                className="min-h-[32px] px-2.5 py-1 text-[11px] font-bold rounded-md bg-[#D3F36B] text-[#0E1F1A] hover:bg-[#C5E85A]"
                onClick={async (e) => {
                  e.stopPropagation();
                  try {
                    await collectEscrow(l.id, actor);
                    toast.success('Collection recorded');
                  } catch (err: any) {
                    toast.error(err.response?.data?.message || err.message || 'Collection failed');
                  }
                }}
              >
                Record collection
              </button>
            </div>
          );
        }
        return (
          <div className="flex items-center gap-2 justify-end">
            {l.invoiceId && (
              <Link
                to={`/spv/registry/${l.invoiceId}`}
                onClick={(e) => e.stopPropagation()}
                className="text-[11px] font-bold text-[#0E1F1A] hover:underline"
              >
                Details
              </Link>
            )}
            <span className="text-xs text-[#5A6B7D]">{l.paidAt ? formatDate(l.paidAt) : '—'}</span>
          </div>
        );
      },
    },
  ];

  return (
    <div className="portal-page animate-fade-in">
      <PageHeader
        title="PSP settlement ops"
        subtitle="External settlement record — not an IOUX bank account. Holds track what the PSP/bank must release. Posted cash lives under Payments."
      />

      <div className="grid gap-2 md:grid-cols-5 mb-3">
        <input className="field-input" placeholder="Status" value={status} onChange={(e) => setStatus(e.target.value)} />
        <input className="field-input" placeholder="Min amount" value={min} onChange={(e) => setMin(e.target.value)} />
        <input className="field-input" placeholder="Max amount" value={max} onChange={(e) => setMax(e.target.value)} />
        <input className="field-input" placeholder="IOU or party" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="btn-secondary" onClick={() => exportToCsv('ioux-escrow.csv', ['iou', 'type', 'party', 'amount', 'status'], visible.map((l) => [l.iouRegistryId, l.type, l.counterparty, l.amount, l.status]))}>Export CSV</button>
      </div>
      <div className="portal-callout">
        Escrow is an external process (platform ops, licensed PSP, or bank) — IOUX only records the legs for audit. Disbursement and collection are executed by the settlement partner (e.g. SMPLY Pay). Use <strong>Complete purchase payment</strong> on the IOU detail when releasing supplier funds.
      </div>

      <section className="portal-section">
        <header className="portal-section__head">
          <div>
            <h2 className="portal-section__title">Disbursements to suppliers</h2>
            <p className="portal-section__desc">{disbursements.length} leg{disbursements.length === 1 ? '' : 's'}</p>
          </div>
        </header>
        <div className="[&_.surface-card]:border-0 [&_.surface-card]:rounded-none">
          <QuerySurface
            loading={loading}
            error={error}
            onRetry={refetchAll}
            isEmpty={!loading && disbursements.length === 0}
            empty={<EmptyState compact title="No disbursement legs" description="Legs appear after sale when a disbursement is scheduled." />}
          >
            <DataTable columns={columns('disbursement')} data={disbursements} emptyMessage="No disbursement legs" />
          </QuerySurface>
        </div>
      </section>

      <section className="portal-section">
        <header className="portal-section__head">
          <div>
            <h2 className="portal-section__title">Collections from buyers</h2>
            <p className="portal-section__desc">{collections.length} leg{collections.length === 1 ? '' : 's'}</p>
          </div>
        </header>
        <div className="[&_.surface-card]:border-0 [&_.surface-card]:rounded-none">
          <QuerySurface
            loading={loading}
            error={error}
            onRetry={refetchAll}
            isEmpty={!loading && collections.length === 0}
            empty={<EmptyState compact title="No collection legs" description="Collection legs track buyer repayment at maturity." />}
          >
            <DataTable columns={columns('collection')} data={collections} emptyMessage="No collection legs" />
          </QuerySurface>
        </div>
      </section>
    </div>
  );
}
