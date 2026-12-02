import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/hooks/usePlatformData';
import { api } from '@/lib/apiClient';
import PageHeader from '@/components/layout/PageHeader';
import DataTable from '@/components/shared/DataTable';
import StatusBadge from '@/components/shared/StatusBadge';
import StatCard from '@/components/shared/StatCard';
import EmptyState from '@/components/shared/EmptyState';
import { QuerySurface } from '@/components/shared/QueryState';
import { formatCurrency, formatDate } from '@/lib/utils';
import { exportToCsv } from '@/lib/exportUtils';
import { toast } from 'sonner';
import { Calendar, AlertTriangle, CheckCircle2, RefreshCw, Wallet, Landmark } from 'lucide-react';

interface ScheduleRow {
  id: string;
  invoiceId: string;
  iouRegistryId: string | null;
  buyerId: string;
  amount: number;
  dueDate: string;
  status: string;
  paidAt: string | null;
  payee: string;
}

type Tab = 'schedule' | 'history' | 'intents';

const tabBtn = (active: boolean) =>
  `px-3 py-1.5 text-xs font-bold border-b-2 whitespace-nowrap shrink-0 min-h-[34px] transition-colors ${
    active ? 'border-[#0E1F1A] text-[#0E1F1A]' : 'border-transparent text-[#5A6B7D] hover:text-[#0E1F1A]'
  }`;

