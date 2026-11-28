import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  Clock,
  Activity,
  Cpu,
  Check,
  X,
  ArrowRight,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';
import { adminApi } from '../../api/admin.api';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [toast, setToast] = useState(null);

  const { data: stats } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: adminApi.getAdminStats,
  });

  const { data: approvals = [] } = useQuery({
    queryKey: ['admin-approvals'],
    queryFn: adminApi.getPendingApprovals,
  });

  const { data: health = [] } = useQuery({
    queryKey: ['admin-health'],
    queryFn: adminApi.getSystemHealth,
  });

  const { data: logs = [] } = useQuery({
    queryKey: ['admin-logs'],
    queryFn: () => adminApi.getAuditLogs(),
  });

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const approveMutation = useMutation({
    mutationFn: adminApi.approveUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      showToast('User role approved and access granted.');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (id) => adminApi.rejectUser(id, 'Verification declined'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      showToast('Role request rejected.');
    },
  });

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
            Admin Control Center
          </h1>
          <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
            Platform governance, role approvals, AI service latency, and security audit trail.
          </p>
        </div>
        {toast && (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30">
            <CheckCircle2 className="w-4 h-4" />
            {toast}
          </div>
        )}
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C544E] dark:text-zinc-400">
              TOTAL USERS
            </span>
            <Users className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E]" />
          </div>
          <div className="text-3xl font-bold text-[#1C1510] dark:text-white mt-2">
            {stats?.totalUsers?.toLocaleString() ?? '1,428'}
          </div>
          <span className="inline-block mt-2 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30">
            {stats?.growthLabel ?? '+12% this month'}
          </span>
        </div>

        <div className="bg-amber-50/70 border border-amber-200 dark:bg-[#F59E0B]/10 dark:border-[#F59E0B]/40 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#D97706] dark:text-[#F59E0B]">
              PENDING APPROVALS
            </span>
            <Clock className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B]" />
          </div>
          <div className="text-3xl font-bold text-[#D97706] dark:text-[#F59E0B] mt-2">
            {stats?.pendingApprovals ?? approvals.length}
          </div>
          <p className="text-xs text-[#5C544E] dark:text-zinc-300 mt-2">Recruiters & Coords</p>
        </div>

        <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C544E] dark:text-zinc-400">
              ACTIVE SERVICES
            </span>
            <Activity className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E]" />
          </div>
          <div className="text-3xl font-bold text-[#1C1510] dark:text-white mt-2">
            {stats?.uptimePct ?? '99.98%'}
          </div>
          <span className="inline-flex items-center gap-1.5 mt-2 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C2410C] dark:bg-[#22C55E]" />
            All Healthy
          </span>
        </div>

        <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C544E] dark:text-zinc-400">
              AI API USAGE
            </span>
            <Cpu className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E]" />
          </div>
          <div className="text-3xl font-bold text-[#1C1510] dark:text-white mt-2">
            {stats?.aiApiUsage ?? '42.8k'}
          </div>
          <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-2">OpenRouter & Judge0</p>
        </div>
      </div>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-6">
          {/* Approval Queue */}
          <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#1C1510] dark:text-white">
                  User & Role Approval Queue
                </h2>
                <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-0.5">
                  Verify recruiter and coordinator accounts before granting portal access
                </p>
              </div>
              <button
                onClick={() => navigate('/admin/approvals')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#C2410C] dark:text-[#22C55E] hover:underline"
              >
                View All <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-[#E5E1D8]/60 dark:divide-white/10">
              {approvals.slice(0, 4).map((req) => (
                <div
                  key={req._id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-[#1C1510] dark:text-white">
                        {req.name}
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          req.status === 'verified'
                            ? 'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                            : 'bg-amber-50 text-[#D97706] border border-amber-200 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30'
                        }`}
                      >
                        {req.status === 'verified' ? 'Verified' : 'Pending'}
                      </span>
                    </div>
                    <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-0.5">
                      {req.role} @ {req.organization} · {req.email}
                    </p>
                  </div>

                  {req.status !== 'verified' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => approveMutation.mutate(req._id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-[#22C55E] dark:text-[#09090B] dark:hover:bg-[#16A34A] transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        onClick={() => rejectMutation.mutate(req._id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-50 text-[#B91C1C] border border-rose-200 hover:bg-rose-100 dark:bg-[#F43F5E]/10 dark:text-[#F43F5E] dark:border-[#F43F5E]/30 dark:hover:bg-[#F43F5E]/20 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* System Health 2x2 */}
          <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1C1510] dark:text-white">
                System Health & API Latency
              </h2>
              <button
                onClick={() => navigate('/admin/health')}
                className="text-xs font-medium text-[#C2410C] dark:text-[#22C55E] hover:underline"
              >
                Diagnostics
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {health.map((svc) => (
                <div
                  key={svc.id}
                  className="p-4 rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-[#FAF6F0]/60 dark:bg-[#16161A] flex items-center justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#1C1510] dark:text-white">
                      {svc.name}
                    </p>
                    <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-0.5">
                      {svc.metric} · {svc.uptime}
                    </p>
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#C2410C] dark:bg-[#22C55E] animate-pulse shrink-0" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-5 space-y-6">
          {/* Role Distribution */}
          <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#1C1510] dark:text-white">
              User Role Distribution
            </h2>
            <div className="space-y-3.5">
              {(stats?.distribution || []).map((item) => (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#1C1510] dark:text-zinc-200">
                      {item.label}
                    </span>
                    <span className="text-[#5C544E] dark:text-zinc-400">
                      {item.count} ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#FAF6F0] dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#C2410C] to-[#EA580C] dark:from-[#22C55E] dark:to-[#10B981]"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Audit Logs */}
          <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1C1510] dark:text-white">
                Recent Audit Logs
              </h2>
              <button
                onClick={() => navigate('/admin/logs')}
                className="text-xs font-medium text-[#C2410C] dark:text-[#22C55E] hover:underline"
              >
                Full Trail
              </button>
            </div>
            <div className="space-y-3">
              {logs.slice(0, 4).map((log) => (
                <div
                  key={log._id}
                  className="p-3 rounded-xl border border-[#E5E1D8]/80 dark:border-white/10 flex items-start gap-2.5"
                >
                  <ShieldAlert
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      log.severity === 'warning'
                        ? 'text-[#D97706] dark:text-[#F59E0B]'
                        : log.severity === 'danger'
                        ? 'text-[#B91C1C] dark:text-[#F43F5E]'
                        : 'text-[#C2410C] dark:text-[#22C55E]'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#1C1510] dark:text-white">
                      {log.action}
                    </p>
                    <p className="text-[11px] text-[#5C544E] dark:text-zinc-400 mt-0.5 truncate">
                      {log.actor} · {log.target}
                    </p>
                  </div>
                  <span className="text-[11px] text-[#5C544E] dark:text-zinc-500 shrink-0">
                    {log.timestamp}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
