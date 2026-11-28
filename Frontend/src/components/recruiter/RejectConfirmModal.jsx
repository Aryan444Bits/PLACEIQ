import { AlertTriangle, X } from 'lucide-react';

export default function RejectConfirmModal({ candidate, onClose, onConfirm, isPending }) {
  if (!candidate) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-[#F43F5E]/15 border border-rose-200 dark:border-[#F43F5E]/30 flex items-center justify-center text-rose-600 dark:text-[#F43F5E] shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Reject Candidate?</h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                This action updates the applicant&apos;s pipeline status.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-slate-600 dark:text-zinc-300 leading-relaxed">
          Are you sure you want to reject <span className="font-semibold text-slate-900 dark:text-white">{candidate.student.name}</span> for{' '}
          <span className="font-semibold text-slate-900 dark:text-white">{candidate.jobTitle}</span>?
        </p>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-sm font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-white/5 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => onConfirm(candidate._id)}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 dark:bg-[#F43F5E] dark:hover:bg-rose-600 text-white text-sm font-semibold transition cursor-pointer disabled:opacity-50"
          >
            {isPending ? 'Rejecting...' : 'Confirm Reject'}
          </button>
        </div>
      </div>
    </div>
  );
}
