import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import PageHeader from '@/components/layout/PageHeader';
import DataTable from '@/components/shared/DataTable';
import StatusBadge from '@/components/shared/StatusBadge';
import { formatCurrency, formatDate } from '@/lib/utils';
import { exportToCsv } from '@/lib/exportUtils';
import { toast } from 'sonner';

type PaymentRow = {
  id: string;
  invoiceId: string;
  iouRegistryId?: string | null;
  amountPaid: string;
  outstandingBalance: string;
  paymentMethod: string | null;
  afyaxReference: string | null;
  receivedAt: string;
  source: string;
  kind?: 'disbursement' | 'repayment' | string;
  category?: string;
  direction?: 'credit' | 'debit';
  signedAmount?: number;
};

function detailPath(pathname: string, invoiceId: string) {
  if (pathname.startsWith('/supplier')) return `/supplier/invoices/${invoiceId}`;
  if (pathname.startsWith('/buyer')) return `/buyer/invoices`;
  return `/spv/registry/${invoiceId}`;
}

type IntentRow = {
  id: string;
  invoiceId: string;
  amount: string;
  channel: string;
  status: string;
  bankReference: string | null;
  pspReference: string | null;
  submittedAt: string;
  kind: string;
};

export default function PaymentHistoryPage() {
  const { pathname } = useLocation();
  const qc = useQueryClient();
  const { data: updates = [], isLoading } = useQuery({
    queryKey: ['payment-updates'],
    queryFn: async () => (await api.get('/payment-updates')).data.data as PaymentRow[],
  });
  const canConfirm = pathname.startsWith('/supplier') || pathname.startsWith('/spv') || pathname.startsWith('/admin');
  const intentsQ = useQuery({
    queryKey: ['payment-intents'],
    enabled: canConfirm,
    queryFn: async () => (await api.get('/payment-intents')).data.data as IntentRow[],
  });
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [method, setMethod] = useState('');
  const [q, setQ] = useState('');
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [kind, setKind] = useState('');
  const [confirming, setConfirming] = useState<string | null>(null);
  const filtered = useMemo(() => updates.filter((row) => {
    const at = new Date(row.receivedAt);
    if (from && at < new Date(from)) return false;
    if (to && at > new Date(`${to}T23:59:59`)) return false;
    if (method && (row.paymentMethod || row.source) !== method) return false;
    if (kind && (row.kind || (row.source === 'escrow_disbursement' ? 'disbursement' : 'repayment')) !== kind) return false;
    if (min && Number(row.amountPaid) < Number(min)) return false;
    if (max && Number(row.amountPaid) > Number(max)) return false;
    const blob = `${row.afyaxReference || ''} ${row.source} ${row.invoiceId} ${row.iouRegistryId || ''}`.toLowerCase();
    if (q && !blob.includes(q.toLowerCase())) return false;
    return true;
  }), [updates, from, to, method, q, min, max, kind]);

  const isBuyer = pathname.startsWith('/buyer');
  const pendingIntents = (intentsQ.data || []).filter((i) => i.status === 'pending_confirmation');

  const confirmIntent = async (id: string, accept: boolean) => {
    setConfirming(id);
    try {
      await api.post(`/payment-intents/${id}/confirm`, { accept });
      toast.success(accept ? 'Payment confirmed' : 'Payment rejected');
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['payment-intents'] }),
        qc.invalidateQueries({ queryKey: ['payment-updates'] }),
      ]);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Confirm failed');
    } finally {
      setConfirming(null);
    }
  };

  return (
    <div className="portal-page animate-fade-in">
      <PageHeader
        title="Payments"
        subtitle="Disbursements to suppliers and buyer repayments recorded on the registry. Cash moves via the settlement partner / PSP."
        actions={
          <button
            type="button"
            className="btn-secondary"
            onClick={() => exportToCsv(
              'ioux-payments.csv',
              ['received', 'kind', 'iou', 'amount', 'outstanding', 'source', 'method', 'reference'],
              filtered.map((u) => [
                u.receivedAt,
                u.kind || (u.source === 'escrow_disbursement' ? 'disbursement' : 'repayment'),
                u.iouRegistryId || '',
                u.amountPaid,
                u.outstandingBalance,
                u.source,
                u.paymentMethod || '',
                u.afyaxReference || '',
              ]),
            )}
          >
            Export CSV
          </button>
        }
      />

      {canConfirm && pendingIntents.length > 0 && (
        <section className="portal-section mb-4">
          <header className="portal-section__head">
            <div>
              <h2 className="portal-section__title">Payments to confirm</h2>
              <p className="portal-section__desc">
                {pendingIntents.length} manual bank submission{pendingIntents.length === 1 ? '' : 's'} awaiting acceptance
              </p>
            </div>
          </header>
          <DataTable
            data={pendingIntents}
            emptyMessage="No pending confirmations"
            getRowKey={(i) => i.id}
            columns={[
              {
                key: 'when',
                header: 'Submitted',
                primary: true,
                render: (i) => <span className="font-mono text-xs">{formatDate(i.submittedAt)}</span>,
              },
              {
                key: 'amount',
                header: 'Amount',
                render: (i) => <span className="font-mono">{formatCurrency(Number(i.amount))}</span>,
              },
              {
                key: 'channel',
                header: 'Channel',
                render: (i) => i.channel,
              },
              {
                key: 'ref',
                header: 'Bank ref',
                render: (i) => <span className="font-mono text-xs">{i.bankReference || '—'}</span>,
              },
              {
                key: 'status',
                header: 'Status',
                render: (i) => <StatusBadge status={i.status} />,
              },
              {
                key: 'act',
                header: '',
                render: (i) => (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={confirming === i.id}
                      className="text-[11px] font-bold text-[#1A3A2E]"
                      onClick={() => void confirmIntent(i.id, true)}
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      disabled={confirming === i.id}
                      className="text-[11px] font-bold text-[#8A2E2E]"
                      onClick={() => void confirmIntent(i.id, false)}
                    >
                      Reject
                    </button>
                  </div>
                ),
              },
            ]}
          />
        </section>
      )}

      <div className="grid gap-2 md:grid-cols-7 mb-3">
        <input className="field-input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input className="field-input" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <input className="field-input" placeholder="Min" value={min} onChange={(e) => setMin(e.target.value)} />
        <input className="field-input" placeholder="Max" value={max} onChange={(e) => setMax(e.target.value)} />
        <select className="field-input" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">All kinds</option>
          <option value="disbursement">Purchase payment</option>
          <option value="repayment">Repayment / collection</option>
        </select>
        <input className="field-input" placeholder="Method or source" value={method} onChange={(e) => setMethod(e.target.value)} />
        <input className="field-input" placeholder="IOU or reference" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <section className="portal-section">
        <header className="portal-section__head">
          <div>
            <h2 className="portal-section__title">Registry</h2>
            <p className="portal-section__desc">
              {isLoading ? 'Loading…' : `${filtered.length} record${filtered.length === 1 ? '' : 's'}`}
            </p>
          </div>
        </header>
        <div className="[&_.surface-card]:border-0 [&_.surface-card]:rounded-none">
          {isLoading ? (
            <p className="px-3 py-4 text-xs text-[#5A6B7D]">Loading…</p>
          ) : (
            <DataTable
              data={filtered}
              emptyMessage="No payment records yet"
              getRowKey={(u) => u.id}
              columns={[
                {
                  key: 'when',
                  header: 'Received',
                  primary: true,
                  render: (u) => <span className="font-mono text-xs">{formatDate(u.receivedAt)}</span>,
                },
                {
                  key: 'kind',
                  header: 'Category',
                  render: (u) => {
                    const cat = u.category || (u.source === 'escrow_disbursement' ? 'purchase_payment' : 'repayment');
                    const dir = u.direction || 'credit';
                    return (
                      <span className="inline-flex flex-col gap-0.5">
                        <span className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                          dir === 'credit' ? 'bg-[#F4FBE3] text-[#1A3A2E]' : 'bg-[#FCE8E8] text-[#8A2E2E]'
                        }`}>
                          {dir}
                        </span>
                        <span className="text-[10px] text-[#5A6B7D]">{cat.replace(/_/g, ' ')}</span>
                      </span>
                    );
                  },
                },
                {
                  key: 'iou',
                  header: 'IOU',
                  render: (u) => (
                    isBuyer ? (
                      <span className="font-mono text-xs">{u.iouRegistryId || u.invoiceId.slice(0, 8)}</span>
                    ) : (
                      <Link
                        to={detailPath(pathname, u.invoiceId)}
                        className="font-mono text-xs font-semibold text-[#0E1F1A] hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {u.iouRegistryId || u.invoiceId.slice(0, 8)}
                      </Link>
                    )
                  ),
                },
                {
                  key: 'amount',
                  header: 'Amount',
                  render: (u) => {
                    const signed = u.signedAmount ?? Number(u.amountPaid);
                    const isDebit = (u.direction || 'credit') === 'debit';
                    return (
                      <span className={`font-mono ${isDebit ? 'text-[#8A2E2E]' : 'text-[#1A3A2E]'}`}>
                        {isDebit ? '−' : '+'}{formatCurrency(Math.abs(signed))}
                      </span>
                    );
                  },
                },
                {
                  key: 'out',
                  header: 'Outstanding',
                  render: (u) => <span className="font-mono">{formatCurrency(Number(u.outstandingBalance))}</span>,
                },
                {
                  key: 'src',
                  header: 'Source',
                  hideOnMobile: true,
                  render: (u) => `${u.source}${u.paymentMethod ? ` · ${u.paymentMethod}` : ''}`,
                },
                {
                  key: 'ref',
                  header: 'Reference',
                  render: (u) => (
                    <span className="font-mono text-xs break-anywhere">
                      {u.afyaxReference || '—'}
                    </span>
                  ),
                },
              ]}
            />
          )}
        </div>
      </section>
    </div>
  );
}
