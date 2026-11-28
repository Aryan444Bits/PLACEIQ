import { useState, useEffect } from 'react';
import { X } from 'lucide-react';

export default function CompanyFormModal({ open, initialCompany, onClose, onSubmit, isPending }) {
  const [form, setForm] = useState({
    name: '',
    industry: 'Technology',
    headquarters: '',
    website: '',
    recruiterContact: '',
  });

  useEffect(() => {
    if (initialCompany) {
      setForm({
        name: initialCompany.name || '',
        industry: initialCompany.industry || 'Technology',
        headquarters: initialCompany.headquarters || '',
        website: initialCompany.website || '',
        recruiterContact: initialCompany.recruiterContact || '',
      });
    } else {
      setForm({
        name: '',
        industry: 'Cloud & Infrastructure',
        headquarters: 'Bengaluru, IN',
        website: '',
        recruiterContact: '',
      });
    }
  }, [initialCompany, open]);

  if (!open) return null;

  const inputClass =
    'w-full rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-[#FAF6F0] dark:bg-[#141518] px-3.5 py-2.5 text-sm text-[#1C1510] dark:text-white placeholder:text-[#5C544E]/60 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15 dark:focus:ring-[#22C55E]/40';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.06] pb-4">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {initialCompany ? 'Edit Partner Company' : 'Add Partner Company'}
          </h3>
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
            if (!form.name.trim()) return;
            onSubmit(form);
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
              Company Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g., Linear"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
              Industry
            </label>
            <input
              type="text"
              value={form.industry}
              onChange={(e) => setForm({ ...form, industry: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
              Headquarters
            </label>
            <input
              type="text"
              value={form.headquarters}
              onChange={(e) => setForm({ ...form, headquarters: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
              Recruiter Contact Email
            </label>
            <input
              type="email"
              placeholder="talent@company.com"
              value={form.recruiterContact}
              onChange={(e) => setForm({ ...form, recruiterContact: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
              Website
            </label>
            <input
              type="url"
              placeholder="https://company.com"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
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
              className="px-5 py-2 rounded-xl bg-[#C2410C] hover:bg-[#A83204] focus:ring-2 focus:ring-[#C2410C]/20 dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {isPending ? 'Saving...' : initialCompany ? 'Save Changes' : 'Add Company'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