export default function BuyerPaymentsPage() {
  const { user } = useAuth();
  const { refetchAll } = useData();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('schedule');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [payTarget, setPayTarget] = useState<ScheduleRow | null>(null);
  const [channel, setChannel] = useState<'wallet' | 'manual_bank'>('manual_bank');
  const [amount, setAmount] = useState('');
  const [bankRef, setBankRef] = useState('');
  const [notes, setNotes] = useState('');
  const [paying, setPaying] = useState(false);

  const scheduleQ = useQuery({
    queryKey: ['payment-schedule'],
    queryFn: async () => (await api.get('/payment-schedule')).data.data as ScheduleRow[],
  });

  const historyQ = useQuery({
    queryKey: ['payment-updates'],
    queryFn: async () => (await api.get('/payment-updates')).data.data as Array<{
      id: string;
      invoiceId: string;
      amountPaid: string;
      outstandingBalance: string;
      paymentMethod: string | null;
      afyaxReference: string | null;
      receivedAt: string;
      source: string;
    }>,
  });

  const intentsQ = useQuery({
    queryKey: ['payment-intents'],
    queryFn: async () => (await api.get('/payment-intents')).data.data as Array<{
      id: string;
      invoiceId: string;
      amount: string;
      channel: string;
      status: string;
      bankReference: string | null;
      pspReference: string | null;
      submittedAt: string;
      kind: string;
    }>,
  });

  const myPayments = (scheduleQ.data || []).filter(
    (p) => user?.role !== 'buyer' || p.buyerId === user?.organisationId,
  );
  const upcoming = myPayments.filter((p) => p.status === 'upcoming' || p.status === 'due');
  const overdue = myPayments.filter((p) => p.status === 'overdue');
  const paid = myPayments.filter((p) => p.status === 'paid');
  const updates = historyQ.data || [];
  const intents = intentsQ.data || [];
  const shownSchedule = useMemo(() => myPayments.filter((p) => {
    if (status && p.status !== status) return false;
    const blob = `${p.iouRegistryId || ''} ${p.payee}`.toLowerCase();
    return !q || blob.includes(q.toLowerCase());
  }), [myPayments, status, q]);
  const shownUpdates = useMemo(() => updates.filter((u) => {
    const blob = `${u.afyaxReference || ''} ${u.source} ${u.paymentMethod || ''}`.toLowerCase();
    return !q || blob.includes(q.toLowerCase());
  }), [updates, q]);
  const shownIntents = useMemo(() => intents.filter((i) => {
    const blob = `${i.bankReference || ''} ${i.pspReference || ''} ${i.channel} ${i.status}`.toLowerCase();
    return !q || blob.includes(q.toLowerCase());
  }), [intents, q]);

  const openPay = (row: ScheduleRow) => {
    setPayTarget(row);
    setAmount(String(row.amount));
    setBankRef('');
    setNotes('');
    setChannel('manual_bank');
  };

  const submitPay = async () => {
    if (!payTarget) return;
    const amt = Number(amount);
    if (!(amt > 0)) {
      toast.error('Enter a valid amount');
      return;
    }
    setPaying(true);
    try {
      if (channel === 'wallet') {
        await api.post('/payment-intents/wallet', { invoiceId: payTarget.invoiceId, amount: amt });
        toast.success('Wallet repayment recorded');
      } else {
        if (!bankRef.trim()) {
          toast.error('Bank reference is required');
          setPaying(false);
          return;
        }
        await api.post('/payment-intents/manual', {
          invoiceId: payTarget.invoiceId,
          amount: amt,
          bankReference: bankRef.trim(),
          notes: notes.trim() || undefined,
          kind: 'repayment',
        });
        toast.success('Manual payment submitted — awaiting confirmation');
      }
      setPayTarget(null);
      await Promise.all([
        scheduleQ.refetch(),
        historyQ.refetch(),
        intentsQ.refetch(),
        qc.invalidateQueries({ queryKey: ['payment-intents'] }),
      ]);
      refetchAll();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Payment failed');
    } finally {
      setPaying(false);
    }
  };

  const handleReload = async () => {
    await Promise.all([scheduleQ.refetch(), historyQ.refetch(), intentsQ.refetch()]);
    refetchAll();
    toast.success('Payments reloaded');
  };

  const scheduleColumns = [
    { key: 'iou', header: 'IOU', primary: true, render: (p: ScheduleRow) => <span className="font-mono text-xs font-semibold">{p.iouRegistryId || p.invoiceId.slice(0, 8)}</span> },
    { key: 'buyer', header: 'Payee', render: (p: ScheduleRow) => <span className="font-medium">{p.payee}</span> },
    { key: 'amount', header: 'Amount', render: (p: ScheduleRow) => <span className="font-mono font-semibold">{formatCurrency(p.amount)}</span> },
    { key: 'due', header: 'Due date', render: (p: ScheduleRow) => formatDate(p.dueDate) },
    { key: 'status', header: 'Status', render: (p: ScheduleRow) => <StatusBadge status={p.status} /> },
    {
      key: 'action',
      header: '',
      render: (p: ScheduleRow) => (
        p.status === 'paid'
          ? <span className="text-xs text-[#5A6B7D]">{p.paidAt ? formatDate(p.paidAt) : 'Settled'}</span>
          : (
            <button
              type="button"
              className="text-[11px] font-bold text-[#0E1F1A] underline underline-offset-2"
              onClick={(e) => { e.stopPropagation(); openPay(p); }}
            >
              Pay
            </button>
          )
      ),
    },
  ];

  const loading = tab === 'schedule' ? scheduleQ.isLoading : tab === 'history' ? historyQ.isLoading : intentsQ.isLoading;
  const error = tab === 'schedule'
    ? (scheduleQ.error as Error | null)
    : tab === 'history'
      ? (historyQ.error as Error | null)
      : (intentsQ.error as Error | null);

  return (
    <div className="portal-page animate-fade-in">
      <PageHeader
        title="Payments"
        subtitle="Schedule, repay via bank or wallet, and track confirmation history"
        actions={
          <button
            type="button"
            onClick={handleReload}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg bg-[#D3F36B] text-[#0E1F1A] font-bold hover:bg-[#C5E85A] min-h-[36px]"
          >
            <RefreshCw size={12} />
            Reload
          </button>
        }
      />

      <div className="portal-metrics portal-metrics--3">
        <StatCard label="Upcoming" value={upcoming.length} icon={Calendar} accent="gold" />
        <StatCard label="Overdue" value={overdue.length} icon={AlertTriangle} accent="red" />
        <StatCard label="Paid" value={paid.length} icon={CheckCircle2} accent="lime" />
      </div>

      <section className="portal-section">
        <header className="portal-section__head">
          <div>
            <h2 className="portal-section__title">
              {tab === 'schedule' ? 'Schedule' : tab === 'history' ? 'History' : 'My submissions'}
            </h2>
            <p className="portal-section__desc">
              {tab === 'schedule'
                ? `${myPayments.length} installment${myPayments.length === 1 ? '' : 's'}`
                : tab === 'history'
                  ? (historyQ.isLoading ? 'Loading…' : `${updates.length} update${updates.length === 1 ? '' : 's'}`)
                  : `${intents.length} payment intent${intents.length === 1 ? '' : 's'}`}
            </p>
          </div>
          <div className="flex gap-0 border-b border-[#0E1F1A]/10">
            <button type="button" className={tabBtn(tab === 'schedule')} onClick={() => setTab('schedule')}>
              Schedule
            </button>
            <button type="button" className={tabBtn(tab === 'history')} onClick={() => setTab('history')}>
              History
            </button>
            <button type="button" className={tabBtn(tab === 'intents')} onClick={() => setTab('intents')}>
              Submissions
            </button>
          </div>
        </header>
        <div className="[&_.surface-card]:border-0 [&_.surface-card]:rounded-none">
          <QuerySurface
            loading={loading}
            error={error}
            onRetry={() => {
              void (tab === 'schedule' ? scheduleQ.refetch() : tab === 'history' ? historyQ.refetch() : intentsQ.refetch());
            }}
            isEmpty={
              tab === 'schedule'
                ? shownSchedule.length === 0
                : tab === 'history'
                  ? shownUpdates.length === 0
                  : shownIntents.length === 0
            }
            empty={
              <EmptyState
                compact
                title={tab === 'schedule' ? 'No payments scheduled' : tab === 'history' ? 'No payment updates yet' : 'No submissions yet'}
                description={
                  tab === 'schedule'
                    ? 'Installments appear after receivables are assigned to the SPV.'
                    : tab === 'history'
                      ? 'Partner and wallet payment updates appear here when received.'
                      : 'Bank and wallet repayments you submit will appear here.'
                }
              />
            }
          >
            <div className="flex flex-wrap gap-2 px-3 py-2 border-b border-[#0E1F1A]/8">
              <input className="field-input max-w-xs" placeholder="Search IOU, party, or reference" value={q} onChange={(e) => setQ(e.target.value)} />
              {tab === 'schedule' && (
                <select className="field-input max-w-[10rem]" value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">All statuses</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="due">Due</option>
                  <option value="overdue">Overdue</option>
                  <option value="paid">Paid</option>
                </select>
              )}
              <button
                type="button"
                className="btn-secondary"
                onClick={() => exportToCsv(
                  tab === 'schedule' ? 'ioux-payment-schedule.csv' : tab === 'history' ? 'ioux-payment-history.csv' : 'ioux-payment-intents.csv',
                  tab === 'schedule'
                    ? ['iou', 'payee', 'amount', 'due', 'status']
                    : tab === 'history'
                      ? ['received', 'amount', 'outstanding', 'source', 'reference']
                      : ['submitted', 'amount', 'channel', 'status', 'reference'],
                  tab === 'schedule'
                    ? shownSchedule.map((p) => [p.iouRegistryId || '', p.payee, p.amount, p.dueDate, p.status])
                    : tab === 'history'
                      ? shownUpdates.map((u) => [u.receivedAt, u.amountPaid, u.outstandingBalance, u.source, u.afyaxReference || ''])
                      : shownIntents.map((i) => [i.submittedAt, i.amount, i.channel, i.status, i.bankReference || i.pspReference || '']),
                )}
              >
                Export CSV
              </button>
            </div>
            {tab === 'schedule' ? (
              <DataTable columns={scheduleColumns} data={shownSchedule} emptyMessage="No payments scheduled" />
            ) : tab === 'history' ? (
              <DataTable
                data={shownUpdates}
                emptyMessage="No payment updates yet"
                getRowKey={(u) => u.id}
                columns={[
                  {
                    key: 'when',
                    header: 'Received',
                    primary: true,
                    render: (u) => <span className="font-mono text-xs">{formatDate(u.receivedAt)}</span>,
                  },
                  {
                    key: 'amount',
                    header: 'Amount',
                    render: (u) => <span className="font-mono">{formatCurrency(Number(u.amountPaid))}</span>,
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
                        {u.afyaxReference || u.invoiceId.slice(0, 8)}
                      </span>
                    ),
                  },
                ]}
              />
            ) : (
              <DataTable
                data={shownIntents}
                emptyMessage="No submissions yet"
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
                    key: 'status',
                    header: 'Status',
                    render: (i) => <StatusBadge status={i.status} />,
                  },
                  {
                    key: 'ref',
                    header: 'Reference',
                    render: (i) => (
                      <span className="font-mono text-xs break-anywhere">
                        {i.bankReference || i.pspReference || '—'}
                      </span>
                    ),
                  },
                ]}
              />
            )}
          </QuerySurface>
        </div>
      </section>

      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0E1F1A]/45 p-3" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl border border-[#0E1F1A]/10 p-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-[#0E1F1A]">Pay installment</h3>
              <p className="text-xs text-[#5A6B7D] mt-0.5 font-mono">
                {payTarget.iouRegistryId || payTarget.invoiceId.slice(0, 8)} · due {formatDate(payTarget.dueDate)}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setChannel('manual_bank')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold min-h-[40px] ${
                  channel === 'manual_bank' ? 'border-[#D3F36B] bg-[#F4FBE3] text-[#0E1F1A]' : 'border-[#0E1F1A]/15 text-[#5A6B7D]'
                }`}
              >
                <Landmark size={14} /> Bank transfer
              </button>
              <button
                type="button"
                onClick={() => setChannel('wallet')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold min-h-[40px] ${
                  channel === 'wallet' ? 'border-[#D3F36B] bg-[#F4FBE3] text-[#0E1F1A]' : 'border-[#0E1F1A]/15 text-[#5A6B7D]'
                }`}
              >
                <Wallet size={14} /> Wallet
              </button>
            </div>
            <label className="block">
              <span className="text-[11px] font-semibold">Amount (KES)</span>
              <input className="field-input mt-1 w-full" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
            </label>
            {channel === 'manual_bank' && (
              <>
                <label className="block">
                  <span className="text-[11px] font-semibold">Bank / M-Pesa reference</span>
                  <input className="field-input mt-1 w-full" value={bankRef} onChange={(e) => setBankRef(e.target.value)} placeholder="e.g. FT… or M-Pesa code" />
                </label>
                <label className="block">
                  <span className="text-[11px] font-semibold">Notes (optional)</span>
                  <input className="field-input mt-1 w-full" value={notes} onChange={(e) => setNotes(e.target.value)} />
                </label>
                <p className="text-[10px] text-[#5A6B7D]">
                  Manual payments stay pending until the supplier / SPV confirms the bank credit.
                </p>
              </>
            )}
            {channel === 'wallet' && (
              <p className="text-[10px] text-[#5A6B7D]">
                Wallet repay confirms immediately when balance is sufficient. Live SimplyPay mode moves cash at the PSP; otherwise the local ledger is used.
              </p>
            )}
            <div className="flex gap-2 pt-1">
              <button type="button" className="btn-secondary flex-1" disabled={paying} onClick={() => setPayTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="flex-1 min-h-[40px] rounded-lg bg-[#D3F36B] text-[#0E1F1A] text-xs font-bold hover:bg-[#C5E85A] disabled:opacity-50"
                disabled={paying}
                onClick={() => void submitPay()}
              >
                {paying ? 'Submitting…' : channel === 'wallet' ? 'Pay with wallet' : 'Submit for confirmation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
