import { useState, useEffect } from 'react';
import { X, Plus } from 'lucide-react';
import { cn } from '../../lib/utils';
import { toISOWithOffset } from '../../lib/date';
import { JOB_STATUS } from '../../lib/enums';
import api, { apiRequest, normalizeApiError } from '../../lib/api';
import CompanySelect, { isValidObjectId } from '../common/CompanySelect';
import FormError from '../common/FormError';

const BRANCHES = ['CSE', 'IT', 'ECE', 'EEE', 'ME', 'CE'];

function toDateInputValue(isoOrDate) {
  if (!isoOrDate) return '2026-12-30';
  const str = String(isoOrDate);
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? '2026-12-30' : d.toISOString().slice(0, 10);
}

export default function JobFormModal({
  open,
  initialJob,
  onClose,
  onSubmit,
  onPublish,
  onCloseJob,
  isPending,
  error: externalError = null,
}) {
  const [form, setForm] = useState({
    companyId: '',
    driveId: '',
    title: '',
    jobType: 'full_time',
    workplaceType: 'hybrid',
    location: 'Bengaluru, IN',
    salaryMin: '',
    salaryMax: '',
    currency: 'LPA',
    deadline: '2026-12-30',
    description: '',
    minCgpa: '7.5',
    allowedBranches: ['CSE', 'IT'],
    requiredSkills: ['React', 'Node.js'],
  });
  const [skillInput, setSkillInput] = useState('');
  const [localError, setLocalError] = useState(null);
  const [statusPending, setStatusPending] = useState(false);

  useEffect(() => {
    setLocalError(null);
    if (initialJob) {
      const rawCompanyId =
        typeof initialJob.companyId === 'object'
          ? initialJob.companyId?._id || initialJob.companyId?.id
          : initialJob.companyId || initialJob.company?._id || initialJob.company?.id || '';
      setForm({
        companyId: isValidObjectId(String(rawCompanyId)) ? String(rawCompanyId) : '',
        driveId: initialJob.driveId ? String(initialJob.driveId) : '',
        title: initialJob.title || '',
        jobType: String(initialJob.jobType || 'full_time').toLowerCase(),
        workplaceType: String(initialJob.workplaceType || 'hybrid').toLowerCase(),
        location: initialJob.location || '',
        salaryMin: initialJob.salaryRange?.min ?? '',
        salaryMax: initialJob.salaryRange?.max ?? '',
        currency: initialJob.salaryRange?.currency || 'LPA',
        deadline: toDateInputValue(initialJob.deadline),
        description: initialJob.description || '',
        minCgpa: String(initialJob.eligibilityCriteria?.minCgpa ?? 7.0),
        allowedBranches: initialJob.eligibilityCriteria?.allowedBranches || ['CSE', 'IT'],
        requiredSkills: initialJob.requiredSkills || [],
      });
    } else {
      setForm({
        companyId: '',
        driveId: '',
        title: '',
        jobType: 'full_time',
        workplaceType: 'hybrid',
        location: 'Bengaluru, IN',
        salaryMin: '18',
        salaryMax: '24',
        currency: 'LPA',
        deadline: '2026-12-30',
        description: '',
        minCgpa: '7.5',
        allowedBranches: ['CSE', 'IT', 'ECE'],
        requiredSkills: ['React', 'TypeScript'],
      });
    }
  }, [initialJob, open]);

  if (!open) return null;

  const toggleBranch = (branch) => {
    setForm((prev) => ({
      ...prev,
      allowedBranches: prev.allowedBranches.includes(branch)
        ? prev.allowedBranches.filter((b) => b !== branch)
        : [...prev.allowedBranches, branch],
    }));
  };

  const addSkill = () => {
    const trimmed = skillInput.trim();
    if (!trimmed || form.requiredSkills.includes(trimmed)) return;
    setForm((prev) => ({ ...prev, requiredSkills: [...prev.requiredSkills, trimmed] }));
    setSkillInput('');
  };

  const removeSkill = (skill) => {
    setForm((prev) => ({
      ...prev,
      requiredSkills: prev.requiredSkills.filter((s) => s !== skill),
    }));
  };

  const handleStatusAction = async (action) => {
    const jobId = initialJob?._id || initialJob?.id;
    if (!jobId) return;
    setLocalError(null);
    setStatusPending(true);
    try {
      if (action === 'publish') {
        if (onPublish) {
          await onPublish(jobId);
        } else {
          await apiRequest(api.patch(`/jobs/${jobId}/publish`));
        }
      } else {
        if (onCloseJob) {
          await onCloseJob(jobId);
        } else {
          await apiRequest(api.patch(`/jobs/${jobId}/close`));
        }
      }
      onClose?.();
    } catch (err) {
      setLocalError(err.normalized || normalizeApiError(err));
    } finally {
      setStatusPending(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fieldErrors = {};
    if (!form.title.trim()) fieldErrors.title = 'Job title is required.';
    if (!form.companyId && !form.driveId.trim()) {
      fieldErrors.companyId = 'Select a company or provide a valid Drive ID.';
    }
    const deadlineIso = toISOWithOffset(form.deadline);
    if (!deadlineIso) {
      fieldErrors.deadline = 'Valid application deadline is required.';
    }

    if (Object.keys(fieldErrors).length > 0) {
      setLocalError({ message: 'Please fix the highlighted fields.', fieldErrors });
      return;
    }

    setLocalError(null);

    const payload = {
      title: form.title.trim(),
      jobType: String(form.jobType).toLowerCase(),
      workplaceType: String(form.workplaceType).toLowerCase(),
      location: form.location.trim() || 'Remote',
      salaryRange: {
        min: Number(form.salaryMin) || 0,
        max: Number(form.salaryMax) || 0,
        currency: form.currency,
      },
      deadline: deadlineIso,
      description: form.description.trim() || 'Campus recruitment role.',
      eligibilityCriteria: {
        minCgpa: parseFloat(form.minCgpa) || 0,
        allowedBranches: form.allowedBranches.length ? form.allowedBranches : ['CSE', 'IT'],
        allowedBatches: [2026, 2027],
      },
      requiredSkills: form.requiredSkills.length ? form.requiredSkills : ['Problem Solving'],
    };

    if (isValidObjectId(form.companyId)) {
      payload.companyId = form.companyId;
    }
    if (isValidObjectId(form.driveId.trim())) {
      payload.driveId = form.driveId.trim();
    }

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
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-2xl my-8 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.06] pb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {initialJob ? 'Edit Job Posting' : 'Post New Job'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Define role details, compensation, and student eligibility criteria.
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
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Job Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Software Engineer"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputClass}
              />
              <FormError error={activeError} field="title" />
            </div>

            <CompanySelect
              value={form.companyId}
              onChange={(companyId) => setForm({ ...form, companyId })}
              required={!form.driveId.trim()}
              error={activeError}
              field="companyId"
              className={inputClass}
            />

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Drive ID (optional)
              </label>
              <input
                type="text"
                placeholder="24-char ObjectId"
                value={form.driveId}
                onChange={(e) => setForm({ ...form, driveId: e.target.value })}
                className={inputClass}
              />
              <FormError error={activeError} field="driveId" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Role Type
              </label>
              <select
                value={form.jobType}
                onChange={(e) => setForm({ ...form, jobType: e.target.value })}
                className={inputClass}
              >
                <option value="full_time">Full-Time</option>
                <option value="internship">Internship</option>
                <option value="contract">Contract</option>
              </select>
              <FormError error={activeError} field="jobType" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Workplace Mode
              </label>
              <select
                value={form.workplaceType}
                onChange={(e) => setForm({ ...form, workplaceType: e.target.value })}
                className={inputClass}
              >
                <option value="hybrid">Hybrid</option>
                <option value="on_site">On-Site</option>
                <option value="remote">Remote</option>
              </select>
              <FormError error={activeError} field="workplaceType" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Location
              </label>
              <input
                type="text"
                placeholder="e.g., Bengaluru, IN"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className={inputClass}
              />
              <FormError error={activeError} field="location" />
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
              <FormError error={activeError} field="deadline" />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                  Min CTC
                </label>
                <input
                  type="number"
                  value={form.salaryMin}
                  onChange={(e) => setForm({ ...form, salaryMin: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                  Max CTC
                </label>
                <input
                  type="number"
                  value={form.salaryMax}
                  onChange={(e) => setForm({ ...form, salaryMax: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                  Unit
                </label>
                <select
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  className={inputClass}
                >
                  <option value="LPA">LPA</option>
                  <option value="INR">INR</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
                Minimum CGPA
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="10"
                value={form.minCgpa}
                onChange={(e) => setForm({ ...form, minCgpa: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-2">
              Allowed Branches
            </label>
            <div className="flex flex-wrap gap-2">
              {BRANCHES.map((branch) => {
                const active = form.allowedBranches.includes(branch);
                return (
                  <button
                    key={branch}
                    type="button"
                    onClick={() => toggleBranch(branch)}
                    className={cn(
                      'px-3 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer',
                      active
                        ? 'bg-[#FDF3EB] text-[#C2410C] border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                        : 'bg-[#FAF6F0] text-[#5C544E] border-[#E5E1D8] dark:bg-white/[0.04] dark:text-zinc-400 dark:border-white/10'
                    )}
                  >
                    {branch}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
              Required Skills
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                placeholder="Add skill & press Enter..."
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSkill();
                  }
                }}
                className={inputClass}
              />
              <button
                type="button"
                onClick={addSkill}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {form.requiredSkills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 dark:bg-white/[0.06] dark:text-zinc-300 dark:border dark:border-white/10"
                >
                  {skill}
                  <button
                    type="button"
                    onClick={() => removeSkill(skill)}
                    className="text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
              Role Description
            </label>
            <textarea
              rows={3}
              placeholder="Key responsibilities and expectations..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputClass}
            />
            <FormError error={activeError} field="description" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-white/[0.06]">
            {initialJob ? (
              <div className="flex items-center gap-2">
                {initialJob.status !== JOB_STATUS.PUBLISHED && (
                  <button
                    type="button"
                    disabled={statusPending}
                    onClick={() => handleStatusAction('publish')}
                    className="px-3.5 py-2 rounded-xl border border-emerald-200 dark:border-emerald-500/30 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 cursor-pointer disabled:opacity-50"
                  >
                    Publish Job
                  </button>
                )}
                {initialJob.status !== JOB_STATUS.CLOSED && (
                  <button
                    type="button"
                    disabled={statusPending}
                    onClick={() => handleStatusAction('close')}
                    className="px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-500/30 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                  >
                    Close Job
                  </button>
                )}
              </div>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-sm font-semibold text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-white/5 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="px-5 py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#A83204] focus:ring-2 focus:ring-[#C2410C]/20 dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 text-white text-sm font-semibold transition shadow-sm cursor-pointer disabled:opacity-50"
              >
                {isPending ? 'Saving...' : initialJob ? 'Save Changes' : 'Create Job'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
