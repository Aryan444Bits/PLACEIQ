import { FileText, Gauge, Zap, Briefcase, Check, Loader2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import MockInterviewCard from '../components/dashboard/MockInterviewCard';
import CodingChallengesCard from '../components/dashboard/CodingChallengesCard';
import ActiveApplicationsCard from '../components/dashboard/ActiveApplicationsCard';
import { studentServiceApi } from '../api/student.api';
import { isDevToken } from '../lib/tokens';
import { cn } from '../lib/utils';

export default function DashboardPage() {
  const isDevBypass =
    typeof window !== 'undefined' && isDevToken(localStorage.getItem('cs_token'));

  const { data: profileData } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const data = await studentServiceApi.getProfile();
      return data?.profile ?? data ?? null;
    },
    enabled: !isDevBypass,
    retry: false,
  });

  const { data: resumeData } = useQuery({
    queryKey: ['resume'],
    queryFn: async () => {
      const data = await studentServiceApi.getResume();
      return data?.resume ?? data ?? null;
    },
    enabled: !isDevBypass,
    retry: false,
  });

  const { data: interviewsData } = useQuery({
    queryKey: ['dashboard-interviews'],
    queryFn: () => studentServiceApi.getInterviewHistory({ page: 1, limit: 50 }),
    enabled: !isDevBypass,
    retry: false,
  });

  const { data: submissionsData } = useQuery({
    queryKey: ['dashboard-submissions-stats'],
    queryFn: () => studentServiceApi.getMyChallengeSubmissions({ page: 1, limit: 100 }),
    enabled: !isDevBypass,
    retry: false,
  });

  const { data: jobsData } = useQuery({
    queryKey: ['dashboard-jobs'],
    queryFn: () => studentServiceApi.getJobs({ page: 1, limit: 20 }),
    enabled: !isDevBypass,
    retry: false,
  });

  const { data: roadmapData, isLoading: roadmapLoading } = useQuery({
    queryKey: ['dashboard-roadmap'],
    queryFn: () => studentServiceApi.getRoadmap(),
    enabled: !isDevBypass,
    retry: false,
  });

  const { data: roadmapProgressData } = useQuery({
    queryKey: ['dashboard-roadmap-progress'],
    queryFn: () => studentServiceApi.getRoadmapProgress(),
    enabled: !isDevBypass,
    retry: false,
  });

  // 1. Resume / Profile Verification status
  const verifyStatus =
    profileData?.verified === true
      ? 'verified'
      : profileData?.verified || (resumeData ? 'pending' : 'not_uploaded');

  const resumeBadge = !resumeData
    ? { label: 'Not Uploaded', sub: 'Upload your resume in Profile', tone: 'neutral' }
    : verifyStatus === 'verified'
      ? { label: 'Verified', sub: 'Ready for applications', tone: 'success' }
      : verifyStatus === 'rejected'
        ? { label: 'Rejected', sub: 'Update profile or resume', tone: 'danger' }
        : { label: 'Pending', sub: 'Awaiting coordinator review', tone: 'warning' };

  // 2. Mock Interview average overallScore for completed evaluations
  const interviewsList = Array.isArray(interviewsData?.interviews)
    ? interviewsData.interviews
    : Array.isArray(interviewsData?.data)
      ? interviewsData.data
      : Array.isArray(interviewsData)
        ? interviewsData
        : [];
  const completedInterviews = interviewsList.filter(
    (item) =>
      item?.evaluationStatus === 'completed' &&
      typeof item?.overallScore === 'number'
  );
  const avgInterviewScore =
    completedInterviews.length > 0
      ? Math.round(
          completedInterviews.reduce((sum, item) => sum + item.overallScore, 0) /
            completedInterviews.length
        )
      : null;

  // 3. Coding Challenges solved count
  const submissionsList = Array.isArray(submissionsData?.submissions)
    ? submissionsData.submissions
    : Array.isArray(submissionsData?.data)
      ? submissionsData.data
      : Array.isArray(submissionsData)
        ? submissionsData
        : [];
  const solvedChallengeIds = new Set(
    submissionsList
      .filter((s) => String(s?.verdict || s?.status || '').toLowerCase() === 'accepted')
      .map((s) => String(s?.challengeId?._id || s?.challengeId || s?._id))
  );
  const solvedCount = solvedChallengeIds.size;

  // 4. Eligible / Open Jobs count
  const jobsList = Array.isArray(jobsData?.jobs)
    ? jobsData.jobs
    : Array.isArray(jobsData?.data)
      ? jobsData.data
      : Array.isArray(jobsData)
        ? jobsData
        : [];
  const openJobsCount = jobsData?.meta?.total ?? jobsList.length;

  // 5. Roadmap & Progress
  const roadmap = roadmapData?.roadmap ?? roadmapData ?? null;
  const progressObj = roadmapProgressData?.progress ?? roadmapProgressData ?? {};
  const roadmapTasks = Array.isArray(roadmap?.steps)
    ? roadmap.steps
    : Array.isArray(roadmap?.tasks)
      ? roadmap.tasks
      : Array.isArray(roadmap?.weeks)
        ? roadmap.weeks.flatMap((w) => w.tasks || w.steps || [])
        : [];
  const completedTasks = roadmapTasks.filter(
    (t) => t?.completed || t?.status === 'completed'
  ).length;
  const progress =
    typeof progressObj?.completionPercentage === 'number'
      ? Math.round(progressObj.completionPercentage)
      : typeof progressObj?.percentage === 'number'
        ? Math.round(progressObj.percentage)
        : roadmapTasks.length > 0
          ? Math.round((completedTasks / roadmapTasks.length) * 100)
          : 0;

  return (
    <div className="space-y-6">
      {/* 4 Stat Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* 1. Resume Status */}
        <div className="p-5 rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] shadow-sm dark:shadow-none flex flex-col justify-between gap-3 min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-[#5C544E] dark:text-zinc-400 truncate">
              Resume Status
            </span>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-[#FDF3EB] dark:bg-[#22C55E]/10">
              <FileText className="w-4.5 h-4.5 text-[#C2410C] dark:text-[#22C55E]" />
            </div>
          </div>

          <div className="mt-auto pt-1">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap border',
                resumeBadge.tone === 'success'
                  ? 'bg-[#FDF3EB] text-[#C2410C] border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                  : resumeBadge.tone === 'danger'
                    ? 'bg-rose-50 text-[#B91C1C] border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30'
                    : resumeBadge.tone === 'warning'
                      ? 'bg-[#FEF6E9] text-[#D97706] border-[#F9E1B8] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30'
                      : 'bg-[#F4F3F1] text-[#5C544E] border-[#E5E3DF] dark:bg-white/[0.06] dark:text-zinc-300 dark:border-white/10'
              )}
            >
              <span
                className={cn(
                  'w-1.5 h-1.5 rounded-full',
                  resumeBadge.tone === 'success'
                    ? 'bg-[#C2410C] dark:bg-[#22C55E]'
                    : resumeBadge.tone === 'danger'
                      ? 'bg-[#B91C1C] dark:bg-rose-400'
                      : resumeBadge.tone === 'warning'
                        ? 'bg-[#D97706] dark:bg-[#F59E0B]'
                        : 'bg-[#5C544E] dark:bg-zinc-400'
                )}
              />
              {resumeBadge.label}
            </span>
            <p className="text-xs text-[#5C544E] dark:text-zinc-500 mt-1.5">{resumeBadge.sub}</p>
          </div>
        </div>

        {/* 2. Mock Interview Score */}
        <div className="p-5 rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] shadow-sm dark:shadow-none flex flex-col justify-between gap-3 min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-[#5C544E] dark:text-zinc-400 truncate">
              Mock Interview Score
            </span>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-amber-50 dark:bg-[#F59E0B]/10">
              <Zap className="w-4.5 h-4.5 text-[#D97706] dark:text-[#F59E0B]" />
            </div>
          </div>

          <div className="mt-auto pt-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white whitespace-nowrap">
                {avgInterviewScore !== null ? `${avgInterviewScore}/100` : '--'}
              </span>
              <span className="shrink-0 whitespace-nowrap inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold font-mono bg-[#F4F3F1] text-[#5C544E] border border-[#E5E3DF] dark:bg-white/[0.06] dark:text-zinc-300 dark:border dark:border-white/10">
                {completedInterviews.length} {completedInterviews.length === 1 ? 'session' : 'sessions'}
              </span>
            </div>
            <p className="text-xs text-[#5C544E] dark:text-zinc-500 mt-1">Average across completed</p>
          </div>
        </div>

        {/* 3. Coding Challenges */}
        <div className="p-5 rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] shadow-sm dark:shadow-none flex flex-col justify-between gap-3 min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-[#5C544E] dark:text-zinc-400 truncate">
              Coding Challenges
            </span>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-[#FDF3EB] dark:bg-[#22C55E]/10">
              <Gauge className="w-4.5 h-4.5 text-[#C2410C] dark:text-[#22C55E]" />
            </div>
          </div>

          <div className="mt-auto pt-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-1.5 whitespace-nowrap">
                <span className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white whitespace-nowrap">
                  {solvedCount}
                </span>
                <span className="text-lg font-semibold text-[#5C544E] dark:text-zinc-300 whitespace-nowrap">
                  Solved
                </span>
              </div>
              <svg viewBox="0 0 46 20" className="w-12 h-5 shrink-0 text-[#C2410C] dark:text-[#22C55E]" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path
                  d="M1 15 C 8 13, 14 17, 22 10 C 30 3, 38 7, 45 4"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <p className="text-xs text-[#5C544E] dark:text-zinc-500 mt-1">Accepted challenges</p>
          </div>
        </div>

        {/* 4. Eligible Jobs */}
        <div className="p-5 rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] shadow-sm dark:shadow-none flex flex-col justify-between gap-3 min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-[#5C544E] dark:text-zinc-400 truncate">
              Eligible Jobs
            </span>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-[#F4F3F1] dark:bg-white/[0.06]">
              <Briefcase className="w-4.5 h-4.5 text-[#5C544E] dark:text-zinc-300" />
            </div>
          </div>

          <div className="mt-auto pt-1">
            <div className="flex items-baseline gap-1.5 whitespace-nowrap">
              <span className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white whitespace-nowrap">
                {openJobsCount}
              </span>
              <span className="text-lg font-semibold text-[#5C544E] dark:text-zinc-300 whitespace-nowrap">
                Open
              </span>
            </div>
            <p className="text-xs text-[#5C544E] dark:text-zinc-500 mt-1">Available postings</p>
          </div>
        </div>
      </div>

      {/* Main Grid: 2 Columns (7:5 split) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Personalized Learning Roadmap Card */}
          <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm dark:shadow-none space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-[#1C1510] dark:text-white">
                Personalized Learning Roadmap
              </h3>
              <Link
                to="/roadmap"
                className="text-xs font-medium text-[#C2410C] dark:text-[#22C55E] hover:underline"
              >
                Open roadmap
              </Link>
            </div>

            {/* Progress bar section */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#5C544E] dark:text-zinc-400">
                <span>Roadmap Progress</span>
                <span className="font-semibold text-[#1C1510] dark:text-white font-mono">{progress}%</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#E5E1D8]/50 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#C2410C] to-[#EA580C] dark:bg-gradient-to-r dark:from-[#22C55E] dark:to-[#4ADE80] transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            {roadmapLoading && !isDevBypass ? (
              <div className="flex items-center gap-2 py-4 text-sm text-[#5C544E] dark:text-zinc-400">
                <Loader2 className="w-4 h-4 animate-spin text-[#C2410C] dark:text-[#22C55E]" />
                Loading roadmap...
              </div>
            ) : roadmapTasks.length === 0 ? (
              <div className="py-4 text-center space-y-2">
                <p className="text-sm text-[#5C544E] dark:text-zinc-400">
                  No personalized roadmap generated yet.
                </p>
                <Link
                  to="/roadmap"
                  className="inline-block text-xs font-semibold text-[#C2410C] dark:text-[#22C55E] hover:underline"
                >
                  Generate your roadmap
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-[#E5E1D8]/60 dark:divide-white/[0.06] pt-1">
                {roadmapTasks.slice(0, 5).map((item, idx) => {
                  const isDone = Boolean(item.completed || item.status === 'completed');
                  const label = item.title || item.label || item.topic || `Step ${idx + 1}`;
                  const priority = item.priority || (item.week ? `Week ${item.week}` : 'Task');

                  return (
                    <div
                      key={item._id || item.stepId || label}
                      className="py-2.5 flex items-center justify-between border-b border-[#E5E1D8]/60 dark:border-white/[0.06] last:border-0 gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={cn(
                            'w-4 h-4 rounded-md border flex items-center justify-center shrink-0 shadow-2xs',
                            isDone
                              ? 'bg-[#C2410C] border-[#C2410C] dark:bg-[#22C55E] dark:border-[#22C55E] text-white dark:text-[#09090B]'
                              : 'border-[#E5E1D8] dark:border-white/20 bg-transparent'
                          )}
                        >
                          {isDone && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                        <span className="text-sm font-medium text-[#1C1510] dark:text-zinc-200 truncate">
                          {label}
                        </span>
                      </div>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 capitalize',
                          String(priority).toLowerCase() === 'high'
                            ? 'bg-rose-50 text-[#B91C1C] border border-rose-200 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border dark:border-[#F59E0B]/30'
                            : 'bg-[#FEF6E9] text-[#D97706] border border-[#F9E1B8] dark:bg-white/[0.06] dark:text-zinc-300 dark:border dark:border-white/10'
                        )}
                      >
                        {priority}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <MockInterviewCard />
        </div>

        {/* Right Column (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <CodingChallengesCard />
          <ActiveApplicationsCard />
        </div>
      </div>
    </div>
  );
}
