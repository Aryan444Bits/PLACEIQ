import { useState } from 'react';
import { Check } from 'lucide-react';
import { cn } from '../lib/utils';

const INITIAL_SECTIONS = [
  {
    title: 'Foundation',
    items: [
      { label: 'Data Structures & Algorithms', done: true, difficulty: 'Medium' },
      { label: 'Database & Scalability', done: true, difficulty: 'Medium' },
    ],
  },
  {
    title: 'Intermediate',
    items: [
      { label: 'System Design Fundamentals', done: true, difficulty: 'High' },
      { label: 'API Design & REST', done: false, difficulty: 'Medium' },
    ],
  },
  {
    title: 'Advanced',
    items: [
      { label: 'Distributed Systems', done: false, difficulty: 'High' },
      { label: 'Cloud Architecture', done: false, difficulty: 'High' },
    ],
  },
];

export default function RoadmapPage() {
  const [sections, setSections] = useState(INITIAL_SECTIONS);

  const toggleItem = (sectionIdx, itemIdx) => {
    setSections((prev) =>
      prev.map((sec, sIdx) =>
        sIdx !== sectionIdx
          ? sec
          : {
              ...sec,
              items: sec.items.map((it, iIdx) =>
                iIdx !== itemIdx ? it : { ...it, done: !it.done }
              ),
            }
      )
    );
  };

  const totalItems = sections.reduce((acc, s) => acc + s.items.length, 0);
  const doneItems = sections.reduce(
    (acc, s) => acc + s.items.filter((i) => i.done).length,
    0
  );
  const overallPct = Math.round((doneItems / Math.max(1, totalItems)) * 100);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Overall Progress Header Card */}
      <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#1C1510] dark:text-white">
              Learning Roadmap
            </h2>
            <p className="text-xs text-[#5C544E] dark:text-slate-400 mt-0.5">
              Click any milestone below to mark it complete and track placement readiness.
            </p>
          </div>
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/10 dark:text-[#22C55E] dark:border-transparent font-mono">
            {overallPct}% Complete
          </span>
        </div>

        <div className="h-3 w-full rounded-full bg-[#E5E1D8]/50 dark:bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#C2410C] to-[#EA580C] dark:from-[#22C55E] dark:to-[#22C55E] transition-all duration-500"
            style={{ width: `${overallPct}%` }}
          />
        </div>
      </div>

      {/* Stage Cards */}
      <div className="space-y-5">
        {sections.map((section, sIdx) => {
          const secDone = section.items.filter((i) => i.done).length;
          const secPct = Math.round((secDone / Math.max(1, section.items.length)) * 100);
          return (
            <div
              key={section.title}
              className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[#1C1510] dark:text-white">
                  {section.title}
                </h3>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F4F3F1] text-[#5C544E] border border-[#E5E3DF] dark:bg-white/10 dark:text-slate-300 dark:border-transparent font-mono">
                  {secPct}%
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-[#E5E1D8]/50 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#C2410C] to-[#EA580C] dark:bg-none dark:bg-[#22C55E] transition-all duration-500"
                  style={{ width: `${secPct}%` }}
                />
              </div>

              <div className="space-y-2.5 pt-1">
                {section.items.map((item, iIdx) => (
                  <button
                    type="button"
                    key={item.label}
                    onClick={() => toggleItem(sIdx, iIdx)}
                    className="w-full text-left py-3 px-4 rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-[#FAF6F0]/60 dark:bg-white/5 flex items-center justify-between gap-4 hover:bg-[#FAF6F0] dark:hover:bg-white/10 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      {item.done ? (
                        <div className="w-5 h-5 rounded-md bg-[#C2410C] border border-[#C2410C] dark:bg-[#22C55E] dark:border-[#22C55E] text-white flex items-center justify-center shrink-0 shadow-2xs">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                      ) : (
                        <div className="w-5 h-5 rounded-md border-2 border-[#E5E1D8] dark:border-white/20 shrink-0" />
                      )}
                      <span
                        className={cn(
                          'text-sm font-medium truncate',
                          item.done
                            ? 'text-[#1C1510] dark:text-white'
                            : 'text-[#5C544E] dark:text-slate-400'
                        )}
                      >
                        {item.label}
                      </span>
                    </div>

                    <span
                      className={cn(
                        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0',
                        item.difficulty === 'High'
                          ? 'bg-rose-50 text-[#B91C1C] border border-rose-200 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-transparent'
                          : 'bg-[#FEF6E9] text-[#D97706] border border-[#F9E1B8] dark:bg-white/10 dark:text-slate-300 dark:border-transparent'
                      )}
                    >
                      {item.difficulty}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
