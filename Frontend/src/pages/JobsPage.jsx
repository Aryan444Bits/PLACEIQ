import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Clock,
  ChevronRight,
  ChevronLeft,
  Search,
  X,
  CheckCircle2,
  Briefcase,
  Loader2,
  ShieldAlert,
  Undo2,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { cn } from '../lib/utils';
import { studentServiceApi } from '../api/student.api';
import { normalizeApiError } from '../lib/api';
import { APPLICATION_STATUS_LABELS } from '../lib/enums';
import FormError from '../components/common/FormError';

function formatJobSalary(job) {
  if (job.ctc) return job.ctc;
  const sr = job.salaryRange;
  if (!sr || (sr.min == null && sr.max == null)) return 'Competitive';
  const range =
    sr.min != null && sr.max != null ? `${sr.min}–${sr.max}` : String(sr.min ?? sr.max);
  return `${range} ${sr.currency || ''}${sr.period ? ` / ${sr.period}` : ''}`.trim();
}

function formatPostedDate(dateVal) {
  if (!dateVal) return 'Recently';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return String(dateVal);
  return d.toLocaleDateString();
}

function formatApplicationStatus(status) {
  if (!status) return 'Open';
  return APPLICATION_STATUS_LABELS[status] || status;
}

export default function JobsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [applyError, setApplyError] = useState(null);
  const [resumePrompt, setResumePrompt] = useState(false);

  const { data: jobsRes, isLoading: jobsLoading, error: jobsError } = useQuery({
    queryKey: ['student-jobs', page, search],
    queryFn: () => studentServiceApi.getJobs({ page, limit: 10, search }),
    keepPreviousData: true,
    retry: false,
  });

  const { data: applicationsRes } = useQuery({
    queryKey: ['student-applications'],
    queryFn: () => studentServiceApi.getMyApplications({ page: 1, limit: 100 }),
    retry: false,
  });

  const { data: resumeRes } = useQuery({
    queryKey: ['resume'],
    queryFn: async () => {
      const data = await studentServiceApi.getResume();
      return data?.resume ?? data ?? null;
    },
    retry: false,
  });

  const { data: parsedResumeRes } = useQuery({
    queryKey: ['parsed-resume'],
    queryFn: () => studentServiceApi.getParsedResume(),
    enabled: Boolean(resumeRes),
    retry: false,
  });

  const isUnverifiedError =
    jobsError?.response?.status === 403 &&
    jobsError?.response?.data?.error?.code === 'STUDENT_PROFILE_UNVERIFIED';

  const rawJobs = Array.isArray(jobsRes?.data)
    ? jobsRes.data
    : Array.isArray(jobsRes?.jobs)
      ? jobsRes.jobs
      : Array.isArray(jobsRes)
        ? jobsRes
        : [];
  const meta = jobsRes?.meta || null;

  const rawApplications = Array.isArray(applicationsRes?.data)
    ? applicationsRes.data
    : Array.isArray(applicationsRes?.applications)
      ? applicationsRes.applications
      : Array.isArray(applicationsRes)
        ? applicationsRes
        : [];

  const applicationByJobId = useMemo(() => {
    const map = new Map();
    for (const app of rawApplications) {
      const jId =
        typeof app.jobId === 'object'
          ? app.jobId?._id || app.jobId?.id
          : app.jobId || app.job?._id || app.job?.id;
      if (jId) map.set(String(jId), app);
    }
    return map;
  }, [rawApplications]);

  const jobs = useMemo(() => {
    return rawJobs.map((job) => {
      const id = String(job._id || job.id);
      const app = applicationByJobId.get(id);
      const rawAppStatus = app?.status || job.applicationStatus || null;
      const applicationId = app?._id || app?.id || null;
      const companyName =
        job.companyId?.name || job.company?.name || job.companyName || 'Company';
      return {
        ...job,
        id,
        applicationId,
        companyName,
        rawAppStatus,
        displayStatus: rawAppStatus ? formatApplicationStatus(rawAppStatus) : 'Open',
        ctcLabel: formatJobSalary(job),
        postedLabel: formatPostedDate(job.createdAt || job.postedAt || job.posted),
        skills: job.requiredSkills || job.skills || [],
        typeLabel: job.jobType ? job.jobType.replace(/_/g, ' ') : job.type || 'Full-time',
        logoChar: companyName.charAt(0).toUpperCase() || 'J',
      };
    });
  }, [rawJobs, applicationByJobId]);

  const selectedJob = useMemo(
    () => jobs.find((j) => j.id === selectedJobId) || null,
    [jobs, selectedJobId]
  );

  const confirmedResumeId =
    (resumeRes?.confirmedAt || parsedResumeRes?.confirmedAt)
      ? resumeRes?._id || resumeRes?.id || parsedResumeRes?.resumeId || null
      : null;

  const applyMutation = useMutation({
    mutationFn: ({ jobId, resumeId }) => studentServiceApi.applyToJob(jobId, { resumeId }),
    onSuccess: () => {
      setApplyError(null);
      setResumePrompt(false);
      qc.invalidateQueries({ queryKey: ['student-jobs'] });
      qc.invalidateQueries({ queryKey: ['student-applications'] });
    },
    onError: (err) => setApplyError(err.normalized || normalizeApiError(err)),
  });

  const withdrawMutation = useMutation({
    mutationFn: (applicationId) => studentServiceApi.withdrawApplication(applicationId),
    onSuccess: () => {
      setApplyError(null);
      qc.invalidateQueries({ queryKey: ['student-jobs'] });
      qc.invalidateQueries({ queryKey: ['student-applications'] });
    },
    onError: (err) => setApplyError(err.normalized || normalizeApiError(err)),
  });

  const handleApplyClick = (jobId) => {
    if (!confirmedResumeId) {
      setResumePrompt(true);
      setApplyError(null);
      return;
    }
    setResumePrompt(false);
    applyMutation.mutate({ jobId, resumeId: confirmedResumeId });
  };

  const appliedCount = rawApplications.filter((a) => a.status !== 'withdrawn').length;
  const shortlistedCount = rawApplications.filter((a) => a.status === 'shortlisted').length;
  const totalOpen = meta?.total ?? jobs.length;
  const totalPages = meta?.totalPages ?? 1;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header & Search */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">Jobs</h2>
          <p className="text-sm text-[#5C544E] dark:text-slate-400 mt-1">
            Discover campus placement openings, internships, and full-time roles.
          </p>
        </div>
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/10 dark:text-[#22C55E] dark:border-transparent font-mono">
          {totalOpen} open positions
        </span>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5C544E] pointer-events-none" />
        <input
          type="text"
          placeholder="Search jobs or companies..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="w-full rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] pl-10 pr-4 py-2.5 text-sm text-[#1C1510] dark:text-white placeholder:text-[#5C544E]/70 focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15 shadow-sm transition"
        />
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {[
          { label: 'Applied', value: String(appliedCount) },
          { label: 'Shortlisted', value: String(shortlistedCount) },
          { label: 'Eligible', value: String(totalOpen) },
        ].map(({ label, value }) => (
          <div
            key={label}
            className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-5 text-center space-y-1 shadow-sm"
          >
            <p className="text-3xl font-bold tracking-tight text-[#1C1510] dark:text-white font-mono">
              {value}
            </p>
            <p className="text-sm font-medium text-[#5C544E] dark:text-slate-400">{label}</p>
          </div>
        ))}
      </div>

      {jobsError && !isUnverifiedError && (
        <FormError error={jobsError.normalized || normalizeApiError(jobsError)} />
      )}

      {/* Job Detail Panel */}
      {selectedJob && (
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl shrink-0 flex items-center justify-center font-bold text-base bg-[#C2410C] text-white dark:bg-white/10">
                {selectedJob.logoChar}
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#1C1510] dark:text-white">
                  {selectedJob.title}
                </h3>
                <p className="text-xs text-[#5C544E] dark:text-zinc-400 capitalize">
                  {selectedJob.companyName} · {selectedJob.location || 'Remote'} ·{' '}
                  {selectedJob.typeLabel} · {selectedJob.ctcLabel}
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                setSelectedJobId(null);
                setApplyError(null);
                setResumePrompt(false);
              }}
              className="p-1.5 rounded-lg text-[#5C544E] hover:bg-[#FAF6F0] dark:text-zinc-400 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-sm text-[#1C1510] dark:text-zinc-200">{selectedJob.description}</p>

          {selectedJob.skills.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {selectedJob.skills.map((sk) => (
                <span
                  key={sk}
                  className="px-2.5 py-1 rounded-full text-xs font-medium bg-[#FAF6F0] text-[#5C544E] border border-[#E5E1D8] dark:bg-white/5 dark:text-zinc-300 dark:border-white/10"
                >
                  {sk}
                </span>
              ))}
            </div>
          )}

          {resumePrompt && (
            <div className="rounded-xl bg-[#FEF6E9] dark:bg-[#F59E0B]/10 border border-[#F9E1B8] dark:border-[#F59E0B]/30 p-3.5 text-sm text-[#D97706] dark:text-[#F59E0B] flex flex-wrap items-center justify-between gap-2">
              <span>
                Please upload and AI-confirm your resume on your Profile before applying.
              </span>
              <Link
                to="/profile"
                className="font-semibold underline text-[#C2410C] dark:text-[#22C55E]"
              >
                Go to Profile &amp; Resume
              </Link>
            </div>
          )}

          {applyError && <FormError error={applyError} />}

          <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
            {!selectedJob.rawAppStatus || selectedJob.rawAppStatus === 'withdrawn' ? (
              <button
                onClick={() => handleApplyClick(selectedJob.id)}
                disabled={applyMutation.isPending}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 cursor-pointer disabled:opacity-50"
              >
                {applyMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Briefcase className="w-4 h-4" />
                )}
                Apply with Verified Resume
              </button>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30">
                  <CheckCircle2 className="w-4 h-4" />
                  Status: {selectedJob.displayStatus}
                </span>
                {selectedJob.applicationId &&
                  !['withdrawn', 'rejected', 'offered'].includes(selectedJob.rawAppStatus) && (
                    <button
                      type="button"
                      onClick={() => withdrawMutation.mutate(selectedJob.applicationId)}
                      disabled={withdrawMutation.isPending}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-rose-200 dark:border-rose-500/30 text-[#B91C1C] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                    >
                      {withdrawMutation.isPending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Undo2 className="w-3.5 h-3.5" />
                      )}
                      Withdraw Application
                    </button>
                  )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Job Listings Card */}
      <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] shadow-sm overflow-hidden">
        {jobsLoading ? (
          <div className="p-8 flex items-center justify-center gap-2 text-sm text-[#5C544E] dark:text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-[#C2410C]" />
            Loading jobs...
          </div>
        ) : isUnverifiedError ? (
          <div className="p-10 text-center space-y-3">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-[#FEF6E9] dark:bg-[#F59E0B]/10 flex items-center justify-center text-[#D97706] dark:text-[#F59E0B]">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-[#1C1510] dark:text-white">
              Profile Verification Pending
            </h3>
            <p className="text-sm text-[#5C544E] dark:text-slate-400 max-w-md mx-auto">
              Your student profile must be verified by your placement coordinator before you can browse and apply to campus job postings.
            </p>
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#C2410C] text-white dark:bg-white dark:text-[#09090B]"
            >
              View Profile Status
            </Link>
          </div>
        ) : jobs.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5C544E] dark:text-slate-400">
            No jobs found matching your criteria.
          </div>
        ) : (
          <div className="divide-y divide-[#E5E1D8]/60 dark:divide-white/5">
            {jobs.map((job) => (
              <div
                key={job.id}
                onClick={() => {
                  setSelectedJobId(job.id);
                  setApplyError(null);
                  setResumePrompt(false);
                }}
                className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-[#FAF6F0]/70 dark:hover:bg-white/5 transition cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl shrink-0 flex items-center justify-center font-bold text-sm shadow-2xs bg-[#C2410C] text-white dark:bg-white/10">
                    {job.logoChar}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1C1510] dark:text-white truncate">
                      {job.title}
                    </p>
                    <p className="text-xs text-[#5C544E] dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <span>{job.companyName}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {job.location || 'Remote'}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {job.postedLabel}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap',
                      job.rawAppStatus === 'shortlisted' &&
                        'bg-[#FDF6E2] text-[#D97706] border border-[#F8E2A5] dark:bg-[#22C55E]/10 dark:text-[#22C55E] dark:border-transparent',
                      job.rawAppStatus &&
                        job.rawAppStatus !== 'shortlisted' &&
                        'bg-[#F4F3F1] text-[#5C544E] border border-[#E5E3DF] dark:bg-white/10 dark:text-slate-300 dark:border-transparent',
                      !job.rawAppStatus &&
                        'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/10 dark:text-[#22C55E] dark:border-transparent'
                    )}
                  >
                    {job.displayStatus}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#5C544E]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-6 py-3.5 border-t border-[#E5E1D8]/60 dark:border-white/5 flex items-center justify-between text-xs text-[#5C544E] dark:text-slate-400">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5E1D8] dark:border-white/10 disabled:opacity-40 hover:bg-[#FAF6F0] dark:hover:bg-white/5 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5E1D8] dark:border-white/10 disabled:opacity-40 hover:bg-[#FAF6F0] dark:hover:bg-white/5 cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
