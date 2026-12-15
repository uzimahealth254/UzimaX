import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import PageHeader from '@/components/layout/PageHeader';
import DataTable from '@/components/shared/DataTable';
import { formatDate } from '@/lib/utils';

type Row = {
  id: string;
  actorEmail: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  ipAddress: string | null;
  createdAt: string;
};

/** Finding 2.16 — portal activity for the caller's organisation only. */
export default function OrgActivityPage() {
  const [q, setQ] = useState('');
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['org-activity'],
    queryFn: async () => (await api.get('/org/activity')).data.data as Row[],
  });

  const filtered = useMemo(() => {
    if (!q) return rows;
    const needle = q.toLowerCase();
    return rows.filter((r) =>
      `${r.action} ${r.actorEmail || ''} ${r.resourceType}`.toLowerCase().includes(needle),
    );
  }, [rows, q]);

  return (
    <div className="portal-page animate-fade-in">
      <PageHeader
        title="Organisation activity"
        subtitle="Actions in your organisation — portal clicks, partner API calls (e.g. AfyaX opt-in), payments, and failed outbound webhooks. Other organisations are never shown."
      />
      <input
        className="field-input mb-3 max-w-md"
        placeholder="Search…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <section className="portal-section">
        <DataTable
          data={filtered}
          emptyMessage={isLoading ? 'Loading…' : 'No organisation activity yet'}
          getRowKey={(r) => r.id}
          columns={[
            {
              key: 'when',
              header: 'Time',
              primary: true,
              render: (r) => <span className="font-mono text-xs">{formatDate(r.createdAt)}</span>,
            },
            { key: 'actor', header: 'Actor', render: (r) => r.actorEmail || '—' },
            {
              key: 'action',
              header: 'Action',
              render: (r) => <span className="font-mono text-[11px] font-semibold">{r.action}</span>,
            },
            {
              key: 'resource',
              header: 'Resource',
              render: (r) => (
                <span className="text-[11px] text-[#5A6B7D]">
                  {r.resourceType}{r.resourceId ? ` · ${r.resourceId.slice(0, 8)}` : ''}
                </span>
              ),
            },
            {
              key: 'ip',
              header: 'IP',
              hideOnMobile: true,
              render: (r) => <span className="font-mono text-[10px]">{r.ipAddress || '—'}</span>,
            },
          ]}
        />
      </section>
    </div>
  );
}
