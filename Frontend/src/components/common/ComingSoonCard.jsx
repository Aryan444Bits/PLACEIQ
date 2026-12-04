import { Clock } from 'lucide-react';

export default function ComingSoonCard({
  title = 'Coming Soon',
  description = 'This module is awaiting backend endpoint integration.',
}) {
  return (
    <div className="max-w-3xl mx-auto w-full rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-8 text-center space-y-3 shadow-sm">
      <div className="mx-auto w-11 h-11 rounded-xl bg-[#FDF3EB] dark:bg-white/5 flex items-center justify-center text-[#C2410C] dark:text-[#22C55E]">
        <Clock className="w-5 h-5" />
      </div>
      <h2 className="text-lg font-semibold text-[#1C1510] dark:text-white">{title}</h2>
      <p className="text-sm text-[#5C544E] dark:text-zinc-400 max-w-md mx-auto">{description}</p>
    </div>
  );
}
