import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, ShieldAlert } from 'lucide-react';
import { adminApi } from '../../api/admin.api';

export default function AuditLogsPage() {
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('all');

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['admin-logs', severity, search],
    queryFn: () => adminApi.getAuditLogs({ severity, search }),
  });

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
          Security & Audit Logs
        </h1>
        <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
          Immutable log of role changes, approvals, and critical platform events.
        </p>
      </div>

      <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#5C544E] dark:text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search logs by action, actor, or target..."
            className="w-full pl-10 pr-4 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15"
          />
        </div>
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          className="px-3.5 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white"
        >
          <option value="all">All Severities</option>
          <option value="info">Info</option>
          <option value="warning">Warning</option>
          <option value="danger">Critical</option>
        </select>
      </div>

      <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl divide-y divide-[#E5E1D8]/60 dark:divide-white/10">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#5C544E] dark:text-zinc-400">
            Loading audit trail...
          </div>
        ) : (
          logs.map((log) => (
            <div key={log._id} className="p-5 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <ShieldAlert
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    log.severity === 'warning'
                      ? 'text-[#D97706] dark:text-[#F59E0B]'
                      : log.severity === 'danger'
                      ? 'text-[#B91C1C] dark:text-[#F43F5E]'
                      : 'text-[#C2410C] dark:text-[#22C55E]'
                  }`}
                />
                <div>
                  <p className="text-sm font-semibold text-[#1C1510] dark:text-white">
                    {log.action}
                  </p>
                  <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-0.5">
                    Actor: {log.actor} · Target: {log.target}
                  </p>
                </div>
              </div>
              <span className="text-xs text-[#5C544E] dark:text-zinc-400 shrink-0">
                {log.timestamp}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
