import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Users, Building2, Code2, ArrowRight, Briefcase, Award, Zap } from 'lucide-react';
import { adminApi } from '../../api/admin.api';
import ComingSoonCard from '../../components/common/ComingSoonCard';

export default function AdminDashboard() {
  const navigate = useNavigate();

  const { data: analyticsRes } = useQuery({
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

  const analytics = analyticsRes?.analytics ?? analyticsRes ?? {};
  const users = Array.isArray(usersRes?.users)
    ? usersRes.users
    : Array.isArray(usersRes?.data)
      ? usersRes.data
      : Array.isArray(usersRes)
        ? usersRes
        : [];

  const companies = Array.isArray(companiesRes?.companies)
    ? companiesRes.companies
    : Array.isArray(companiesRes?.data)
      ? companiesRes.data
      : Array.isArray(companiesRes)
        ? companiesRes
        : [];

  const totalStudents = analytics?.totalStudents ?? 0;
  const totalRecruiters = analytics?.totalRecruiters ?? 0;
  const totalCoordinators = analytics?.totalCoordinators ?? 0;
  const totalUsers =
    totalStudents + totalRecruiters + totalCoordinators ||
    usersRes?.meta?.total ||
    users.length;
  const totalCompanies = companiesRes?.meta?.total ?? companies.length;
  const activeJobs = analytics?.activeJobs ?? 0;
  const totalApplications = analytics?.totalApplications ?? 0;
  const selectedStudents = analytics?.selectedStudents ?? 0;
  const placementPercentage = analytics?.placementPercentage ?? 0;
  const activeChallenges = analytics?.activeChallenges ?? 0;
  const averageInterviewScore = analytics?.averageInterviewScore ?? 0;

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
          <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-1">
            {totalStudents} Students · {totalRecruiters} Recruiters · {totalCoordinators} Coordinators
          </p>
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
              COMPANIES &amp; JOBS
            </span>
            <Building2 className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E]" />
          </div>
          <div className="text-3xl font-bold text-[#1C1510] dark:text-white mt-2">
            {totalCompanies.toLocaleString()}
          </div>
          <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-2">
            {activeJobs} active jobs · {totalApplications} applications
          </p>
        </div>

        <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C544E] dark:text-zinc-400">
              ACTIVE CHALLENGES
            </span>
            <Code2 className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E]" />
          </div>
          <div className="text-3xl font-bold text-[#1C1510] dark:text-white mt-2">
            {activeChallenges.toLocaleString()}
          </div>
          <button
            onClick={() => navigate('/admin/problems')}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] dark:text-[#22C55E] hover:underline cursor-pointer"
          >
            Open Problem Bank <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Secondary Analytics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C544E] dark:text-zinc-400">
              PLACEMENT RATE
            </span>
            <Award className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E]" />
          </div>
          <div className="text-2xl font-bold text-[#1C1510] dark:text-white mt-2 font-mono">
            {placementPercentage}%
          </div>
          <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-1">
            {selectedStudents} students selected
          </p>
        </div>

        <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C544E] dark:text-zinc-400">
              ACTIVE JOBS
            </span>
            <Briefcase className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E]" />
          </div>
          <div className="text-2xl font-bold text-[#1C1510] dark:text-white mt-2 font-mono">
            {activeJobs}
          </div>
          <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-1">
            {totalApplications} total applications
          </p>
        </div>

        <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C544E] dark:text-zinc-400">
              AVG INTERVIEW SCORE
            </span>
            <Zap className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B]" />
          </div>
          <div className="text-2xl font-bold text-[#1C1510] dark:text-white mt-2 font-mono">
            {Math.round(averageInterviewScore)}/100
          </div>
          <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-1">
            Across evaluated mock interviews
          </p>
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
