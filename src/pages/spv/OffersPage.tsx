import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '@/hooks/usePlatformData';
import { useActor } from '@/hooks/useActor';
import IOURegistryId from '@/components/shared/IOURegistryId';
import PageHeader from '@/components/layout/PageHeader';
import DataTable from '@/components/shared/DataTable';
import StatusBadge from '@/components/shared/StatusBadge';
import { formatCurrency } from '@/lib/utils';
import { Invoice, PurchaseOffer } from '@/types';
import { toast } from 'sonner';
import OfferCalculator from '@/components/shared/OfferCalculator';
import EmptyState from '@/components/shared/EmptyState';
import { QuerySurface } from '@/components/shared/QueryState';
import ModalShell from '@/components/shared/ModalShell';

type TabId = 'available' | 'pending' | 'accepted' | 'closed';

const tabBtn = (active: boolean) =>
  `px-3 py-2 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
    active ? 'border-[#0E1F1A] text-[#0E1F1A]' : 'border-transparent text-[#5A6B7D] hover:text-[#0E1F1A]'
  }`;

export default function OffersPage() {
  const { invoices, offers, makeOffer, loading: dataLoading, error, refetchAll } = useData();
  const actor = useActor();
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const [discountRate, setDiscountRate] = useState('5');
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<TabId>('available');

  // Bid desk — match Registry "Open to offer" (Path A awaiting_opt_in + Path B awaiting_buyer_verification).
  // Paper already opted-in / assigned lives in Escrow / Assignments, not here.
  const available = invoices.filter(inv =>
    ['listed', 'verified', 'awaiting_opt_in', 'awaiting_buyer_verification', 'offer_received'].includes(inv.status),
  );
  const pendingOffers = offers.filter(o => o.status === 'pending');
  const acceptedOffers = offers.filter(o => o.status === 'accepted');
  const closedOffers = offers.filter(o => ['rejected', 'declined', 'expired', 'withdrawn'].includes(o.status));

  const tabs: { id: TabId; label: string; count: number }[] = [
    { id: 'available', label: 'Available', count: available.length },
    { id: 'pending', label: 'Pending', count: pendingOffers.length },
    { id: 'accepted', label: 'Accepted', count: acceptedOffers.length },
    { id: 'closed', label: 'Closed', count: closedOffers.length },
  ];

  const discountBps = Math.round(parseFloat(discountRate || '0') * 100);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === available.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(available.map(inv => inv.id)));
    }
  };

  const submitOffer = async (invoiceId: string) => {
    const rate = parseFloat(discountRate);
    const payload: { invoiceId: string; discountRate?: number; discountRateBps?: number } = { invoiceId };
    if (Number.isFinite(discountBps) && discountBps > 0) payload.discountRateBps = discountBps;
    else if (Number.isFinite(rate) && rate > 0) payload.discountRate = rate;
    await makeOffer(payload, actor);
  };

  const handleMakeOffer = async () => {
    if (!selectedInvoice) return;
    const rate = parseFloat(discountRate);
    if (!Number.isFinite(rate) || rate <= 0) {
      toast.error('Enter a valid discount rate (e.g. 5 for 5%)');
      return;
    }
    setLoading(true);
    try {
      await submitOffer(selectedInvoice.id);
      toast.success('Offer submitted — supplier will see it in Opt-in & offers');
      setSelectedInvoice(null);
      setAgreed(false);
    } catch (e: any) {
      const msg = e.response?.data?.message || e.message || 'Offer failed';
      const code = e.response?.data?.error;
      toast.error(code ? `${msg}` : msg);
    } finally {
      setLoading(false);
    }
  };

  const handleBulkOffers = async () => {
    const ids = [...selectedIds];
    if (!ids.length) return;
    setLoading(true);
    let ok = 0;
    try {
      for (const id of ids) {
        try {
          await submitOffer(id);
          ok += 1;
        } catch (e: any) {
          toast.error(e.response?.data?.message || e.message || `Offer failed for ${id.slice(0, 8)}`);
        }
      }
      if (ok) toast.success(`${ok} offer${ok === 1 ? '' : 's'} submitted`);
      setSelectedIds(new Set());
      setBulkOpen(false);
      setAgreed(false);
    } finally {
      setLoading(false);
    }
  };

  const availableColumns = useMemo(() => [
    {
      key: 'select',
      header: '',
      render: (inv: Invoice) => (
        <input
          type="checkbox"
          checked={selectedIds.has(inv.id)}
          onChange={() => toggleSelect(inv.id)}
          onClick={(e) => e.stopPropagation()}
          aria-label={`Select ${inv.iouRegistryId}`}
          className="rounded border-[#0E1F1A]/20"
        />
      ),
    },
    { key: 'iou', header: 'IOU ID', primary: true, render: (inv: Invoice) => (
      <Link to={`/spv/registry/${inv.id}`} className="hover:underline" onClick={(e) => e.stopPropagation()}>
        <IOURegistryId id={inv.iouRegistryId} />
      </Link>
    ) },
    { key: 'supplier', header: 'Supplier', render: (inv: Invoice) => <span className="font-medium">{inv.supplierName}</span> },
    { key: 'buyer', header: 'Buyer', render: (inv: Invoice) => <span className="font-medium">{inv.buyerName || '—'}</span> },
    { key: 'amount', header: 'Face / listed', render: (inv: Invoice) => (
      <span className="font-mono font-semibold">
        {formatCurrency(inv.amount)}
        {inv.listedAmount != null && Number(inv.listedAmount) !== Number(inv.amount)
          ? <span className="text-[#5A6B7D] font-normal"> · {formatCurrency(Number(inv.listedAmount))}</span>
          : null}
      </span>
    ) },
    {
      key: 'action',
      header: '',
      render: (inv: Invoice) => (
        <div className="flex items-center gap-1.5 justify-end">
          <Link
            to={`/spv/registry/${inv.id}`}
            onClick={(e) => e.stopPropagation()}
            className="min-h-[32px] px-2 py-1 text-[11px] font-bold rounded-md border border-[#0E1F1A]/15 text-[#0E1F1A] hover:bg-[#f7faf6]"
          >
            Details
          </Link>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setSelectedInvoice(inv); }}
            className="min-h-[32px] px-2.5 py-1 text-[11px] font-bold rounded-md bg-[#0E1F1A] text-white hover:bg-[#1A3A2E]"
          >
            Make offer
          </button>
        </div>
      ),
    },
  ], [available.length, selectedIds]);

  const offersColumns = [
    { key: 'iou', header: 'IOU ID', primary: true, render: (o: PurchaseOffer) => (
      <Link to={`/spv/registry/${o.invoiceId}`} className="hover:underline" onClick={(e) => e.stopPropagation()}>
        <IOURegistryId id={o.iouRegistryId} />
      </Link>
    ) },
    { key: 'supplier', header: 'Supplier', render: (o: PurchaseOffer) => o.supplierName },
    { key: 'face', header: 'Face value', render: (o: PurchaseOffer) => <span className="font-mono font-semibold">{formatCurrency(o.faceValue)}</span> },
    { key: 'offer', header: 'Offer price', render: (o: PurchaseOffer) => <span className="font-mono">{formatCurrency(o.offerPrice)}</span> },
    { key: 'rate', header: 'Discount', render: (o: PurchaseOffer) => <span className="font-mono">{o.discountRate}%</span> },
    { key: 'status', header: 'Status', render: (o: PurchaseOffer) => <StatusBadge status={o.status} /> },
  ];

  const tabData: Record<TabId, { columns: any[]; data: any[]; empty: string }> = {
    available: { columns: availableColumns, data: available, empty: 'No IOUs open for offers yet' },
    pending: { columns: offersColumns, data: pendingOffers, empty: 'No pending offers' },
    accepted: { columns: offersColumns, data: acceptedOffers, empty: 'No accepted offers' },
    closed: { columns: offersColumns, data: closedOffers, empty: 'No closed offers' },
  };

  const active = tabData[tab];

  return (
    <div className="portal-page animate-fade-in">
      <PageHeader
        title="Offers"
        subtitle="Bid on open IOUs. After supplier opt-in / sale, settle from Escrow — not here."
        actions={
          <div className="flex gap-2">
            <Link to="/spv/escrow" className="text-[11px] font-bold text-[#D3F36B] hover:underline">Escrow</Link>
            <Link to="/spv/assignments" className="text-[11px] font-bold text-white/80 hover:underline">Sales</Link>
          </div>
        }
      />

      <div className="portal-callout">
        Offers = paper still open to bid. Supplier-opted-in receivables move to Sales / Escrow for disbursement.
      </div>

      <section className="portal-section">
        <header className="portal-section__head flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <h2 className="portal-section__title">{tabs.find(t => t.id === tab)?.label}</h2>
            <p className="portal-section__desc">{active.data.length} record{active.data.length === 1 ? '' : 's'}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {tab === 'available' && available.length > 0 && (
              <label className="inline-flex items-center gap-1.5 text-xs text-[#5A6B7D] cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedIds.size === available.length}
                  onChange={toggleSelectAll}
                  className="rounded border-[#0E1F1A]/20"
                />
                Select all
              </label>
            )}
            {tab === 'available' && selectedIds.size > 0 && (
              <button
                type="button"
                onClick={() => setBulkOpen(true)}
                className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#0E1F1A] text-white text-xs font-bold hover:bg-[#1A3A2E]"
              >
                Make offers ({selectedIds.size})
              </button>
            )}
            <div className="flex gap-0.5 overflow-x-auto scroll-x-pad -mx-1 px-1">
              {tabs.map(t => (
                <button key={t.id} type="button" onClick={() => setTab(t.id)} className={tabBtn(tab === t.id)}>
                  {t.label} ({t.count})
                </button>
              ))}
            </div>
          </div>
        </header>
        <div className="[&_.surface-card]:border-0 [&_.surface-card]:rounded-none">
          <QuerySurface
            loading={dataLoading}
            error={error}
            onRetry={refetchAll}
            isEmpty={!loading && active.data.length === 0}
            empty={<EmptyState compact title={active.empty} description="Owned receivables live under Sales." />}
          >
            <DataTable columns={active.columns} data={active.data} emptyMessage={active.empty} />
          </QuerySurface>
        </div>
      </section>

      <ModalShell
        open={!!selectedInvoice}
        onClose={() => { setSelectedInvoice(null); setAgreed(false); }}
        title="Make purchase offer"
        description={selectedInvoice?.iouRegistryId}
        size="lg"
        titleId="offer-dialog-title"
        sticky={(
          <label className="flex items-start gap-2 text-[11px] text-[#5A6B7D] cursor-pointer">
            <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} className="mt-0.5" />
            I confirm this offer is binding once the supplier accepts it.
          </label>
        )}
        actions={(
          <div className="flex flex-col-reverse sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => { setSelectedInvoice(null); setAgreed(false); }}
              className="flex-1 min-h-[40px] rounded-lg border border-[#0E1F1A]/15 text-xs font-semibold text-[#0E1F1A] hover:bg-[#f7faf6]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleMakeOffer}
              disabled={loading || !agreed}
              className="flex-1 min-h-[40px] rounded-lg bg-[#0E1F1A] text-xs font-bold text-white hover:bg-[#1A3A2E] disabled:opacity-50"
            >
              {loading ? 'Submitting…' : 'Submit offer'}
            </button>
          </div>
        )}
      >
        {selectedInvoice ? (
          <OfferCalculator
            compact
            faceValue={selectedInvoice.amount}
            supplierName={selectedInvoice.supplierName}
            buyerName={selectedInvoice.buyerName}
            issueDate={selectedInvoice.issueDate}
            dueDate={selectedInvoice.dueDate}
            discountRate={discountRate}
            onDiscountChange={setDiscountRate}
          />
        ) : null}
      </ModalShell>

      <ModalShell
        open={bulkOpen}
        onClose={() => { setBulkOpen(false); setAgreed(false); }}
        title="Bulk purchase offers"
        description={`Same discount for ${selectedIds.size} selected IOU${selectedIds.size === 1 ? '' : 's'}.`}
        size="sm"
        titleId="bulk-offer-title"
        sticky={(
          <label className="flex items-start gap-2 text-[11px] text-[#5A6B7D] cursor-pointer">
            <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} className="mt-0.5" />
            I confirm these offers are binding once each supplier accepts.
          </label>
        )}
        actions={(
          <div className="flex flex-col-reverse sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => { setBulkOpen(false); setAgreed(false); }}
              className="flex-1 min-h-[40px] rounded-lg border border-[#0E1F1A]/15 text-xs font-semibold text-[#0E1F1A] hover:bg-[#f7faf6]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleBulkOffers}
              disabled={loading || !agreed || selectedIds.size === 0}
              className="flex-1 min-h-[40px] rounded-lg bg-[#0E1F1A] text-xs font-bold text-white hover:bg-[#1A3A2E] disabled:opacity-50"
            >
              {loading ? 'Submitting…' : `Submit ${selectedIds.size}`}
            </button>
          </div>
        )}
      >
        <label className="text-[10px] font-bold uppercase tracking-wide text-[#5A6B7D]">Discount rate (%)</label>
        <input
          type="number"
          min="0"
          max="100"
          step="0.1"
          value={discountRate}
          onChange={(e) => setDiscountRate(e.target.value)}
          className="field-input mt-1 font-mono"
        />
        <p className="mt-1 text-[10px] text-[#5A6B7D]">{discountBps} bps</p>
      </ModalShell>
    </div>
  );
}
