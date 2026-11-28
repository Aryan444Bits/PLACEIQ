import { cn } from '../../lib/utils';

const challenges = [
  {
    name: 'Two Sum',
    difficulty: 'EASY',
    status: 'Accepted',
  },
  {
    name: 'Reverse Linked List',
    difficulty: 'EASY',
    status: 'Attempted',
  },
  {
    name: 'LRU Cache',
    difficulty: 'MEDIUM',
    status: 'Accepted',
  },
];

export default function CodingChallengesCard() {
  return (
    <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm dark:shadow-none space-y-4">
      <h3 className="text-base font-semibold text-[#1C1510] dark:text-white">
        Recent Coding Challenges
      </h3>

      <div className="divide-y divide-[#E5E1D8]/60 dark:divide-white/[0.06]">
        {challenges.map((c) => (
          <div key={c.name} className="py-3 flex items-center justify-between gap-3 border-b border-[#E5E1D8]/60 dark:border-white/[0.06] last:border-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-medium text-[#1C1510] dark:text-zinc-200 truncate">
                {c.name}
              </span>
              <span className="text-[#E5E1D8] dark:text-zinc-600 text-xs">•</span>
              <span
                className={cn(
                  'inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold tracking-wide font-mono',
                  c.difficulty === 'EASY'
                    ? 'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border dark:border-[#22C55E]/30'
                    : 'bg-[#FEF6E9] text-[#D97706] border border-[#F9E1B8] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border dark:border-[#F59E0B]/30'
                )}
              >
                {c.difficulty}
              </span>
            </div>

            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0',
                c.status === 'Accepted'
                  ? 'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border dark:border-[#22C55E]/30'
                  : 'bg-[#FEF6E9] text-[#D97706] border border-[#F9E1B8] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border dark:border-[#F59E0B]/30'
              )}
            >
              <span
                className={cn(
                  'w-1.5 h-1.5 rounded-full',
                  c.status === 'Accepted' ? 'bg-[#C2410C] dark:bg-[#22C55E]' : 'bg-[#D97706] dark:bg-[#F59E0B]'
                )}
              />
              {c.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
