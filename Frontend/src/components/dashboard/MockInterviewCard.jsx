import { useNavigate } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';

export default function MockInterviewCard() {
  const navigate = useNavigate();

  return (
    <div className="rounded-2xl p-6 bg-gradient-to-br from-[#1C100A] via-[#2D1B11] to-[#0D0805] dark:bg-none dark:bg-[#0E1014] text-white border border-[#2D1B11] dark:border-[#22C55E]/25 shadow-md dark:shadow-none space-y-4">
      <div className="flex items-center gap-2 text-[#EA580C] dark:text-[#22C55E]">
        <Sparkles className="w-4 h-4" />
        <span className="text-xs font-semibold uppercase tracking-wider">AI Spotlight</span>
      </div>
      <div>
        <h3 className="text-lg font-semibold text-white dark:text-white">
          AI Mock Interview
        </h3>
        <p className="text-sm text-stone-300 dark:text-zinc-400 mt-1 leading-relaxed">
          Prepare for technical &amp; behavioral roles with AI-driven mock interviews. Instant scoring &amp; actionable feedback.
        </p>
      </div>

      <button
        onClick={() => navigate('/mock-interview')}
        className="w-full px-5 py-3 rounded-xl bg-white text-[#1C100A] font-semibold flex items-center justify-between hover:bg-zinc-100 dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 transition shadow-sm cursor-pointer"
      >
        <span>Start Interview</span>
        <ArrowRight className="w-4 h-4 text-[#1C100A] dark:text-[#09090B]" />
      </button>
    </div>
  );
}
