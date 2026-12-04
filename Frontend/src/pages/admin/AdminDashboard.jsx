import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Users, Building2, Code2, ArrowRight } from 'lucide-react';
import { adminApi } from '../../api/admin.api';
import ComingSoonCard from '../../components/common/ComingSoonCard';

export default function AdminDashboard() {
  const navigate = useNavigate();

  const { data: analytics } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: adminApi.getAnalytics,
  });

  const { data: usersRes } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => adminApi.getAllUsers({ limit: 50 }),
  });

  const { data: companiesRes } = useQuery({
    queryKey: ['admin-companies'],
    queryFn: () => adminApi.getCompanies({ limit: 50 }),
  });

  const users = Array.isArray(usersRes?.data)
    ? usersRes.data
    : Array.isArray(usersRes)
      ? usersRes
      : [];

  const companies = Array.isArray(companiesRes?.data)
    ? companiesRes.data
    : Array.isArray(companiesRes)
      ? companiesRes
      : [];

  const totalUsers = analytics?.totalUsers ?? usersRes?.meta?.total ?? users.length;
  const totalCompanies = analytics?.totalCompanies ?? companiesRes?.meta?.total ?? companies.length;
  const totalChallenges = analytics?.totalChallenges ?? 0;

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
          Admin Control Center
        </h1>
        <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
          Platform user management, analytics overview, and coding problem curation.
        </p>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C544E] dark:text-zinc-400">
              TOTAL USERS
            </span>
            <Users className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E]" />
          </div>
          <div className="text-3xl font-bold text-[#1C1510] dark:text-white mt-2">
            {totalUsers.toLocaleString()}
          </div>
          <button
            onClick={() => navigate('/admin/users')}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] dark:text-[#22C55E] hover:underline cursor-pointer"
          >
            Manage Users <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C544E] dark:text-zinc-400">
              COMPANIES
            </span>
            <Building2 className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E]" />
          </div>
          <div className="text-3xl font-bold text-[#1C1510] dark:text-white mt-2">
            {totalCompanies.toLocaleString()}
          </div>
          <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-2">Registered partners</p>
        </div>

        <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C544E] dark:text-zinc-400">
              CODING PROBLEMS
            </span>
            <Code2 className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E]" />
          </div>
          <div className="text-3xl font-bold text-[#1C1510] dark:text-white mt-2">
            {totalChallenges.toLocaleString()}
          </div>
          <button
            onClick={() => navigate('/admin/problems')}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] dark:text-[#22C55E] hover:underline cursor-pointer"
          >
            Open Problem Bank <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Deferred Governance Notice */}
      <ComingSoonCard
        title="Approvals, System Health & Audit Logs"
        description="Role approval queues, live service latency telemetry, audit logs, and platform settings are coming soon once backend admin governance endpoints are mounted."
      />
    </div>
  );
}
