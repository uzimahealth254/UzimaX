import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/apiClient';
import { formatDate } from '@/lib/utils';
import { toast } from 'sonner';

export default function ProfileEditor() {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState('');
  const [phoneCountryCode, setPhoneCountryCode] = useState('+254');
  const [smsOptIn, setSmsOptIn] = useState(false);
  const [phoneVerifiedAt, setPhoneVerifiedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const activityQ = useQuery({
    queryKey: ['me-activity'],
    queryFn: async () => (await api.get('/me/activity')).data.data as Array<{
      id: string;
      action: string;
      resourceType: string;
      resourceId: string | null;
      ipAddress: string | null;
      createdAt: string;
    }>,
  });

  useEffect(() => {
    api.get('/auth/me').then(({ data }) => {
      setPhone(data.phone || '');
      setPhoneCountryCode(data.phoneCountryCode || '+254');
      setSmsOptIn(!!data.smsOptIn);
      setPhoneVerifiedAt(data.phoneVerifiedAt || null);
    }).catch(() => undefined);
  }, []);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.patch('/auth/me', { name, email });
      updateProfile({ name: data.name, email: data.email });
      if (phone.trim()) {
        await api.patch('/me/contact', { phone: phone.trim(), phoneCountryCode, smsOptIn });
      }
      toast.success('Profile saved');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-3 max-w-none">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-[#0E1F1A] mb-1">Full name</label>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            required
            className="field-input"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#0E1F1A] mb-1">Email</label>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            className="field-input"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#0E1F1A] mb-1">Phone</label>
          <div className="flex gap-2">
            <input className="field-input w-24" value={phoneCountryCode} onChange={(e) => setPhoneCountryCode(e.target.value)} />
            <input className="field-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="7XXXXXXXX" />
          </div>
          <p className="text-[11px] text-[#5A6B7D] mt-1">{phoneVerifiedAt ? 'Phone stored.' : 'SMS is stored as a preference and sends when a provider is connected.'}</p>
        </div>
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={smsOptIn} onChange={(e) => setSmsOptIn(e.target.checked)} />
          SMS notifications when a provider is connected
        </label>
      </div>
      <button
        type="submit"
        disabled={saving}
        className="min-h-[36px] px-4 py-2 rounded-lg bg-[#0E1F1A] text-white text-xs font-bold hover:bg-[#1A3A2E] disabled:opacity-50"
      >
        {saving ? 'Saving…' : 'Save changes'}
      </button>

      <section className="pt-4 mt-2 border-t border-[#0E1F1A]/10">
        <h3 className="text-xs font-bold text-[#0E1F1A] mb-1">Your activity log</h3>
        <p className="text-[11px] text-[#5A6B7D] mb-2">
          Only your own sign-ins and actions. You cannot see other users’ activity.
        </p>
        {activityQ.isLoading ? (
          <p className="text-xs text-[#5A6B7D]">Loading…</p>
        ) : !activityQ.data?.length ? (
          <p className="text-xs text-[#5A6B7D]">No activity recorded for this account yet.</p>
        ) : (
          <ul className="divide-y divide-[#0E1F1A]/8 max-h-56 overflow-y-auto rounded-lg border border-[#0E1F1A]/8 bg-[#f7faf6]">
            {activityQ.data.slice(0, 40).map((row) => (
              <li key={row.id} className="px-3 py-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0E1F1A] truncate">{row.action}</p>
                    <p className="text-[11px] text-[#5A6B7D] truncate">
                      {row.resourceType}{row.resourceId ? ` · ${row.resourceId.slice(0, 8)}` : ''}
                      {row.ipAddress ? ` · IP ${row.ipAddress}` : ''}
                    </p>
                  </div>
                  <span className="font-mono text-[10px] text-[#5A6B7D] shrink-0">{formatDate(row.createdAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </form>
  );
}
