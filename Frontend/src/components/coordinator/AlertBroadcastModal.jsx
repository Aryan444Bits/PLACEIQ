import { X } from 'lucide-react';

export default function AlertBroadcastModal({ open, onClose }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.06] pb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Broadcast Campus Alert</h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Send an immediate notification to students or recruiters.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl border border-[#FAD3B4] bg-[#FDF3EB] px-4 py-3 text-xs font-medium text-[#C2410C] dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          Coming soon — awaiting backend broadcast endpoint.
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-white/[0.06]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-sm font-semibold text-slate-700 dark:text-zinc-300 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
