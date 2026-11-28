import { useState } from 'react';
import { MapPin, Clock, ChevronRight, Search, X, CheckCircle2, Briefcase } from 'lucide-react';
import { cn } from '../lib/utils';

const INITIAL_JOBS = [
  {
    title: 'Frontend Engineer',
    company: 'Vercel',
    location: 'Remote',
    type: 'Full-time',
    status: 'Shortlisted',
    posted: '2d ago',
    ctc: '24 LPA',
    skills: ['React', 'TypeScript', 'Next.js'],
    description: 'Build high-craft developer tools and edge dashboard experiences.',
    logo: '▲',
    logoBg: 'bg-black text-white',
  },
  {
    title: 'Software Intern',
    company: 'Stripe',
    location: 'San Francisco',
    type: 'Internship',
    status: 'Applied',
    posted: '4d ago',
    ctc: '1.2L / mo',
    skills: ['Node.js', 'Go', 'PostgreSQL'],
    description: 'Work on resilient payment APIs and observability pipelines.',
    logo: 'S',
    logoBg: 'bg-[#C2410C] text-white',
  },
  {
    title: 'Software Engineer',
    company: 'Supabase',
    location: 'Remote',
    type: 'Full-time',
    status: 'Applied',
    posted: '6d ago',
    ctc: '22 LPA',
    skills: ['PostgreSQL', 'TypeScript', 'Docker'],
    description: 'Scale open-source Postgres studio and real-time replication.',
    logo: '⚡',
    logoBg: 'bg-emerald-500 text-slate-900',
  },
  {
    title: 'Backend Developer',
    company: 'PlanetScale',
    location: 'Remote',
    type: 'Full-time',
    status: 'Open',
    posted: '1d ago',
    ctc: '20 LPA',
    skills: ['Go', 'MySQL', 'Kubernetes'],
    description: 'Develop serverless database branching and query insights.',
    logo: 'P',
    logoBg: 'bg-amber-600 text-white',
  },
  {
    title: 'DevOps Engineer',
    company: 'Railway',
    location: 'Hybrid',
    type: 'Full-time',
    status: 'Open',
    posted: '3d ago',
    ctc: '18 LPA',
    skills: ['Kubernetes', 'Terraform', 'Rust'],
    description: 'Automate zero-config cloud deployments and container scheduling.',
    logo: 'R',
    logoBg: 'bg-stone-800 text-white',
  },
];

export default function JobsPage() {
  const [jobs, setJobs] = useState(INITIAL_JOBS);
  const [search, setSearch] = useState('');
  const [selectedJob, setSelectedJob] = useState(null);

  const filtered = jobs.filter(
    (j) =>
      j.title.toLowerCase().includes(search.toLowerCase()) ||
      j.company.toLowerCase().includes(search.toLowerCase())
  );

  const handleApply = (job) => {
    setJobs((prev) =>
      prev.map((j) =>
        j.title === job.title && j.company === job.company ? { ...j, status: 'Applied' } : j
      )
    );
    setSelectedJob((prev) => (prev ? { ...prev, status: 'Applied' } : null));
  };

  const appliedCount = jobs.filter((j) => j.status === 'Applied').length;
  const shortlistedCount = jobs.filter((j) => j.status === 'Shortlisted').length;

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
          18 open positions
        </span>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5C544E] pointer-events-none" />
        <input
          type="text"
          placeholder="Search jobs or companies..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] pl-10 pr-4 py-2.5 text-sm text-[#1C1510] dark:text-white placeholder:text-[#5C544E]/70 focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15 shadow-sm transition"
        />
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {[
          { label: 'Applied', value: String(appliedCount) },
          { label: 'Shortlisted', value: String(shortlistedCount) },
          { label: 'Eligible', value: '18' },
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

      {/* Job Detail Panel */}
      {selectedJob && (
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className={cn(
                  'w-12 h-12 rounded-xl shrink-0 flex items-center justify-center font-bold text-base',
                  selectedJob.logoBg
                )}
              >
                {selectedJob.logo}
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#1C1510] dark:text-white">
                  {selectedJob.title}
                </h3>
                <p className="text-xs text-[#5C544E] dark:text-zinc-400">
                  {selectedJob.company} · {selectedJob.location} · {selectedJob.type} ·{' '}
                  {selectedJob.ctc}
                </p>
              </div>
            </div>
            <button
              onClick={() => setSelectedJob(null)}
              className="p-1.5 rounded-lg text-[#5C544E] hover:bg-[#FAF6F0] dark:text-zinc-400 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-sm text-[#1C1510] dark:text-zinc-200">{selectedJob.description}</p>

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

          <div className="pt-2 flex justify-end">
            {selectedJob.status === 'Open' ? (
              <button
                onClick={() => handleApply(selectedJob)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 cursor-pointer"
              >
                <Briefcase className="w-4 h-4" />
                Apply with Verified Resume
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30">
                <CheckCircle2 className="w-4 h-4" />
                Status: {selectedJob.status}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Job Listings Card */}
      <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] shadow-sm overflow-hidden">
        <div className="divide-y divide-[#E5E1D8]/60 dark:divide-white/5">
          {filtered.map((job) => (
            <div
              key={job.title + job.company}
              onClick={() => setSelectedJob(job)}
              className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-[#FAF6F0]/70 dark:hover:bg-white/5 transition cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={cn(
                    'w-11 h-11 rounded-xl shrink-0 flex items-center justify-center font-bold text-sm shadow-2xs',
                    job.logoBg
                  )}
                >
                  {job.logo}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1C1510] dark:text-white truncate">
                    {job.title}
                  </p>
                  <p className="text-xs text-[#5C544E] dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                    <span>{job.company}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {job.location}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {job.posted}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap',
                    job.status === 'Shortlisted' &&
                      'bg-[#FDF6E2] text-[#D97706] border border-[#F8E2A5] dark:bg-[#22C55E]/10 dark:text-[#22C55E] dark:border-transparent',
                    job.status === 'Applied' &&
                      'bg-[#F4F3F1] text-[#5C544E] border border-[#E5E3DF] dark:bg-white/10 dark:text-slate-300 dark:border-transparent',
                    job.status === 'Open' &&
                      'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/10 dark:text-[#22C55E] dark:border-transparent'
                  )}
                >
                  {job.status}
                </span>
                <ChevronRight className="w-4 h-4 text-[#5C544E]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
