import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/hooks/usePlatformData';
import { useActor } from '@/hooks/useActor';
import PageHeader from '@/components/layout/PageHeader';
import StatusBadge from '@/components/shared/StatusBadge';
import ConfirmationModal from '@/components/shared/ConfirmationModal';
import { QuerySurface } from '@/components/shared/QueryState';
import { formatCurrency, formatDate } from '@/lib/utils';
import { computeTenorDays, priceReceivable } from '@/lib/pricing';
import { api } from '@/lib/apiClient';
import { toast } from 'sonner';
import { HandCoins, Send } from 'lucide-react';

export default function OptInInboxPage() {
  const { user } = useAuth();
  const { optIns, invoices, offers, respondToOptIn, respondToOffer, loading, error, refetchAll } = useData();
  const actor = useActor();
  const [declineId, setDeclineId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [sellAmount, setSellAmount] = useState('');
  const [otp, setOtp] = useState('');
  const [otpHint, setOtpHint] = useState<string | null>(null);
  const [quote, setQuote] = useState<null | {
    recommendedDiscount: number;
    tenorDays: number;
    offerPrice: number;
    discountAmount: number;
    supplierFeeShare: number;
    netProceeds: number;
    currency: string;
    pricingBasis: string;
    withinBand?: boolean;
  }>(null);

  const mine = optIns.filter(o => o.supplierId === user?.organisationId);
  const pending = mine.filter(o => o.status === 'pending');
  const history = mine.filter(o => o.status !== 'pending');
  const pendingOffers = offers.filter(
    (o) => o.status === 'pending' && (
      o.supplierId === user?.organisationId
      || o.supplierOrgId === user?.organisationId
    ),
  );
  const [offerModal, setOfferModal] = useState<{ offerId: string; accept: boolean } | null>(null);
  const [offerOtp, setOfferOtp] = useState('');
  const [offerOtpHint, setOfferOtpHint] = useState<string | null>(null);
  const [offerBusy, setOfferBusy] = useState(false);

  const confirmOpt = useMemo(
    () => pending.find(o => o.id === confirmId) || null,
    [pending, confirmId],
  );

  const face = Number(confirmOpt?.amount || 0);
  const listedForPreview = sellAmount ? Number(sellAmount) : face;

  const linkedInvoice = useMemo(
    () => invoices.find((inv) => inv.id === confirmOpt?.invoiceId) || null,
    [invoices, confirmOpt],
  );

  const confirmLinkedOffer = useMemo(() => {
    if (!confirmOpt) return null;
    return offers.find(
      (off) => off.invoiceId === confirmOpt.invoiceId && (off.status === 'pending' || off.status === 'accepted'),
    ) || null;
  }, [confirmOpt, offers]);

  useEffect(() => {
    if (!confirmOpt || !(listedForPreview > 0)) {
      setQuote(null);
      return;
    }
    // Finding 2.4 — when an SPV offer is linked, show that price (not formula re-quote).
    if (confirmLinkedOffer) {
      const offerPrice = Number(confirmLinkedOffer.offerPrice);
      const face = Number(confirmLinkedOffer.faceValue || listedForPreview);
      const discountPct = Number(confirmLinkedOffer.discountRate);
      setQuote({
        recommendedDiscount: discountPct,
        tenorDays: Number((confirmLinkedOffer as { tenorDays?: number; tenor?: number }).tenorDays
          ?? (confirmLinkedOffer as { tenor?: number }).tenor
          ?? 0),
        offerPrice,
        discountAmount: Math.max(0, face - offerPrice),
        supplierFeeShare: 0,
        netProceeds: offerPrice,
        currency: 'KES',
        pricingBasis: `Authoritative SPV offer from ${confirmLinkedOffer.spvName || 'SPV'} — ${(discountPct).toFixed(2)}% of face.`,
        withinBand: true,
      });
      return;
    }
    const issueDate = confirmOpt.issueDate || new Date().toISOString().slice(0, 10);
    const dueDate = confirmOpt.dueDate || issueDate;
    let cancelled = false;
    api.post('/pricing/quote', {
      faceValue: listedForPreview,
      issueDate,
      dueDate,
      buyerOrgId: linkedInvoice?.buyerId,
    }).then(({ data }) => {
      if (!cancelled) setQuote(data);
    }).catch(() => {
      if (!cancelled) setQuote(null);
    });
    return () => { cancelled = true; };
  }, [confirmOpt, listedForPreview, linkedInvoice?.buyerId, confirmLinkedOffer]);

  const requestOtp = async (id: string) => {
    try {
      const { data } = await api.post(`/opt-ins/${id}/request-otp`);
      const hint = data?.demoHint || null;
      setOtpHint(hint);
      toast.success(hint ? `OTP ready (demo: ${hint})` : 'OTP sent to your email');
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not send OTP');
    }
  };

  const accept = async () => {
    if (!confirmId) return;
    const listed = sellAmount ? Number(sellAmount) : face;
    if (!(listed > 0) || listed > face) {
      toast.error('Amount to sell must be > 0 and ≤ face value');
      return;
    }
    if (!otp.trim()) {
      toast.error('Enter OTP to confirm sell');
      return;
    }
    setBusyId(confirmId);
    try {
      await Promise.resolve(respondToOptIn(confirmId, true, undefined, actor, {
        listedAmount: listed,
        otp: otp.trim(),
      }));
      toast.success('Opt-in recorded — receivable sold to SPV');
      setConfirmId(null);
      setSellAmount('');
      setOtp('');
      setOtpHint(null);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Opt-in failed');
    } finally {
      setBusyId(null);
    }
  };

  const decline = async () => {
    if (!declineId) return;
    setBusyId(declineId);
    try {
      await Promise.resolve(respondToOptIn(declineId, false, reason || 'Declined by supplier', actor));
      setDeclineId(null);
      setReason('');
      toast.message('Opt-in declined — buyer notified');
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Decline failed');
    } finally {
      setBusyId(null);
    }
  };

  const requestOfferOtp = async (offerId: string) => {
    try {
      const { data } = await api.post(`/offers/${offerId}/request-otp`);
      const hint = data?.demoHint || null;
      setOfferOtpHint(hint);
      toast.success(hint ? `OTP ready (demo: ${hint})` : 'OTP sent to your email');
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not send OTP');
    }
  };

  const handleOfferResponse = async () => {
    if (!offerModal) return;
    setOfferBusy(true);
    try {
      await respondToOffer(
        offerModal.offerId,
        offerModal.accept,
        offerModal.accept ? offerOtp.trim() : undefined,
      );
      toast.success(offerModal.accept ? 'Offer accepted' : 'Offer declined');
      setOfferModal(null);
      setOfferOtp('');
      setOfferOtpHint(null);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Offer response failed');
    } finally {
      setOfferBusy(false);
    }
  };

  return (
    <div className="portal-page animate-fade-in">
      <PageHeader
        title="Opt-in & offers inbox"
        subtitle="Buyer-posted opt-ins and SPV purchase offers waiting for your response"
      />

      <QuerySurface loading={loading} error={error} onRetry={refetchAll} skeletonRows={6}>
      {pendingOffers.length > 0 && (
        <section className="portal-section mb-3">
          <header className="portal-section__head">
            <div className="flex items-center gap-1.5">
              <Send size={13} className="text-[#0E1F1A]" />
              <div>
                <h2 className="portal-section__title">Pending SPV offers</h2>
                <p className="portal-section__desc">{pendingOffers.length} offer{pendingOffers.length === 1 ? '' : 's'} awaiting your accept / decline</p>
              </div>
            </div>
          </header>
          <div className="divide-y divide-[#0E1F1A]/8">
            {pendingOffers.map((offer) => (
              <div key={offer.id} className="px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <Link to={`/supplier/invoices/${offer.invoiceId}`} className="font-mono text-xs font-semibold text-[#0E1F1A] hover:underline">
                    {offer.iouRegistryId}
                  </Link>
                  <p className="text-[11px] text-[#5A6B7D]">
                    {offer.spvName} · {offer.discountRate}% · {formatCurrency(offer.offerPrice)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 shrink-0">
                  <StatusBadge status={offer.status} />
                  <button
                    type="button"
                    className="min-h-[32px] px-2.5 py-1 text-[11px] font-bold rounded-md bg-[#0E1F1A] text-white hover:bg-[#1A3A2E]"
                    onClick={() => {
                      setOfferModal({ offerId: offer.id, accept: true });
                      setOfferOtp('');
                      setOfferOtpHint(null);
                      void requestOfferOtp(offer.id);
                    }}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    className="min-h-[32px] px-2.5 py-1 text-[11px] font-semibold rounded-md border border-[#0E1F1A]/15 text-[#0E1F1A] hover:bg-[#f7faf6]"
                    onClick={() => setOfferModal({ offerId: offer.id, accept: false })}
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {pending.length === 0 ? (
        <div className="portal-empty">
          <HandCoins size={20} className="mx-auto text-[#5A6B7D] mb-2" />
          <p className="text-xs font-bold text-[#0E1F1A]">No pending opt-ins</p>
          <p className="text-[11px] text-[#5A6B7D] mt-0.5">
            When a buyer posts an instrument naming you, it appears here for opt-in / sell.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {pending.map(o => {
            const busy = busyId === o.id;
            const tenorDays = o.issueDate && o.dueDate ? computeTenorDays(o.issueDate, o.dueDate) : 90;
            const linkedOffer = offers.find(
              (off) => off.invoiceId === o.invoiceId && (off.status === 'pending' || off.status === 'accepted'),
            );
            const formula = priceReceivable({ faceValue: Number(o.amount) || 0, tenorDays });
            // Finding 2.4 — accepted/pending SPV offer price is authoritative when present.
            const displayPrice = linkedOffer ? Number(linkedOffer.offerPrice) : formula.offerPrice;
            const displayDiscount = linkedOffer ? Number(linkedOffer.discountRate) : formula.recommendedDiscount;
            return (
              <section key={o.id} className="portal-section">
                <div className="px-3 py-2.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0E1F1A] truncate">{o.buyerName}</p>
                      <p className="text-[11px] font-mono text-[#5A6B7D] truncate">{o.iouRegistryId}</p>
                    </div>
                    <StatusBadge status={o.status} />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    <div className="rounded-md bg-[#f7faf6] border border-[#0E1F1A]/6 p-2">
                      <p className="text-[10px] font-semibold text-[#5A6B7D]">Face value</p>
                      <p className="font-mono font-bold text-[#0E1F1A] mt-0.5">{formatCurrency(o.amount)}</p>
                    </div>
                    <div className="rounded-md bg-[#f7faf6] border border-[#0E1F1A]/6 p-2">
                      <p className="text-[10px] font-semibold text-[#5A6B7D]">
                        {linkedOffer ? 'Agreed offer proceeds' : 'Indicative proceeds (full)'}
                      </p>
                      <p className="font-mono font-bold text-[#0E1F1A] mt-0.5">{formatCurrency(displayPrice)}</p>
                      <p className="text-[10px] text-[#5A6B7D] mt-0.5">
                        {linkedOffer
                          ? `${displayDiscount}% discount · ${linkedOffer.spvName || 'SPV'} offer`
                          : `~${displayDiscount}% discount · ${formula.tenorDays}d (formula)`}
                      </p>
                    </div>
                    <div className="rounded-md bg-[#f7faf6] border border-[#0E1F1A]/6 p-2 col-span-2 sm:col-span-1">
                      <p className="text-[10px] font-semibold text-[#5A6B7D]">Notified</p>
                      <p className="font-medium text-[#0E1F1A] mt-0.5">{formatDate(o.notifiedAt)}</p>
                    </div>
                  </div>
                  <div className="flex gap-2 pt-1 border-t border-[#0E1F1A]/8">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setConfirmId(o.id);
                        // Finding 2.4 — sell amount = offer face (gross), not formula face alone.
                        const faceFromOffer = linkedOffer
                          ? Number((linkedOffer as { faceValue?: number }).faceValue ?? o.amount ?? 0)
                          : 0;
                        setSellAmount(String(faceFromOffer > 0 ? faceFromOffer : (o.amount || '')));
                        setOtp('');
                        setOtpHint(null);
                        void requestOtp(o.id);
                      }}
                      className="inline-flex items-center justify-center px-3 py-1.5 min-h-[34px] rounded-lg bg-[#0E1F1A] text-white text-xs font-bold hover:bg-[#1A3A2E] disabled:opacity-50"
                    >
                      {busy ? '…' : 'Opt in & sell'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setDeclineId(o.id)}
                      className="inline-flex items-center justify-center px-3 py-1.5 min-h-[34px] rounded-lg border border-[#0E1F1A]/15 text-xs font-semibold text-[#0E1F1A] hover:bg-[#f7faf6] disabled:opacity-50"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {history.length > 0 && (
        <section className="portal-section">
          <header className="portal-section__head">
            <div>
              <h2 className="portal-section__title">History</h2>
              <p className="portal-section__desc">{history.length} completed</p>
            </div>
          </header>
          <div className="divide-y divide-[#0E1F1A]/8 max-h-48 overflow-y-auto">
            {history.map(o => (
              <div key={o.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[#0E1F1A] font-mono truncate">{o.iouRegistryId}</p>
                  <p className="text-[11px] text-[#5A6B7D] truncate">{o.buyerName} · {formatCurrency(o.amount)}</p>
                </div>
                <StatusBadge status={o.status} />
              </div>
            ))}
          </div>
        </section>
      )}

      </QuerySurface>

      <ConfirmationModal
        open={!!confirmId}
        size="lg"
        title="Confirm opt-in and sell"
        description="Confirming records your instruction to sell this receivable to the SPV. It does not move cash. A purchase note is filed when the sale is recorded."
        confirmLabel="Confirm opt-in"
        confirmingLabel="Confirming OTP…"
        busy={!!confirmId && busyId === confirmId}
        cancelLabel="Cancel"
        onCancel={() => { setConfirmId(null); setSellAmount(''); setOtp(''); }}
        onConfirm={accept}
        sticky={(
          <div className="grid gap-3 sm:grid-cols-[1fr_minmax(11rem,14rem)] sm:items-end">
            <div>
              <label className="block text-[11px] font-semibold text-[#0E1F1A] mb-1">
                Amount to sell <span className="font-normal text-[#5A6B7D]">(partial OK · max {formatCurrency(face)})</span>
              </label>
              <input
                type="number"
                className="field-input text-xs"
                min={1}
                max={face}
                value={sellAmount}
                onChange={(e) => setSellAmount(e.target.value)}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-semibold text-[#0E1F1A]">Confirmation OTP</label>
                <button type="button" className="text-[11px] font-bold hover:underline" onClick={() => confirmId && void requestOtp(confirmId)}>Resend</button>
              </div>
              <input
                className="field-input text-xs font-mono tracking-widest"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="6-digit code"
                maxLength={8}
                autoComplete="one-time-code"
              />
              {otpHint && <p className="text-[10px] text-[#5A6B7D] mt-1">Demo: <span className="font-mono font-bold">{otpHint}</span></p>}
            </div>
          </div>
        )}
      >
        <div className="space-y-3 text-left">
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
            <div className="rounded-md bg-[#f7faf6] border border-[#0E1F1A]/8 px-2.5 py-1.5">
              <dt className="text-[10px] font-semibold text-[#5A6B7D]">Face value</dt>
              <dd className="font-mono font-bold mt-0.5">{formatCurrency(face)} {quote?.currency || 'KES'}</dd>
            </div>
            <div className="rounded-md bg-[#f7faf6] border border-[#0E1F1A]/8 px-2.5 py-1.5">
              <dt className="text-[10px] font-semibold text-[#5A6B7D]">Selling</dt>
              <dd className="font-mono font-bold mt-0.5">{formatCurrency(listedForPreview || 0)}</dd>
            </div>
            <div className="rounded-md bg-[#f7faf6] border border-[#0E1F1A]/8 px-2.5 py-1.5">
              <dt className="text-[10px] font-semibold text-[#5A6B7D]">Discount rate</dt>
              <dd className="font-mono font-bold mt-0.5">{quote ? `${quote.recommendedDiscount}%` : '…'}</dd>
            </div>
            <div className="rounded-md bg-[#f7faf6] border border-[#0E1F1A]/8 px-2.5 py-1.5">
              <dt className="text-[10px] font-semibold text-[#5A6B7D]">Discount amount</dt>
              <dd className="font-mono font-bold mt-0.5">{quote ? formatCurrency(quote.discountAmount) : '…'}</dd>
            </div>
            <div className="rounded-md bg-[#f7faf6] border border-[#0E1F1A]/8 px-2.5 py-1.5">
              <dt className="text-[10px] font-semibold text-[#5A6B7D]">Your fee share</dt>
              <dd className="font-mono font-bold mt-0.5">{quote ? formatCurrency(quote.supplierFeeShare) : '…'}</dd>
            </div>
            <div className="rounded-md bg-[#D3F36B]/40 border border-[#0E1F1A]/10 px-2.5 py-1.5">
              <dt className="text-[10px] font-semibold text-[#5A6B7D]">Net proceeds</dt>
              <dd className="font-mono font-bold mt-0.5">{quote ? formatCurrency(quote.netProceeds) : '…'}</dd>
            </div>
            <div className="rounded-md bg-[#f7faf6] border border-[#0E1F1A]/8 px-2.5 py-1.5">
              <dt className="text-[10px] font-semibold text-[#5A6B7D]">Tenor</dt>
              <dd className="font-bold mt-0.5">{quote ? `${quote.tenorDays} days` : '…'}</dd>
            </div>
            <div className="rounded-md bg-[#f7faf6] border border-[#0E1F1A]/8 px-2.5 py-1.5">
              <dt className="text-[10px] font-semibold text-[#5A6B7D]">Due date</dt>
              <dd className="font-bold mt-0.5">{confirmOpt?.dueDate ? formatDate(confirmOpt.dueDate) : '—'}</dd>
            </div>
          </dl>
          <p className="text-[11px] text-[#5A6B7D] leading-relaxed">
            Face value is the gross invoice. Net proceeds is the amount payable to you after the discount and your fee share. {quote?.pricingBasis || 'The discount follows tenor and the active programme band.'}
            {quote && quote.withinBand === false ? ' This tenor or rate sits outside the programme band.' : ''}
          </p>
        </div>
      </ConfirmationModal>

      <ConfirmationModal
        open={!!declineId}
        size="sm"
        title="Decline opt-in?"
        description="Optional reason — buyer will be notified by email."
        confirmLabel="Decline"
        confirmingLabel="Declining…"
        busy={!!declineId && busyId === declineId}
        cancelLabel="Cancel"
        variant="destructive"
        onCancel={() => { setDeclineId(null); setReason(''); }}
        onConfirm={() => void decline()}
      >
        <textarea
          className="field-input text-xs min-h-[64px]"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Optional feedback"
        />
      </ConfirmationModal>

      <ConfirmationModal
        open={!!offerModal}
        size="sm"
        title={offerModal?.accept ? 'Accept SPV offer?' : 'Decline SPV offer?'}
        description={
          offerModal?.accept
            ? 'Accepting is binding and may open buyer consent. Enter the OTP sent to your email.'
            : 'The SPV will be notified that you declined this purchase offer.'
        }
        confirmLabel={offerModal?.accept ? 'Accept offer' : 'Decline offer'}
        confirmingLabel={offerModal?.accept ? 'Confirming OTP…' : 'Declining…'}
        cancelLabel="Cancel"
        busy={offerBusy}
        onCancel={() => { setOfferModal(null); setOfferOtp(''); setOfferOtpHint(null); }}
        onConfirm={() => void handleOfferResponse()}
        sticky={offerModal?.accept ? (
          <div className="space-y-1.5 text-left">
            <div className="flex items-center justify-between">
              <label className="block text-[11px] font-semibold text-[#0E1F1A]">OTP</label>
              <button type="button" className="text-[11px] font-bold underline" onClick={() => offerModal && void requestOfferOtp(offerModal.offerId)}>
                Resend OTP
              </button>
            </div>
            <input
              className="field-input font-mono tracking-widest text-xs"
              value={offerOtp}
              onChange={(e) => setOfferOtp(e.target.value)}
              placeholder="Enter code"
              autoComplete="one-time-code"
            />
            {offerOtpHint && <p className="text-[11px] font-mono text-[#5A6B7D]">Demo hint: {offerOtpHint}</p>}
          </div>
        ) : undefined}
      />
    </div>
  );
}
