import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Sparkles, ChevronRight } from 'lucide-react';
import { recruiterApi } from '../../api/recruiter.api';
import StatusPill from '../../components/recruiter/StatusPill';
import CandidateDrawer from '../../components/recruiter/CandidateDrawer';
import RejectConfirmModal from '../../components/recruiter/RejectConfirmModal';

const STAGES = [
  { value: 'all', label: 'All Stages' },
  { value: 'applied', label: 'Applied' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'selected', label: 'Selected' },
  { value: 'rejected', label: 'Rejected' },
];

export default function ApplicantPipelinePage() {
  const queryClient = useQueryClient();
  const [selectedJob, setSelectedJob] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);

  const { data: jobsRes } = useQuery({
    queryKey: ['recruiter-jobs'],
    queryFn: () => recruiterApi.getRecruiterJobs({ limit: 50 }),
  });

  const { data: applicantsRes, isLoading } = useQuery({
    queryKey: ['recruiter-applicants', selectedJob, statusFilter],
    queryFn: () =>
      recruiterApi.getJobApplicants(selectedJob, {
        status: statusFilter,
      }),
  });

  const jobs = Array.isArray(jobsRes?.jobs)
    ? jobsRes.jobs
    : Array.isArray(jobsRes?.data)
      ? jobsRes.data
      : Array.isArray(jobsRes)
        ? jobsRes
        : [];

  const rawApplicants = Array.isArray(applicantsRes?.applicants)
    ? applicantsRes.applicants
    : [];

  const applicants = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rawApplicants;
    return rawApplicants.filter((app) => {
      const name = String(app.studentId?.name || app.student?.name || '').toLowerCase();
      const email = String(app.studentId?.email || app.student?.email || '').toLowerCase();
      const branch = String(app.studentProfile?.branch || app.student?.branch || '').toLowerCase();
      const skills = (app.studentProfile?.skills || app.student?.skills || [])
        .map((s) => (typeof s === 'string' ? s : s?.name || ''))
        .join(' ')
        .toLowerCase();
      return name.includes(q) || email.includes(q) || branch.includes(q) || skills.includes(q);
    });
  }, [rawApplicants, search]);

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

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
          Applicant Pipeline
        </h1>
        <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
          Filter candidates by role, stage, or AI match score and advance qualified talent.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#5C544E] dark:text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search candidate name, skill, or branch..."
            className="w-full pl-10 pr-4 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white placeholder:text-[#5C544E]/70 focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15 dark:focus:border-[#22C55E]"
          />
        </div>
        <select
          value={selectedJob}
          onChange={(e) => setSelectedJob(e.target.value)}
          className="px-3.5 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C]"
        >
          <option value="all">All Job Postings</option>
          {jobs.map((j) => (
            <option key={j._id} value={j._id}>
              {j.title}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C]"
        >
          {STAGES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {/* Applicants Table */}
      <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E1D8] dark:border-white/10 text-[11px] font-semibold uppercase tracking-wider text-[#5C544E] dark:text-zinc-400">
                <th className="py-3.5 px-5">Candidate</th>
                <th className="py-3.5 px-4">Role</th>
                <th className="py-3.5 px-4">AI Match</th>
                <th className="py-3.5 px-4">Academic</th>
                <th className="py-3.5 px-4">Stage</th>
                <th className="py-3.5 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E1D8]/60 dark:divide-white/10 text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#5C544E] dark:text-zinc-400">
                    Loading candidates...
                  </td>
                </tr>
              ) : applicants.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#5C544E] dark:text-zinc-400">
                    No applicants match the current filters.
                  </td>
                </tr>
              ) : (
                applicants.map((app) => {
                  const name = app.studentId?.name || app.student?.name || 'Candidate';
                  const email = app.studentId?.email || app.student?.email || '';
                  const branch = app.studentProfile?.branch || app.student?.branch || '—';
                  const cgpa = app.studentProfile?.cgpa ?? app.student?.cgpa ?? '—';
                  const initials = name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 2);
                  const roleTitle = app.jobTitle || app.jobId?.title || 'Role';

                  return (
                    <tr
                      key={app._id}
                      onClick={() => setSelectedCandidate(app)}
                      className="cursor-pointer hover:bg-[#FAF6F0]/70 dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 bg-[#C2410C]">
                            {initials}
                          </div>
                          <div>
                            <p className="font-semibold text-[#1C1510] dark:text-white">{name}</p>
                            <p className="text-xs text-[#5C544E] dark:text-zinc-400">{email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#1C1510] dark:text-zinc-200">{roleTitle}</td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30">
                          <Sparkles className="w-3 h-3" />
                          {app.matchScore ?? 0}%
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#5C544E] dark:text-zinc-400">
                        {branch} · {cgpa} CGPA
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusPill status={app.status} />
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedCandidate(app);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#C2410C] dark:text-[#22C55E] hover:underline"
                        >
                          Inspect <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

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
