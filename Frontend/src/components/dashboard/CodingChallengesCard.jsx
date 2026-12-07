import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Loader2, Code2 } from 'lucide-react';
import { studentServiceApi } from '../../api/student.api';
import { isDevToken } from '../../lib/tokens';
import { cn } from '../../lib/utils';

export default function CodingChallengesCard() {
  const isDevBypass =
    typeof window !== 'undefined' && isDevToken(localStorage.getItem('cs_token'));

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-challenge-submissions'],
    queryFn: () => studentServiceApi.getMyChallengeSubmissions({ page: 1, limit: 5 }),
    enabled: !isDevBypass,
    retry: false,
  });

  const rawList = Array.isArray(data?.submissions)
    ? data.submissions
    : Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data)
        ? data
        : [];
  const submissions = rawList.slice(0, 5);

  return (
    <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm dark:shadow-none space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-[#1C1510] dark:text-white">
          Recent Coding Challenges
        </h3>
        <Link
          to="/coding-challenges"
          className="text-xs font-medium text-[#C2410C] dark:text-[#22C55E] hover:underline"
        >
          Practice
        </Link>
      </div>

      {isLoading && !isDevBypass ? (
        <div className="flex items-center gap-2 py-4 text-sm text-[#5C544E] dark:text-zinc-400">
          <Loader2 className="w-4 h-4 animate-spin text-[#C2410C] dark:text-[#22C55E]" />
          Loading submissions...
        </div>
      ) : submissions.length === 0 ? (
        <div className="py-6 text-center space-y-2">
          <Code2 className="w-6 h-6 mx-auto text-[#5C544E]/60 dark:text-zinc-500" />
          <p className="text-sm text-[#5C544E] dark:text-zinc-400">
            No challenge submissions yet.
          </p>
          <Link
            to="/coding-challenges"
            className="inline-block text-xs font-semibold text-[#C2410C] dark:text-[#22C55E] hover:underline"
          >
            Solve your first problem
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-[#E5E1D8]/60 dark:divide-white/[0.06]">
          {submissions.map((sub, idx) => {
            const name =
              sub.challengeId?.title || sub.challenge?.title || sub.title || 'Coding Challenge';
            const difficulty = String(
              sub.challengeId?.difficulty || sub.challenge?.difficulty || sub.difficulty || 'MEDIUM'
            ).toUpperCase();
            const rawStatus = String(sub.verdict || sub.status || 'attempted');
            const isAccepted = rawStatus.toLowerCase() === 'accepted';
            const statusLabel =
              rawStatus.charAt(0).toUpperCase() + rawStatus.slice(1).replace(/_/g, ' ');

            return (
              <div
                key={sub._id || `${name}-${idx}`}
                className="py-3 flex items-center justify-between gap-3 border-b border-[#E5E1D8]/60 dark:border-white/[0.06] last:border-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-medium text-[#1C1510] dark:text-zinc-200 truncate">
                    {name}
                  </span>
                  <span className="text-[#E5E1D8] dark:text-zinc-600 text-xs">•</span>
                  <span
                    className={cn(
                      'inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold tracking-wide font-mono',
                      difficulty === 'EASY'
                        ? 'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border dark:border-[#22C55E]/30'
                        : 'bg-[#FEF6E9] text-[#D97706] border border-[#F9E1B8] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border dark:border-[#F59E0B]/30'
                    )}
                  >
                    {difficulty}
                  </span>
                </div>

                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0',
                    isAccepted
                      ? 'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border dark:border-[#22C55E]/30'
                      : 'bg-[#FEF6E9] text-[#D97706] border border-[#F9E1B8] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border dark:border-[#F59E0B]/30'
                  )}
                >
                  <span
                    className={cn(
                      'w-1.5 h-1.5 rounded-full',
                      isAccepted ? 'bg-[#C2410C] dark:bg-[#22C55E]' : 'bg-[#D97706] dark:bg-[#F59E0B]'
                    )}
                  />
                  {statusLabel}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
