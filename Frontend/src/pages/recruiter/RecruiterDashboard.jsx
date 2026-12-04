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
} from 'lucide-react';
import { recruiterApi } from '../../api/recruiter.api';
import StatusPill from '../../components/recruiter/StatusPill';
import JobFormModal from '../../components/recruiter/JobFormModal';
import ComingSoonCard from '../../components/common/ComingSoonCard';

export default function RecruiterDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [jobModalOpen, setJobModalOpen] = useState(false);

  const { data: jobsRes } = useQuery({
    queryKey: ['recruiter-jobs'],
    queryFn: () => recruiterApi.getRecruiterJobs({ limit: 50 }),
  });

  const { data: applicantsRes } = useQuery({
    queryKey: ['recruiter-applicants', 'all'],
    queryFn: () => recruiterApi.getJobApplicants('all', { limit: 50 }),
  });

  const jobs = Array.isArray(jobsRes?.data)
    ? jobsRes.data
    : Array.isArray(jobsRes?.jobs)
      ? jobsRes.jobs
      : Array.isArray(jobsRes)
        ? jobsRes
        : [];

  const applicants = Array.isArray(applicantsRes?.data)
    ? applicantsRes.data
    : Array.isArray(applicantsRes?.applications)
      ? applicantsRes.applications
      : Array.isArray(applicantsRes)
        ? applicantsRes
        : [];

  const createJobMutation = useMutation({
    mutationFn: recruiterApi.createJob,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruiter-jobs'] });
      setJobModalOpen(false);
    },
  });

  const activePostings = jobs.filter((j) => j.status === 'published').length;
  const totalApplied = applicantsRes?.meta?.total ?? applicants.length;
  const toReview = applicants.filter((a) => a.status === 'under_review' || a.status === 'applied').length;
  const hired = applicants.filter((a) => a.status === 'selected' || a.status === 'hired').length;

  const kpis = [
    { label: 'ACTIVE POSTINGS', value: activePostings, sub: 'Published roles', icon: Briefcase },
    { label: 'TOTAL APPLICANTS', value: totalApplied, sub: 'Across all roles', icon: Users },
    { label: 'TO REVIEW', value: toReview, sub: 'Pending screening', icon: Clock },
    { label: 'SELECTED', value: hired, sub: 'Offers / selected', icon: Award },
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
            Manage open roles and review incoming student applications.
          </p>
        </div>
        <button
          onClick={() => setJobModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 transition-colors shrink-0 cursor-pointer"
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1C1510] dark:text-white">
              Recent Job Postings
            </h2>
            <button
              onClick={() => navigate('/recruiter/jobs')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] dark:text-[#22C55E] hover:underline cursor-pointer"
            >
              Manage Jobs <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {jobs.length === 0 ? (
            <p className="text-sm text-[#5C544E] dark:text-zinc-400">No job postings created yet.</p>
          ) : (
            <div className="divide-y divide-[#E5E1D8]/60 dark:divide-white/10">
              {jobs.slice(0, 5).map((job) => (
                <div key={job._id || job.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#1C1510] dark:text-white">{job.title}</p>
                    <p className="text-xs text-[#5C544E] dark:text-zinc-400">
                      {job.location || 'Remote'} · {job.jobType?.replace(/_/g, ' ') || 'Full-time'}
                    </p>
                  </div>
                  <StatusPill status={job.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <ComingSoonCard
            title="Interview Scheduling"
            description="Recruiter interview scheduling and offer tracking are coming soon — awaiting backend interview endpoints."
          />
        </div>
      </div>

      <JobFormModal
        open={jobModalOpen}
        onClose={() => setJobModalOpen(false)}
        onSubmit={(payload) => createJobMutation.mutateAsync(payload)}
        isPending={createJobMutation.isPending}
      />
    </div>
  );
}
