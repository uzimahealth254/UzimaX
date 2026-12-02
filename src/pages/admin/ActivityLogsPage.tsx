import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import PageHeader from '@/components/layout/PageHeader';
import DataTable from '@/components/shared/DataTable';
import { formatDate } from '@/lib/utils';

type AuditRow = {
  id: string;
  actorEmail: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  ipAddress: string | null;
  correlationId: string | null;
  createdAt: string;
  details: Record<string, unknown> | null;
};

export default function ActivityLogsPage() {
  const [q, setQ] = useState('');
  const [action, setAction] = useState('');
  const [selected, setSelected] = useState<AuditRow | null>(null);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['admin-audit'],
    queryFn: async () => (await api.get('/admin/audit')).data.data as AuditRow[],
  });

  const filtered = useMemo(() => rows.filter((row) => {
    if (action && !row.action.includes(action)) return false;
    if (!q) return true;
    const blob = `${row.action} ${row.actorEmail || ''} ${row.resourceType} ${row.correlationId || ''} ${row.ipAddress || ''}`.toLowerCase();
    return blob.includes(q.toLowerCase());
  }), [rows, q, action]);

  return (
    <div className="portal-page animate-fade-in">
      <PageHeader
        title="Activity logs"
        subtitle="Dedicated system audit trail — separate from payments and recent transactions. Secrets are excluded from detail views."
      />

      <div className="grid gap-2 md:grid-cols-2 mb-3">
        <input
          className="field-input"
          placeholder="Search action, email, IP, correlation…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <input
          className="field-input"
          placeholder="Filter by action (e.g. offer., wallet.)"
          value={action}
          onChange={(e) => setAction(e.target.value)}
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
        <section className="portal-section">
          <header className="portal-section__head">
            <div>
              <h2 className="portal-section__title">Events</h2>
              <p className="portal-section__desc">
                {isLoading ? 'Loading…' : `${filtered.length} event${filtered.length === 1 ? '' : 's'}`}
              </p>
            </div>
          </header>
          <DataTable
            data={filtered}
            emptyMessage="No activity yet"
            getRowKey={(r) => r.id}
            onRowClick={(r) => setSelected(r)}
            columns={[
              {
                key: 'when',
                header: 'Time',
                primary: true,
                render: (r) => <span className="font-mono text-xs">{formatDate(r.createdAt)}</span>,
              },
              {
                key: 'actor',
                header: 'Actor',
                render: (r) => <span className="text-xs">{r.actorEmail || '—'}</span>,
              },
              {
                key: 'action',
                header: 'Action',
                render: (r) => <span className="font-mono text-[11px] font-semibold">{r.action}</span>,
              },
              {
                key: 'resource',
                header: 'Resource',
                hideOnMobile: true,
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

        <section className="portal-section">
          <header className="portal-section__head">
            <div>
              <h2 className="portal-section__title">Event detail</h2>
              <p className="portal-section__desc">Select a row to inspect metadata</p>
            </div>
          </header>
          {!selected ? (
            <p className="px-3 py-6 text-xs text-[#5A6B7D]">No event selected</p>
          ) : (
            <dl className="px-3 py-3 space-y-2 text-xs">
              <div>
                <dt className="text-[10px] font-semibold text-[#5A6B7D]">Action</dt>
                <dd className="font-mono font-bold">{selected.action}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold text-[#5A6B7D]">Actor</dt>
                <dd>{selected.actorEmail || '—'}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold text-[#5A6B7D]">Resource</dt>
                <dd className="font-mono">{selected.resourceType} {selected.resourceId || ''}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold text-[#5A6B7D]">IP / correlation</dt>
                <dd className="font-mono text-[11px]">
                  {selected.ipAddress || '—'} · {selected.correlationId || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold text-[#5A6B7D]">Timestamp</dt>
                <dd>{formatDate(selected.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold text-[#5A6B7D]">Details</dt>
                <dd>
                  <pre className="mt-1 max-h-64 overflow-auto rounded-md bg-[#f7faf6] border border-[#0E1F1A]/8 p-2 text-[10px] whitespace-pre-wrap break-all">
                    {JSON.stringify(
                      Object.fromEntries(
                        Object.entries(selected.details || {})
                          .filter(([k]) => !/secret|password|token|key|otp/i.test(k)),
                      ),
                      null,
                      2,
                    )}
                  </pre>
                </dd>
              </div>
            </dl>
          )}
        </section>
      </div>
    </div>
  );
}
