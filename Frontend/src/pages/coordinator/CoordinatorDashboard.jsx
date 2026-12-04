import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Briefcase,
  Users,
  Plus,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { coordinatorApi } from '../../api/coordinator.api';
import { DRIVE_STATUS_LABELS } from '../../lib/enums';
import DriveFormModal from '../../components/coordinator/DriveFormModal';
import ComingSoonCard from '../../components/common/ComingSoonCard';

const DRIVE_BADGE = {
  active:
    'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30',
  planned:
    'bg-[#FDF6E2] text-[#D97706] border border-[#F8E2A5] dark:bg-[#F59E0B]/10 dark:text-[#F59E0B] dark:border-[#F59E0B]/20',
  completed:
    'bg-[#F4F3F1] text-[#5C544E] border border-[#E5E3DF] dark:bg-white/10 dark:text-zinc-300 dark:border-white/10',
  cancelled:
    'bg-rose-50 text-[#B91C1C] border border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20',
};

export default function CoordinatorDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [driveModalOpen, setDriveModalOpen] = useState(false);

  const { data: drivesRes } = useQuery({
    queryKey: ['coordinator-drives'],
    queryFn: () => coordinatorApi.getPlacementDrives({ limit: 20 }),
  });

  const { data: studentsRes } = useQuery({
    queryKey: ['coordinator-students'],
    queryFn: () => coordinatorApi.getCohortStudents({ limit: 50 }),
  });

  const drives = Array.isArray(drivesRes?.data)
    ? drivesRes.data
    : Array.isArray(drivesRes)
      ? drivesRes
      : [];

  const students = Array.isArray(studentsRes?.data)
    ? studentsRes.data
    : Array.isArray(studentsRes)
      ? studentsRes
      : [];

  const createDriveMutation = useMutation({
    mutationFn: coordinatorApi.createPlacementDrive,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coordinator-drives'] });
      setDriveModalOpen(false);
    },
  });

  const activeDrivesCount = drives.filter((d) => d.status === 'active' || d.status === 'planned').length;
  const verifiedStudentsCount = students.filter((s) => s.verified || s.isVerified).length;

  const kpis = [
    {
      label: 'ACTIVE & PLANNED DRIVES',
      value: activeDrivesCount,
      sub: `${drives.length} total drives`,
      icon: Briefcase,
    },
    {
      label: 'COHORT STUDENTS',
      value: studentsRes?.meta?.total ?? students.length,
      sub: `${verifiedStudentsCount} verified`,
      icon: Users,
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
            Monitor campus placement drives and student verification status.
          </p>
        </div>
        <button
          onClick={() => setDriveModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 transition-colors shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Drive
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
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

      {/* Drives + Deferred Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1C1510] dark:text-white">
              Recent Placement Drives
            </h2>
            <button
              onClick={() => navigate('/coordinator/drives')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] dark:text-[#22C55E] hover:underline cursor-pointer"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {drives.length === 0 ? (
            <p className="text-sm text-[#5C544E] dark:text-zinc-400">No placement drives scheduled yet.</p>
          ) : (
            <div className="divide-y divide-[#E5E1D8]/60 dark:divide-white/10">
              {drives.slice(0, 5).map((drive) => {
                const statusKey = String(drive.status || 'planned').toLowerCase();
                return (
                  <div key={drive._id || drive.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#1C1510] dark:text-white">{drive.title}</p>
                      <p className="text-xs text-[#5C544E] dark:text-zinc-400">
                        {drive.institution || drive.companyName || 'Campus Drive'}
                      </p>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${DRIVE_BADGE[statusKey] || DRIVE_BADGE.planned}`}>
                      {DRIVE_STATUS_LABELS[statusKey] || drive.status}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-4">
          <ComingSoonCard
            title="Cohort Analytics & Broadcasts"
            description="Coordinator-level cohort analytics and broadcast alerts are coming soon once backend endpoints are mounted."
          />
          <button
            onClick={() => navigate('/coordinator/students')}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] text-sm font-semibold text-[#1C1510] dark:text-white hover:bg-[#FAF6F0] dark:hover:bg-white/5 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E]" />
              Manage Student Verification & Status
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <DriveFormModal
        open={driveModalOpen}
        onClose={() => setDriveModalOpen(false)}
        onSubmit={(payload) => createDriveMutation.mutateAsync(payload)}
        isPending={createDriveMutation.isPending}
      />
    </div>
  );
}
