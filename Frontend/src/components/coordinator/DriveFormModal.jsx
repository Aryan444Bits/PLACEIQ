import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

const BRANCHES = ['CSE', 'IT', 'ECE', 'EEE', 'ME', 'CE'];

export default function DriveFormModal({ open, initialDrive, companies = [], onClose, onSubmit, isPending }) {
  const [form, setForm] = useState({
    companyId: 'comp-001',
    companyName: 'Vercel',
    title: '',
    roleTitle: '',
    phase: 'Phase 1',
    status: 'Upcoming',
    ctc: '24 LPA',
    deadline: '2026-12-30',
    minCgpa: '7.5',
    maxBacklogs: '0',
    allowedBranches: ['CSE', 'IT', 'ECE'],
    description: '',
  });

  useEffect(() => {
    if (initialDrive) {
      setForm({
        companyId: initialDrive.companyId || companies[0]?._id || 'comp-001',
        companyName: initialDrive.companyName || companies[0]?.name || 'Vercel',
        title: initialDrive.title || '',
        roleTitle: initialDrive.roleTitle || '',
        phase: initialDrive.phase || 'Phase 1',
        status: initialDrive.status || 'Ongoing',
        ctc: initialDrive.ctc || '',
        deadline: initialDrive.deadline || '2026-12-30',
        minCgpa: String(initialDrive.eligibility?.minCgpa ?? 7.5),
        maxBacklogs: String(initialDrive.eligibility?.maxBacklogs ?? 0),
        allowedBranches: initialDrive.eligibility?.allowedBranches || ['CSE', 'IT'],
        description: initialDrive.description || '',
      });
    } else {
      const firstComp = companies[0];
      setForm({
        companyId: firstComp?._id || 'comp-001',
        companyName: firstComp?.name || 'Vercel',
        title: '',
        roleTitle: '',
        phase: 'Phase 1',
        status: 'Ongoing',
        ctc: '24 LPA',
        deadline: '2026-12-30',
        minCgpa: '7.5',
        maxBacklogs: '0',
        allowedBranches: ['CSE', 'IT', 'ECE'],
        description: '',
      });
    }
  }, [initialDrive, open, companies]);

  if (!open) return null;

  const toggleBranch = (b) => {
    setForm((prev) => ({
      ...prev,
      allowedBranches: prev.allowedBranches.includes(b)
        ? prev.allowedBranches.filter((x) => x !== b)
        : [...prev.allowedBranches, b],
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.roleTitle.trim()) return;
    onSubmit({
      companyId: form.companyId,
      companyName: form.companyName,
      title: form.title.trim() || `${form.companyName} Drive`,
      roleTitle: form.roleTitle.trim(),
      phase: form.phase.trim() || 'Phase 1',
      status: form.status,
      ctc: form.ctc.trim() || 'Competitive',
      deadline: form.deadline,
      eligibility: {
        minCgpa: parseFloat(form.minCgpa) || 0,
        maxBacklogs: parseInt(form.maxBacklogs, 10) || 0,
        allowedBranches: form.allowedBranches.length ? form.allowedBranches : ['CSE', 'IT'],
      },
      description: form.description.trim() || 'Campus placement recruitment drive.',
    });
  };

  const inputClass =
    'w-full rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-[#FAF6F0] dark:bg-[#141518] px-3.5 py-2.5 text-sm text-[#1C1510] dark:text-white placeholder:text-[#5C544E]/60 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15 dark:focus:ring-[#22C55E]/40';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-2xl my-8 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.06] pb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {initialDrive ? 'Edit Placement Drive' : 'Create Placement Drive'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Schedule a campus drive and configure student eligibility.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Partner Company
              </label>
              <select
                value={form.companyId}
                onChange={(e) => {
                  const found = companies.find((c) => c._id === e.target.value);
                  setForm({
                    ...form,
                    companyId: e.target.value,
                    companyName: found?.name || form.companyName,
                  });
                }}
                className={inputClass}
              >
                {companies.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Drive Title
              </label>
              <input
                type="text"
                placeholder="e.g., Stripe SWE"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Role Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Software Engineer"
                value={form.roleTitle}
                onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Drive Phase
              </label>
              <input
                type="text"
                placeholder="e.g., Phase 1 / Round 1"
                value={form.phase}
                onChange={(e) => setForm({ ...form, phase: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className={inputClass}
              >
                <option value="Ongoing">Ongoing</option>
                <option value="Starting Tomorrow">Starting Tomorrow</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Evaluation">Evaluation</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                CTC / Stipend
              </label>
              <input
                type="text"
                placeholder="e.g., 28 LPA"
                value={form.ctc}
                onChange={(e) => setForm({ ...form, ctc: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Application Deadline
              </label>
              <input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                  Min CGPA
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={form.minCgpa}
                  onChange={(e) => setForm({ ...form, minCgpa: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                  Max Backlogs
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.maxBacklogs}
                  onChange={(e) => setForm({ ...form, maxBacklogs: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-2">
              Allowed Branches
            </label>
            <div className="flex flex-wrap gap-2">
              {BRANCHES.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => toggleBranch(b)}
                  className={cn(
                    'px-3 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer',
                    form.allowedBranches.includes(b)
                      ? 'bg-[#FDF3EB] text-[#C2410C] border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                      : 'bg-[#FAF6F0] text-[#5C544E] border-[#E5E1D8] dark:bg-white/[0.04] dark:text-zinc-400 dark:border-white/10'
                  )}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
              Description
            </label>
            <textarea
              rows={2}
              placeholder="Drive details, interview rounds, and instructions..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-white/[0.06]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-sm font-semibold text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-5 py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#A83204] focus:ring-2 focus:ring-[#C2410C]/20 dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 text-white text-sm font-semibold transition shadow-sm cursor-pointer disabled:opacity-50"
            >
              {isPending ? 'Saving...' : initialDrive ? 'Update Drive' : 'Create Drive'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
