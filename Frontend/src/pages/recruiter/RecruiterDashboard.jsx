import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Briefcase,
  Users,
  Clock,
  Award,
  Plus,
  ArrowRight,
  Calendar,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { recruiterApi } from '../../api/recruiter.api';
import StatusPill from '../../components/recruiter/StatusPill';
import JobFormModal from '../../components/recruiter/JobFormModal';
import CandidateDrawer from '../../components/recruiter/CandidateDrawer';
import RejectConfirmModal from '../../components/recruiter/RejectConfirmModal';

export default function RecruiterDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);

  const { data: stats } = useQuery({
    queryKey: ['recruiter-stats'],
    queryFn: recruiterApi.getRecruiterStats,
  });

  const { data: jobs = [] } = useQuery({
    queryKey: ['recruiter-jobs'],
    queryFn: recruiterApi.getRecruiterJobs,
  });

  const { data: applicants = [] } = useQuery({
    queryKey: ['recruiter-applicants', 'all'],
    queryFn: () => recruiterApi.getJobApplicants('all'),
  });

  const { data: interviews = [] } = useQuery({
    queryKey: ['recruiter-interviews'],
    queryFn: recruiterApi.getInterviews,
  });

  const createJobMutation = useMutation({
    mutationFn: recruiterApi.createJob,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruiter-jobs'] });
      queryClient.invalidateQueries({ queryKey: ['recruiter-stats'] });
      setJobModalOpen(false);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => recruiterApi.updateApplicationStatus(id, status),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['recruiter-applicants'] });
      queryClient.invalidateQueries({ queryKey: ['recruiter-stats'] });
      if (selectedCandidate?._id === variables.id) {
        setSelectedCandidate((prev) => (prev ? { ...prev, status: variables.status } : null));
      }
      setRejectTarget(null);
    },
  });

  const kpis = [
    {
      label: 'ACTIVE POSTINGS',
      value: stats?.activePostings ?? 0,
      sub: 'Published roles',
      icon: Briefcase,
    },
    {
      label: 'TOTAL APPLICANTS',
      value: stats?.totalApplied ?? 0,
      sub: 'Across all roles',
      icon: Users,
    },
    {
      label: 'TO REVIEW',
      value: stats?.toReview ?? 0,
      sub: 'Pending screening',
      icon: Clock,
      highlight: true,
    },
    {
      label: 'HIRED',
      value: stats?.hired ?? 0,
      sub: 'Offers accepted',
      icon: Award,
    },
  ];

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
            Recruiter Overview
          </h1>
          <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
            Manage open roles, screen AI-matched candidates, and schedule interviews.
          </p>
        </div>
        <button
          onClick={() => setJobModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Job Posting
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className={`p-5 rounded-2xl border transition-colors ${
                kpi.highlight
                  ? 'bg-amber-50/70 border-amber-200 dark:bg-[#F59E0B]/10 dark:border-[#F59E0B]/30'
                  : 'bg-white border-[#E5E1D8] dark:bg-[#111114] dark:border-white/10'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold tracking-wider uppercase text-[#5C544E] dark:text-zinc-400">
                  {kpi.label}
                </span>
                <Icon
                  className={`w-4 h-4 ${
                    kpi.highlight
                      ? 'text-[#D97706] dark:text-[#F59E0B]'
                      : 'text-[#C2410C] dark:text-[#22C55E]'
                  }`}
                />
              </div>
              <div
                className={`text-3xl font-bold mt-2 ${
                  kpi.highlight
                    ? 'text-[#D97706] dark:text-[#F59E0B]'
                    : 'text-[#1C1510] dark:text-white'
                }`}
              >
                {kpi.value}
              </div>
              <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-1">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Top Applicants */}
        <div className="lg:col-span-7 bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#1C1510] dark:text-white">
                Top AI-Matched Candidates
              </h2>
              <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-0.5">
                Click any candidate to inspect skill breakdown and update stage
              </p>
            </div>
            <button
              onClick={() => navigate('/recruiter/applicants')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#C2410C] dark:text-[#22C55E] hover:underline"
            >
              View Pipeline <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#E5E1D8]/60 dark:divide-white/10">
            {applicants.slice(0, 5).map((app) => (
              <div
                key={app._id}
                onClick={() => setSelectedCandidate(app)}
                className="py-3.5 flex items-center justify-between gap-4 cursor-pointer hover:bg-[#FAF6F0]/60 dark:hover:bg-white/[0.02] -mx-3 px-3 rounded-xl transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                    style={{ backgroundColor: app.student?.avatarBg || '#C2410C' }}
                  >
                    {app.student?.avatarInitials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-[#1C1510] dark:text-white truncate">
                        {app.student?.name}
                      </p>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30">
                        <Sparkles className="w-3 h-3" />
                        {app.matchScore}%
                      </span>
                    </div>
                    <p className="text-xs text-[#5C544E] dark:text-zinc-400 truncate">
                      {app.jobTitle} · {app.student?.branch} · CGPA {app.student?.cgpa}
                    </p>
                  </div>
                </div>
                <StatusPill status={app.status} />
              </div>
            ))}
          </div>
        </div>

        {/* Right: Active Jobs & Upcoming Interviews */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1C1510] dark:text-white">
                Active Job Postings
              </h2>
              <button
                onClick={() => navigate('/recruiter/jobs')}
                className="text-xs font-medium text-[#C2410C] dark:text-[#22C55E] hover:underline"
              >
                Manage All
              </button>
            </div>
            <div className="space-y-3">
              {jobs.slice(0, 3).map((job) => (
                <div
                  key={job._id}
                  className="p-3.5 rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-[#FAF6F0]/50 dark:bg-[#16161A] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1C1510] dark:text-white truncate">
                      {job.title}
                    </p>
                    <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-0.5">
                      {job.location} · {job.applicationsCount} applicants
                    </p>
                  </div>
                  <StatusPill status={job.status} />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1C1510] dark:text-white">
                Upcoming Interviews
              </h2>
              <button
                onClick={() => navigate('/recruiter/interviews')}
                className="text-xs font-medium text-[#C2410C] dark:text-[#22C55E] hover:underline"
              >
                Schedule
              </button>
            </div>
            <div className="space-y-3">
              {interviews.slice(0, 3).map((item) => (
                <div
                  key={item._id}
                  className="flex items-start justify-between gap-3 p-3 rounded-xl border border-[#E5E1D8]/80 dark:border-white/10"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Calendar className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1C1510] dark:text-white truncate">
                        {item.candidateName}
                      </p>
                      <p className="text-xs text-[#5C544E] dark:text-zinc-400">
                        {item.round} · {item.date} at {item.time}
                      </p>
                    </div>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-[#5C544E] dark:text-zinc-500 shrink-0" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <JobFormModal
        open={jobModalOpen}
        onClose={() => setJobModalOpen(false)}
        onSubmit={(payload) => createJobMutation.mutate(payload)}
        isPending={createJobMutation.isPending}
      />

      <CandidateDrawer
        candidate={selectedCandidate}
        onClose={() => setSelectedCandidate(null)}
        onStatusChange={(id, status) => statusMutation.mutate({ id, status })}
        onRequestReject={(cand) => setRejectTarget(cand)}
      />

      <RejectConfirmModal
        candidate={rejectTarget}
        onClose={() => setRejectTarget(null)}
        onConfirm={(id) => statusMutation.mutate({ id, status: 'rejected' })}
        isPending={statusMutation.isPending}
      />
    </div>
  );
}
