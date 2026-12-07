import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { toISOWithOffset } from '../../lib/date';
import { DRIVE_STATUS, DRIVE_STATUS_TO_VALUE, toBackendEnum } from '../../lib/enums';
import { normalizeApiError } from '../../lib/api';
import CompanySelect, { isValidObjectId } from '../common/CompanySelect';
import FormError from '../common/FormError';

const BRANCHES = ['CSE', 'IT', 'ECE', 'EEE', 'ME', 'CE'];

function toDateTimeLocalValue(isoOrDate, fallback) {
  if (!isoOrDate) return fallback;
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return fallback;
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function DriveFormModal({
  open,
  initialDrive,
  onClose,
  onSubmit,
  isPending,
  error: externalError = null,
}) {
  const [form, setForm] = useState({
    companyId: '',
    title: '',
    institution: '',
    status: DRIVE_STATUS.PLANNED,
    startsAt: '2026-12-15T09:00',
    endsAt: '2026-12-30T18:00',
    minCgpa: '7.5',
    maxBacklogs: '0',
    allowedBranches: ['CSE', 'IT', 'ECE'],
    description: '',
  });
  const [localError, setLocalError] = useState(null);

  useEffect(() => {
    setLocalError(null);
    if (initialDrive) {
      const rawCompanyId =
        typeof initialDrive.companyId === 'object'
          ? initialDrive.companyId?._id || initialDrive.companyId?.id
          : initialDrive.companyId || '';
      setForm({
        companyId: isValidObjectId(String(rawCompanyId)) ? String(rawCompanyId) : '',
        title: initialDrive.title || '',
        institution: initialDrive.institution || '',
        status: toBackendEnum(DRIVE_STATUS_TO_VALUE, initialDrive.status, DRIVE_STATUS.PLANNED),
        startsAt: toDateTimeLocalValue(initialDrive.startsAt, '2026-12-15T09:00'),
        endsAt: toDateTimeLocalValue(initialDrive.endsAt, '2026-12-30T18:00'),
        minCgpa: String(
          initialDrive.eligibilityCriteria?.minCgpa ?? initialDrive.eligibility?.minCgpa ?? 7.5
        ),
        maxBacklogs: String(
          initialDrive.eligibilityCriteria?.maxActiveBacklogs ??
            initialDrive.eligibility?.maxBacklogs ??
            0
        ),
        allowedBranches:
          initialDrive.eligibilityCriteria?.allowedBranches ||
          initialDrive.eligibility?.allowedBranches ||
          ['CSE', 'IT'],
        description: initialDrive.description || '',
      });
    } else {
      setForm({
        companyId: '',
        title: '',
        institution: '',
        status: DRIVE_STATUS.PLANNED,
        startsAt: '2026-12-15T09:00',
        endsAt: '2026-12-30T18:00',
        minCgpa: '7.5',
        maxBacklogs: '0',
        allowedBranches: ['CSE', 'IT', 'ECE'],
        description: '',
      });
    }
  }, [initialDrive, open]);

  if (!open) return null;

  const toggleBranch = (b) => {
    setForm((prev) => ({
      ...prev,
      allowedBranches: prev.allowedBranches.includes(b)
        ? prev.allowedBranches.filter((x) => x !== b)
        : [...prev.allowedBranches, b],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fieldErrors = {};
    if (!form.title.trim()) fieldErrors.title = 'Drive title is required.';
    if (!form.institution.trim()) fieldErrors.institution = 'Institution is required.';
    if (!isValidObjectId(form.companyId)) {
      fieldErrors.companyId = 'Please select a valid partner company.';
    }
    const startsIso = toISOWithOffset(form.startsAt);
    const endsIso = toISOWithOffset(form.endsAt);
    if (!startsIso) fieldErrors.startsAt = 'Valid start date/time is required.';
    if (!endsIso) fieldErrors.endsAt = 'Valid end date/time is required.';

    if (Object.keys(fieldErrors).length > 0) {
      setLocalError({ message: 'Please fix the highlighted fields.', fieldErrors });
      return;
    }

    setLocalError(null);

    const payload = {
      companyId: form.companyId,
      title: form.title.trim(),
      institution: form.institution.trim(),
      status: toBackendEnum(DRIVE_STATUS_TO_VALUE, form.status, DRIVE_STATUS.PLANNED),
      startsAt: startsIso,
      endsAt: endsIso,
      eligibilityCriteria: {
        minCgpa: parseFloat(form.minCgpa) || 0,
        maxActiveBacklogs: parseInt(form.maxBacklogs, 10) || 0,
        allowedBranches: form.allowedBranches.length ? form.allowedBranches : ['CSE', 'IT'],
        allowedBatches: [2026, 2027],
      },
      description: form.description.trim() || 'Campus placement recruitment drive.',
    };

    try {
      await onSubmit(payload);
    } catch (err) {
      setLocalError(err.normalized || normalizeApiError(err));
    }
  };

  const activeError = localError || (externalError ? normalizeApiError(externalError) : null);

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

        <FormError error={activeError} />

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <CompanySelect
              label="Partner Company"
              required
              value={form.companyId}
              onChange={(companyId) => setForm({ ...form, companyId })}
              error={activeError}
              field="companyId"
              className={inputClass}
            />

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Drive Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Stripe SWE Campus Drive"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputClass}
              />
              <FormError error={activeError} field="title" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Institution *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., IIT Delhi / Main Campus"
                value={form.institution}
                onChange={(e) => setForm({ ...form, institution: e.target.value })}
                className={inputClass}
              />
              <FormError error={activeError} field="institution" />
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
                <option value="planned">Planned</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <FormError error={activeError} field="status" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Starts At *
              </label>
              <input
                type="datetime-local"
                required
                value={form.startsAt}
                onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                className={inputClass}
              />
              <FormError error={activeError} field="startsAt" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Ends At *
              </label>
              <input
                type="datetime-local"
                required
                value={form.endsAt}
                onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
                className={inputClass}
              />
              <FormError error={activeError} field="endsAt" />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:col-span-2">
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
            <FormError error={activeError} field="description" />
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
