import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Settings, Save, CheckCircle2 } from 'lucide-react';
import { adminApi } from '../../api/admin.api';

export default function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(false);

  const { data: settings } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: adminApi.getPlatformSettings,
  });

  const [form, setForm] = useState({
    maintenanceMode: false,
    allowOpenRegistration: true,
    requireRecruiterApproval: true,
    aiRateLimitPerHour: 60,
  });

  useEffect(() => {
    if (settings) {
      setForm({
        maintenanceMode: Boolean(settings.maintenanceMode),
        allowOpenRegistration: Boolean(settings.allowOpenRegistration),
        requireRecruiterApproval: Boolean(settings.requireRecruiterApproval),
        aiRateLimitPerHour: settings.aiRateLimitPerHour ?? 60,
      });
    }
  }, [settings]);

  const mutation = useMutation({
    mutationFn: adminApi.updatePlatformSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    mutation.mutate(form);
  };

  return (
    <div className="max-w-4xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
          Platform Settings
        </h1>
        <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
          Configure global registration policies, maintenance mode, and AI usage quotas.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-5"
      >
        <div className="flex items-center gap-2.5 pb-4 border-b border-[#E5E1D8]/60 dark:border-white/10">
          <Settings className="w-5 h-5 text-[#C2410C] dark:text-[#22C55E]" />
          <h2 className="text-base font-semibold text-[#1C1510] dark:text-white">
            System Controls
          </h2>
        </div>

        <label className="flex items-center justify-between p-4 rounded-xl border border-[#E5E1D8] dark:border-white/10 cursor-pointer">
          <div>
            <p className="text-sm font-medium text-[#1C1510] dark:text-white">
              Require Recruiter & Coordinator Approval
            </p>
            <p className="text-xs text-[#5C544E] dark:text-zinc-400">
              Hold new recruiter/coordinator accounts in the approval queue until verified
            </p>
          </div>
          <input
            type="checkbox"
            checked={form.requireRecruiterApproval}
            onChange={(e) => setForm({ ...form, requireRecruiterApproval: e.target.checked })}
            className="w-4 h-4 accent-[#C2410C] dark:accent-[#22C55E]"
          />
        </label>

        <label className="flex items-center justify-between p-4 rounded-xl border border-[#E5E1D8] dark:border-white/10 cursor-pointer">
          <div>
            <p className="text-sm font-medium text-[#1C1510] dark:text-white">
              Allow Open Student Registration
            </p>
            <p className="text-xs text-[#5C544E] dark:text-zinc-400">
              Permit students to self-register with university email addresses
            </p>
          </div>
          <input
            type="checkbox"
            checked={form.allowOpenRegistration}
            onChange={(e) => setForm({ ...form, allowOpenRegistration: e.target.checked })}
            className="w-4 h-4 accent-[#C2410C] dark:accent-[#22C55E]"
          />
        </label>

        <div className="p-4 rounded-xl border border-[#E5E1D8] dark:border-white/10 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#1C1510] dark:text-white">
              AI Interview & Sandbox Rate Limit (req/hr)
            </p>
            <p className="text-xs text-[#5C544E] dark:text-zinc-400">
              Maximum OpenRouter and Judge0 calls per student per hour
            </p>
          </div>
          <input
            type="number"
            value={form.aiRateLimitPerHour}
            onChange={(e) =>
              setForm({ ...form, aiRateLimitPerHour: Number(e.target.value) || 60 })
            }
            className="w-24 px-3 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white text-right"
          />
        </div>

        <div className="pt-2 flex items-center justify-between">
          {saved ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C2410C] dark:text-[#22C55E]">
              <CheckCircle2 className="w-4 h-4" /> Settings updated
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={mutation.isPending}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 transition-colors"
          >
            <Save className="w-4 h-4" />
            {mutation.isPending ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
