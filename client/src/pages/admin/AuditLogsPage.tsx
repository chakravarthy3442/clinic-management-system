import React, { useCallback, useEffect, useState } from 'react';
import { AdminLayout } from '../../components/layouts/DashboardShell';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { SearchBar } from '../../components/ui/SearchBar';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/format';

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ logs: any[] }>(
        `/settings/audit-logs?action=${encodeURIComponent(actionFilter)}`
      );
      setLogs(res.logs);
    } finally {
      setLoading(false);
    }
  }, [actionFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const columns: Column<any>[] = [
    { key: 'time', header: 'Timestamp', render: (l) => formatDateTime(l.createdAt) },
    {
      key: 'actor',
      header: 'Actor',
      render: (l) => (
        <div>
          <div className="font-semibold text-[#164B36]">{l.actorEmail || 'System'}</div>
          <div className="text-xs text-[#80664A]">{l.actorRole || '—'}</div>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (l) => (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#F8F5EC] border border-[#E5DEC9] text-[#164B36]">
          {l.action}
        </span>
      ),
    },
    { key: 'entity', header: 'Entity', render: (l) => l.entityType },
    { key: 'summary', header: 'Summary', render: (l) => l.summary },
  ];

  return (
    <AdminLayout pageTitle="Security & Compliance Audit Logs">
      <div className="space-y-4">
        <SearchBar
          value={actionFilter}
          onChange={setActionFilter}
          placeholder="Filter by action (e.g., PATIENT_CREATED, LOGIN, PAYMENT)..."
          className="max-w-md"
        />
        {loading ? <LoadingSkeleton /> : <DataTable columns={columns} data={logs} keyExtractor={(l) => l.id} />}
      </div>
    </AdminLayout>
  );
};
