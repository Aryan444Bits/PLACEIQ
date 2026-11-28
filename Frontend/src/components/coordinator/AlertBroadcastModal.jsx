import { useState } from 'react';
import { X, Send } from 'lucide-react';

export default function AlertBroadcastModal({ open, onClose, onSubmit, isPending }) {
  const [form, setForm] = useState({
    title: '',
    audience: 'All Students',
    category: 'Drive Update',
    message: '',
  });

  if (!open) return null;

  const inputClass =
    'w-full rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-[#FAF6F0] dark:bg-[#141518] px-3.5 py-2.5 text-sm text-[#1C1510] dark:text-white placeholder:text-[#5C544E]/60 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15 dark:focus:ring-[#22C55E]/40';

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

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.title.trim() || !form.message.trim()) return;
            onSubmit(form);
            setForm({ title: '', audience: 'All Students', category: 'Drive Update', message: '' });
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
              Announcement Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g., Vercel Phase 2 Shortlist Published"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Target Audience
              </label>
              <select
                value={form.audience}
                onChange={(e) => setForm({ ...form, audience: e.target.value })}
                className={inputClass}
              >
                <option value="All Students">All Students</option>
                <option value="Eligible Cohort">Eligible Cohort</option>
                <option value="Recruiters">Recruiters</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className={inputClass}
              >
                <option value="Drive Update">Drive Update</option>
                <option value="Deadline Reminder">Deadline Reminder</option>
                <option value="Coding Challenge">Coding Challenge</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
              Message *
            </label>
            <textarea
              rows={3}
              required
              placeholder="Write your announcement details..."
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-sm font-semibold text-slate-700 dark:text-zinc-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-5 py-2 rounded-xl bg-[#C2410C] hover:bg-[#A83204] focus:ring-2 focus:ring-[#C2410C]/20 dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {isPending ? 'Sending...' : 'Send Alert'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
