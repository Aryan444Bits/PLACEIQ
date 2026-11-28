import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  TrendingUp,
  Briefcase,
  Users,
  Building2,
  Plus,
  Megaphone,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { coordinatorApi } from '../../api/coordinator.api';
import DriveFormModal from '../../components/coordinator/DriveFormModal';
import AlertBroadcastModal from '../../components/coordinator/AlertBroadcastModal';

const DRIVE_BADGE = {
  Ongoing:
    'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30',
  'Starting Tomorrow':
    'bg-amber-50 text-[#D97706] border border-amber-200 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30',
  Upcoming:
    'bg-[#FDF6E2] text-[#D97706] border border-[#F8E2A5] dark:bg-[#F59E0B]/10 dark:text-[#F59E0B] dark:border-[#F59E0B]/20',
  Evaluation:
    'bg-amber-50 text-[#D97706] border border-amber-200 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30',
  Completed:
    'bg-[#F4F3F1] text-[#5C544E] border border-[#E5E3DF] dark:bg-white/10 dark:text-zinc-300 dark:border-white/10',
};

export default function CoordinatorDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [alertModalOpen, setAlertModalOpen] = useState(false);

  const { data: stats } = useQuery({
    queryKey: ['coordinator-stats'],
    queryFn: coordinatorApi.getCoordinatorStats,
  });

  const { data: drives = [] } = useQuery({
    queryKey: ['coordinator-drives'],
    queryFn: () => coordinatorApi.getPlacementDrives(),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['coordinator-companies'],
    queryFn: () => coordinatorApi.getCompanies(),
  });

  const { data: analytics } = useQuery({
    queryKey: ['coordinator-analytics'],
    queryFn: coordinatorApi.getAnalyticsData,
  });

  const createDriveMutation = useMutation({
    mutationFn: coordinatorApi.createPlacementDrive,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coordinator-drives'] });
      queryClient.invalidateQueries({ queryKey: ['coordinator-stats'] });
      setDriveModalOpen(false);
    },
  });

  const broadcastMutation = useMutation({
    mutationFn: coordinatorApi.broadcastAlert,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coordinator-alerts'] });
      setAlertModalOpen(false);
    },
  });

  const kpis = [
    {
      label: 'PLACEMENT RATE',
      value: `${stats?.placementRate ?? 0}%`,
      sub: 'Class of 2026 placed',
      icon: TrendingUp,
    },
    {
      label: 'ACTIVE DRIVES',
      value: stats?.activeDrives ?? 0,
      sub: 'Ongoing & upcoming',
      icon: Briefcase,
    },
    {
      label: 'SHORTLISTED',
      value: stats?.shortlistedCount ?? 0,
      sub: 'In interview rounds',
      icon: Users,
    },
    {
      label: 'PARTNER COMPANIES',
      value: stats?.partnerCompanies ?? 0,
      sub: 'Verified recruiters',
      icon: Building2,
    },
  ];

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
            Placement Cell Overview
          </h1>
          <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
            Monitor campus placement drives, student readiness, and recruiter schedules.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => setAlertModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-[#E5E1D8] bg-white text-[#1C1510] hover:bg-[#FAF6F0] dark:bg-[#111114] dark:border-white/10 dark:text-white dark:hover:bg-white/5 transition-colors"
          >
            <Megaphone className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E]" />
            Broadcast Alert
          </button>
          <button
            onClick={() => setDriveModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Drive
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C544E] dark:text-zinc-400">
                  {kpi.label}
                </span>
                <Icon className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E]" />
              </div>
              <div className="text-3xl font-bold text-[#1C1510] dark:text-white mt-2">
                {kpi.value}
              </div>
              <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-1">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1C1510] dark:text-white">
              Active Placement Drives
            </h2>
            <button
              onClick={() => navigate('/coordinator/drives')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#C2410C] dark:text-[#22C55E] hover:underline"
            >
              All Drives <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-[#E5E1D8]/60 dark:divide-white/10">
            {drives.slice(0, 4).map((drive) => (
              <div key={drive._id} className="py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1C1510] dark:text-white truncate">
                    {drive.companyName} — {drive.title}
                  </p>
                  <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-0.5">
                    {drive.phase} · {drive.registeredCount} registered · {drive.shortlistedCount} shortlisted
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 ${
                    DRIVE_BADGE[drive.status] || DRIVE_BADGE.Completed
                  }`}
                >
                  {drive.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1C1510] dark:text-white">
              Cohort Readiness Funnel
            </h2>
            <button
              onClick={() => navigate('/coordinator/analytics')}
              className="text-xs font-medium text-[#C2410C] dark:text-[#22C55E] hover:underline"
            >
              Analytics
            </button>
          </div>
          <div className="space-y-4">
            {(analytics?.readinessFunnel || []).map((item) => (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#1C1510] dark:text-zinc-200">{item.label}</span>
                  <span className="font-semibold text-[#C2410C] dark:text-[#22C55E]">
                    {item.pct}%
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

          <div className="pt-3 border-t border-[#E5E1D8]/60 dark:border-white/10 flex items-center justify-between text-xs text-[#5C544E] dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#C2410C] dark:text-[#22C55E]" />
              {stats?.resumesAuditedPct ?? 88}% resumes audited
            </span>
            <span>Avg Mock: {stats?.avgMockInterviewScore ?? 78}%</span>
          </div>
        </div>
      </div>

      <DriveFormModal
        open={driveModalOpen}
        companies={companies}
        onClose={() => setDriveModalOpen(false)}
        onSubmit={(payload) => createDriveMutation.mutate(payload)}
        isPending={createDriveMutation.isPending}
      />

      <AlertBroadcastModal
        open={alertModalOpen}
        onClose={() => setAlertModalOpen(false)}
        onSubmit={(payload) => broadcastMutation.mutate(payload)}
        isPending={broadcastMutation.isPending}
      />
    </div>
  );
}
