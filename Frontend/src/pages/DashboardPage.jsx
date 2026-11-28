import { FileText, Gauge, Zap, Briefcase, Check } from 'lucide-react';
import MockInterviewCard from '../components/dashboard/MockInterviewCard';
import CodingChallengesCard from '../components/dashboard/CodingChallengesCard';
import ActiveApplicationsCard from '../components/dashboard/ActiveApplicationsCard';
import { cn } from '../lib/utils';

const roadmapItems = [
  { label: 'System Design Fundamentals', priority: 'High' },
  { label: 'Data Structures & Algorithms', priority: 'Medium' },
  { label: 'Database & Scalability', priority: 'Medium' },
];

export default function DashboardPage() {
  const progress = 68;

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
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border dark:border-[#22C55E]/30">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C2410C] dark:bg-[#22C55E]" />
              Verified
            </span>
            <p className="text-xs text-[#5C544E] dark:text-zinc-500 mt-1.5">Ready for applications</p>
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
                84/100
              </span>
              <span className="shrink-0 whitespace-nowrap inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold font-mono bg-[#F4F3F1] text-[#5C544E] border border-[#E5E3DF] dark:bg-white/[0.06] dark:text-zinc-300 dark:border dark:border-white/10">
                Top 15%
              </span>
            </div>
            <p className="text-xs text-[#5C544E] dark:text-zinc-500 mt-1">Average across sessions</p>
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
                  12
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
            <p className="text-xs text-[#5C544E] dark:text-zinc-500 mt-1">This week</p>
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
                18
              </span>
              <span className="text-lg font-semibold text-[#5C544E] dark:text-zinc-300 whitespace-nowrap">
                Open
              </span>
            </div>
            <p className="text-xs text-[#5C544E] dark:text-zinc-500 mt-1">Matching profile</p>
          </div>
        </div>
      </div>

      {/* Main Grid: 2 Columns (7:5 split) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Personalized Learning Roadmap Card */}
          <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm dark:shadow-none space-y-4">
            <h3 className="text-base font-semibold text-[#1C1510] dark:text-white">
              Personalized Learning Roadmap
            </h3>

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

            {/* Checklist rows */}
            <div className="divide-y divide-[#E5E1D8]/60 dark:divide-white/[0.06] pt-1">
              {roadmapItems.map((item) => (
                <div key={item.label} className="py-2.5 flex items-center justify-between border-b border-[#E5E1D8]/60 dark:border-white/[0.06] last:border-0 gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-4 h-4 rounded-md bg-[#C2410C] border border-[#C2410C] dark:bg-[#22C55E] dark:border-[#22C55E] text-white dark:text-[#09090B] flex items-center justify-center shrink-0 shadow-2xs">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </div>
                    <span className="text-sm font-medium text-[#1C1510] dark:text-zinc-200 truncate">
                      {item.label}
                    </span>
                  </div>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0',
                      item.priority === 'High'
                        ? 'bg-rose-50 text-[#B91C1C] border border-rose-200 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border dark:border-[#F59E0B]/30'
                        : 'bg-[#FEF6E9] text-[#D97706] border border-[#F9E1B8] dark:bg-white/[0.06] dark:text-zinc-300 dark:border dark:border-white/10'
                    )}
                  >
                    {item.priority}
                  </span>
                </div>
              ))}
            </div>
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
