import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/hooks/usePlatformData';
import { api } from '@/lib/apiClient';
import PageHeader from '@/components/layout/PageHeader';
import { formatCurrency, formatDate } from '@/lib/utils';
import { toast } from 'sonner';

export default function WalletPage() {
  const { user } = useAuth();
  const { wallet, walletTxs, invoices, refetchAll } = useData();
  const qc = useQueryClient();
  const [amount, setAmount] = useState('20');
  const [reference, setReference] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [held, setHeld] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stkPhone, setStkPhone] = useState('');
  const [stkAmount, setStkAmount] = useState('20');
  const [stkBusy, setStkBusy] = useState(false);
  const [stkDepositId, setStkDepositId] = useState<string | null>(null);
  const [wdPhone, setWdPhone] = useState('');
  const [wdAmount, setWdAmount] = useState('20');
  const [wdBusy, setWdBusy] = useState(false);
  const [wdId, setWdId] = useState<string | null>(null);
  const [wdOtp, setWdOtp] = useState('');
  const [wdPreview, setWdPreview] = useState<{ feeAmount: string; netAmount: string; amount: string; destinationDescription: string } | null>(null);
  const ledger = useQuery({
    queryKey: ['wallet-page'],
    queryFn: async () => {
      try {
        const { data } = await api.get('/wallets/me');
        setHeld(false);
        return data as { wallet: { balance: string; currency?: string }; transactions: any[] };
      } catch (err: any) {
        if (err?.response?.status === 403) setHeld(true);
        throw err;
      }
    },
    retry: false,
  });

  const pspQ = useQuery({
    queryKey: ['settlement-my-wallet'],
    queryFn: async () => (await api.get('/settlement/my-wallet')).data as {
      local: { balance: number; currency: string } | null;
      psp: {
        status: string;
        walletId: string | null;
        balance: number | null;
        hasAccountKey: boolean;
      } | null;
      simplyPay: { mode: string; configured: boolean; baseUrl: string | null };
    },
  });

  const act = async (kind: 'deposit' | 'withdraw') => {
    const n = Number(amount);
    if (!n || n <= 0) {
      toast.error('Enter a positive amount');
      return;
    }
    setBusy(true);
    try {
      await api.post(`/wallets/me/${kind}`, { amount: n, description: reference || undefined });
      toast.success(kind === 'deposit' ? 'Simulated deposit recorded (not M-Pesa)' : 'Simulated withdrawal recorded (not M-Pesa)');
      qc.invalidateQueries({ queryKey: ['wallet'] });
      qc.invalidateQueries({ queryKey: ['wallet-page'] });
      refetchAll();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Wallet operation failed');
    } finally {
      setBusy(false);
    }
  };

  const linked = pspQ.data?.psp?.status === 'linked' && Boolean(pspQ.data?.psp?.walletId);

  const startStk = async () => {
    const n = Number(stkAmount);
    if (!stkPhone.trim() || stkPhone.replace(/\D/g, '').length < 9) {
      toast.error('Enter an M-Pesa phone (e.g. 2547XXXXXXXX)');
      return;
    }
    if (!n || n <= 0) {
      toast.error('Enter a positive STK amount');
      return;
    }
    setStkBusy(true);
    try {
      const { data } = await api.post('/wallets/me/deposits/stk', {
        phoneNumber: stkPhone.trim(),
        amount: n,
      });
      if (data?.simulated) {
        toast.message('STK was simulated — wallet not fully linked to live SMPLY');
      } else {
        toast.success('STK push sent — approve on the phone');
      }
      setStkDepositId(data?.id || null);
      qc.invalidateQueries({ queryKey: ['settlement-my-wallet'] });
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'STK deposit failed');
    } finally {
      setStkBusy(false);
    }
  };

  const refreshStk = async () => {
    if (!stkDepositId) return;
    setStkBusy(true);
    try {
      const { data } = await api.get(`/wallets/me/deposits/stk/${stkDepositId}`);
      toast.message(`STK status: ${data?.status || 'unknown'}`);
      qc.invalidateQueries({ queryKey: ['settlement-my-wallet'] });
      refetchAll();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not refresh STK status');
    } finally {
      setStkBusy(false);
    }
  };

  const startWithdraw = async () => {
    const n = Number(wdAmount);
    if (!wdPhone.trim() || wdPhone.replace(/\D/g, '').length < 9) {
      toast.error('Enter an M-Pesa phone (e.g. 2547XXXXXXXX)');
      return;
    }
    if (!n || n < 10) {
      toast.error('Enter at least KES 10 (SMPLY M-Pesa minimum after fees)');
      return;
    }
    setWdBusy(true);
    try {
      const { data } = await api.post('/wallets/me/withdrawals', {
        phoneNumber: wdPhone.trim(),
        amount: n,
      });
      setWdId(data?.id || null);
      setWdPreview({
        feeAmount: String(data?.feeAmount || '0'),
        netAmount: String(data?.netAmount || '0'),
        amount: String(data?.amount || n),
        destinationDescription: String(data?.destinationDescription || ''),
      });
      toast.success('Withdrawal pending — enter the OTP emailed to the SMPLY account owner');
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Withdrawal failed');
    } finally {
      setWdBusy(false);
    }
  };

  const confirmWithdraw = async () => {
    if (!wdId || !wdOtp.trim()) {
      toast.error('Enter the OTP from email');
      return;
    }
    setWdBusy(true);
    try {
      const { data } = await api.post(`/wallets/me/withdrawals/${wdId}/confirm-otp`, { code: wdOtp.trim() });
      if (data?.status === 'settled') {
        toast.success(`M-Pesa payout settled · net ${data.netAmount} KES`);
      } else {
        toast.message(`Withdrawal status: ${data?.status || 'unknown'}`);
      }
      setWdOtp('');
      setWdId(null);
      setWdPreview(null);
      qc.invalidateQueries({ queryKey: ['settlement-my-wallet'] });
      refetchAll();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'OTP confirm failed');
    } finally {
      setWdBusy(false);
    }
  };

  return (
    <div className="portal-page animate-fade-in">
      <PageHeader
        title="Wallet & settlement"
        subtitle={`${user?.organisationName || 'Organisation'} · local ledger + SMPLY Pay link status`}
      />

      {pspQ.data && (
        <section className="portal-section mb-4">
          <header className="portal-section__head">
            <div>
              <h2 className="portal-section__title">SMPLY Pay</h2>
              <p className="portal-section__desc">
                Mode <span className="font-mono">{pspQ.data.simplyPay.mode}</span>
                {pspQ.data.simplyPay.configured ? ' · partner key configured' : ' · not configured (local only)'}
              </p>
            </div>
          </header>
          <div className="px-3 pb-3 grid gap-2 sm:grid-cols-3 text-xs">
            <div>
              <p className="text-[10px] font-semibold text-[#5A6B7D] uppercase tracking-wide">Link status</p>
              <p className="font-bold text-[#0E1F1A] mt-0.5">{pspQ.data.psp?.status || 'unlinked'}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-[#5A6B7D] uppercase tracking-wide">SMPLY wallet</p>
              <p className="font-mono text-[11px] mt-0.5 break-anywhere">{pspQ.data.psp?.walletId || '—'}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-[#5A6B7D] uppercase tracking-wide">SMPLY KES balance</p>
              <p className="font-mono font-bold mt-0.5">
                {pspQ.data.psp?.balance != null
                  ? formatCurrency(pspQ.data.psp.balance)
                  : '—'}
              </p>
            </div>
          </div>
          <p className="text-[10px] text-[#5A6B7D] px-3 pb-3">
            Admin links org wallets under Integrations. Fund the <strong>SPV</strong> wallet for live disbursements.
            Local Deposit / Withdraw below are <strong>simulated ledger only</strong> — real cash uses STK deposit / M-Pesa withdraw.
          </p>
          {linked ? (
            <div className="mx-3 mb-3 space-y-3">
              <div className="p-3 rounded-lg border border-[#0E1F1A]/12 bg-[#F7FAF6] space-y-2">
                <p className="text-xs font-bold text-[#0E1F1A]">Live M-Pesa STK deposit</p>
                <p className="text-[10px] text-[#5A6B7D]">
                  Pushes an STK prompt to your phone. Money lands in this org&apos;s SMPLY wallet (not the simulated balance below).
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    className="field-input !min-h-[36px] !py-1.5 font-mono"
                    placeholder="2547XXXXXXXX"
                    value={stkPhone}
                    onChange={(e) => setStkPhone(e.target.value)}
                  />
                  <input
                    type="number"
                    className="field-input !min-h-[36px] !py-1.5 font-mono"
                    placeholder="Amount KES"
                    value={stkAmount}
                    onChange={(e) => setStkAmount(e.target.value)}
                  />
                  <button
                    type="button"
                    disabled={stkBusy}
                    onClick={startStk}
                    className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#1A3A2E] text-white text-xs font-bold hover:bg-[#0E1F1A] disabled:opacity-50"
                  >
                    Send STK {stkAmount || '…'}
                  </button>
                </div>
                {stkDepositId && (
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[10px] font-mono text-[#5A6B7D]">deposit {stkDepositId}</p>
                    <button type="button" className="btn-secondary !py-1 !min-h-0 text-[10px]" disabled={stkBusy} onClick={refreshStk}>
                      Refresh status
                    </button>
                  </div>
                )}
              </div>

              <div className="p-3 rounded-lg border border-[#0E1F1A]/12 bg-[#FFF8F0] space-y-2">
                <p className="text-xs font-bold text-[#0E1F1A]">Live M-Pesa withdraw</p>
                <p className="text-[10px] text-[#5A6B7D]">
                  Pays out from the SMPLY KES balance to an M-Pesa phone. SMPLY emails an OTP to the wallet account owner — enter it here to settle.
                  Fee comes out of the amount (min ~KES 10 after fees).
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    className="field-input !min-h-[36px] !py-1.5 font-mono"
                    placeholder="2547XXXXXXXX"
                    value={wdPhone}
                    onChange={(e) => setWdPhone(e.target.value)}
                  />
                  <input
                    type="number"
                    className="field-input !min-h-[36px] !py-1.5 font-mono"
                    placeholder="Amount KES"
                    value={wdAmount}
                    onChange={(e) => setWdAmount(e.target.value)}
                  />
                  <button
                    type="button"
                    disabled={wdBusy}
                    onClick={startWithdraw}
                    className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#8B4513] text-white text-xs font-bold hover:bg-[#6B3410] disabled:opacity-50"
                  >
                    Withdraw {wdAmount || '…'}
                  </button>
                </div>
                {wdPreview && (
                  <p className="text-[10px] text-[#5A6B7D]">
                    {wdPreview.destinationDescription} · gross {wdPreview.amount} · fee {wdPreview.feeAmount} · net to phone {wdPreview.netAmount}
                  </p>
                )}
                {wdId && (
                  <div className="grid gap-2 sm:grid-cols-3 items-end">
                    <input
                      className="field-input !min-h-[36px] !py-1.5 font-mono sm:col-span-2"
                      placeholder="OTP from email"
                      value={wdOtp}
                      onChange={(e) => setWdOtp(e.target.value)}
                    />
                    <button
                      type="button"
                      disabled={wdBusy}
                      onClick={confirmWithdraw}
                      className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#0E1F1A] text-white text-xs font-bold hover:bg-[#1A3A2E] disabled:opacity-50"
                    >
                      Confirm OTP
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <p className="text-[10px] text-amber-800 px-3 pb-3">
              Wallet must show <strong>linked</strong> before live STK / withdraw works. Ask Admin → Integrations → Link wallet for this org
              (SPV link currently fails if the SMPLY account email already exists — need account keys from Sule).
            </p>
          )}
        </section>
      )}

      <div className="portal-callout">
        {held
          ? 'Simulated deposit/withdraw is off in this environment. Live cash moves via SMPLY Pay once wallets are linked and funded.'
          : 'Balances below include a simulated local ledger for ops visibility. Live cash moves via SMPLY Pay STK / transfers when the wallet is linked.'}
      </div>

      <div className="portal-grid-2">
        <section className="portal-section">
          <header className="portal-section__head">
            <div>
              <h2 className="portal-section__title">Balance</h2>
              <p className="portal-section__desc">{wallet?.currency || 'KES'}</p>
            </div>
          </header>
          <div className="portal-section__body--pad space-y-3">
            <p className="text-2xl font-mono font-bold text-[#0E1F1A] leading-none">{formatCurrency(Number(ledger.data?.wallet?.balance || wallet?.balance || 0))}</p>
            <div className="flex flex-wrap gap-2 items-end pt-2 border-t border-[#0E1F1A]/8">
              <div className="flex-1 min-w-[7rem]">
                <label className="text-[10px] font-semibold text-[#5A6B7D]">Amount</label>
                <input
                  type="number"
                  className="field-input font-mono mt-1 !min-h-[36px] !py-1.5"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
                <input
                  className="field-input mt-1 !min-h-[36px] !py-1.5"
                  placeholder="Reference"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => act('deposit')}
                className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#0E1F1A] text-white text-xs font-bold hover:bg-[#1A3A2E] disabled:opacity-50"
              >
                Deposit
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => act('withdraw')}
                className="px-3 py-1.5 min-h-[36px] rounded-lg border border-[#0E1F1A]/15 text-xs font-bold text-[#0E1F1A] hover:bg-[#f7faf6] disabled:opacity-50"
              >
                Withdraw
              </button>
            </div>
          </div>
        </section>

        <section className="portal-section">
          <header className="portal-section__head">
            <h2 className="portal-section__title">Recent transactions</h2>
          </header>
          <div className="divide-y divide-[#0E1F1A]/8 max-h-56 overflow-y-auto">
            {(walletTxs || []).length === 0 && (
              <p className="px-3 py-4 text-xs text-[#5A6B7D]">No transactions yet</p>
            )}
            {(ledger.data?.transactions || walletTxs || []).slice(0, 50).map((t: any) => (
              <div key={t.id} className="px-3 py-2 flex justify-between text-xs gap-2">
                <div className="min-w-0">
                  <p className="font-semibold capitalize text-[#0E1F1A]">{t.type}</p>
                  <p className="text-[11px] text-[#5A6B7D] truncate">{t.description || t.reference}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className={`font-mono font-bold ${t.type === 'credit' ? 'text-[#1A3A2E]' : 'text-red-600'}`}>
                    {t.type === 'credit' ? '+' : '-'}{formatCurrency(Number(t.amount))}
                  </p>
                  <p className="text-[10px] text-[#5A6B7D]">{formatDate(t.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
      {(user?.role === 'spv' || user?.role === 'admin') && (
        <form
          className="portal-section p-4 grid gap-2 md:grid-cols-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await api.post('/wallets/simulated-settlement', {
                invoiceId,
                amount: Number(amount),
                reference: reference || undefined,
              });
              toast.success('Simulated purchase payment recorded. No bank was contacted.');
              qc.invalidateQueries({ queryKey: ['wallet-page'] });
            } catch (err: any) {
              toast.error(err?.response?.data?.message || 'Could not record the simulated payment');
            } finally {
              setBusy(false);
            }
          }}
        >
          <select className="field-input" required value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)}>
            <option value="">IOU for a simulated purchase payment</option>
            {(invoices || []).map((inv: any) => (
              <option key={inv.id} value={inv.id}>{inv.iouRegistryId || inv.id}</option>
            ))}
          </select>
          <button className="btn-primary" type="submit" disabled={busy || held}>Record simulated payment</button>
        </form>
      )}
    </div>
  );
}
