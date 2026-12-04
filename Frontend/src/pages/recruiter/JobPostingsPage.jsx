import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, MapPin, Users, Calendar, Edit3, Power } from 'lucide-react';
import { recruiterApi } from '../../api/recruiter.api';
import StatusPill from '../../components/recruiter/StatusPill';
import JobFormModal from '../../components/recruiter/JobFormModal';

export default function JobPostingsPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState(null);
  const [filter, setFilter] = useState('all');

  const { data: jobsRes, isLoading } = useQuery({
    queryKey: ['recruiter-jobs'],
    queryFn: () => recruiterApi.getRecruiterJobs({ limit: 50 }),
  });

  const jobs = Array.isArray(jobsRes?.data)
    ? jobsRes.data
    : Array.isArray(jobsRes?.jobs)
      ? jobsRes.jobs
      : Array.isArray(jobsRes)
        ? jobsRes
        : [];

  const createMutation = useMutation({
    mutationFn: recruiterApi.createJob,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruiter-jobs'] });
      setModalOpen(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => recruiterApi.updateJob(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruiter-jobs'] });
      setEditingJob(null);
      setModalOpen(false);
    },
  });

  const publishMutation = useMutation({
    mutationFn: recruiterApi.publishJob,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruiter-jobs'] });
    },
  });

  const closeMutation = useMutation({
    mutationFn: recruiterApi.closeJob,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruiter-jobs'] });
    },
  });

  const toggleMutation = {
    isPending: publishMutation.isPending || closeMutation.isPending,
    mutate: (id) => {
      const target = jobs.find((j) => (j._id || j.id) === id);
      if (target?.status === 'published') {
        closeMutation.mutate(id);
      } else {
        publishMutation.mutate(id);
      }
    },
  };

  const filtered = jobs.filter((j) => (filter === 'all' ? true : j.status === filter));

  const handleOpenCreate = () => {
    setEditingJob(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (job) => {
    setEditingJob(job);
    setModalOpen(true);
  };

  const handleSubmit = (payload) => {
    if (editingJob) {
      return updateMutation.mutateAsync({ id: editingJob._id || editingJob.id, payload });
    }
    return createMutation.mutateAsync(payload);
  };

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
            Job Postings
          </h1>
          <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
            Create, edit, and control campus visibility for your open roles.
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Job Posting
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        {['all', 'published', 'closed', 'draft'].map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium capitalize transition-colors ${
              filter === tab
                ? 'bg-[#FFF0E6] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                : 'bg-white text-[#5C544E] border border-[#E5E1D8] hover:bg-[#FAF6F0] dark:bg-[#111114] dark:text-zinc-400 dark:border-white/10 dark:hover:bg-white/5'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((job) => (
            <div
              key={job._id}
              className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-[#1C1510] dark:text-white">
                      {job.title}
                    </h3>
                    <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-0.5 capitalize">
                      {job.jobType?.replace('_', ' ')} · {job.workplaceType}
                    </p>
                  </div>
                  <StatusPill status={job.status} />
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-[#5C544E] dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    {job.location}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    {job.applicationsCount} Applicants
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Deadline: {job.deadline}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {job.requiredSkills?.slice(0, 4).map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FAF6F0] text-[#5C544E] border border-[#E5E1D8] dark:bg-white/5 dark:text-zinc-300 dark:border-white/10"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-[#E5E1D8]/60 dark:border-white/10 flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-[#1C1510] dark:text-zinc-200">
                  {job.salaryRange?.currency} {job.salaryRange?.min}–{job.salaryRange?.max}{' '}
                  {job.salaryRange?.period}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenEdit(job)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E5E1D8] text-[#1C1510] hover:bg-[#FAF6F0] dark:border-white/10 dark:text-zinc-200 dark:hover:bg-white/5 transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    onClick={() => toggleMutation.mutate(job._id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E5E1D8] text-[#5C544E] hover:bg-[#FAF6F0] dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/5 transition-colors"
                  >
                    <Power className="w-3.5 h-3.5" />
                    {job.status === 'published' ? 'Close' : 'Reopen'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <JobFormModal
        open={modalOpen}
        initialJob={editingJob}
        onClose={() => {
          setModalOpen(false);
          setEditingJob(null);
        }}
        onSubmit={handleSubmit}
        isPending={createMutation.isPending || updateMutation.isPending}
      />
    </div>
  );
}
