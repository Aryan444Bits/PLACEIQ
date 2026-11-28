import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, Save, CheckCircle2 } from 'lucide-react';
import { recruiterApi } from '../../api/recruiter.api';

export default function RecruiterSettingsPage() {
  const queryClient = useQueryClient();
  const [savedToast, setSavedToast] = useState(false);

  const { data: settings } = useQuery({
    queryKey: ['recruiter-settings'],
    queryFn: recruiterApi.getCompanySettings,
  });

  const [form, setForm] = useState({
    companyName: '',
    industry: '',
    website: '',
    headquarters: '',
    recruiterName: '',
    recruiterEmail: '',
    autoRejectBelowScore: 45,
  });

  useEffect(() => {
    if (settings) {
      setForm({
        companyName: settings.companyName || '',
        industry: settings.industry || '',
        website: settings.website || '',
        headquarters: settings.headquarters || '',
        recruiterName: settings.recruiterName || '',
        recruiterEmail: settings.recruiterEmail || '',
        autoRejectBelowScore: settings.autoRejectBelowScore ?? 45,
      });
    }
  }, [settings]);

  const mutation = useMutation({
    mutationFn: recruiterApi.updateCompanySettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruiter-settings'] });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3000);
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
          Company & Recruiter Settings
        </h1>
        <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
          Configure organization details and AI candidate screening preferences.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-5"
      >
        <div className="flex items-center gap-2.5 pb-4 border-b border-[#E5E1D8]/60 dark:border-white/10">
          <Building2 className="w-5 h-5 text-[#C2410C] dark:text-[#22C55E]" />
          <h2 className="text-base font-semibold text-[#1C1510] dark:text-white">
            Organization Profile
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#5C544E] dark:text-zinc-400 mb-1.5">
              Company Name
            </label>
            <input
              type="text"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C544E] dark:text-zinc-400 mb-1.5">
              Industry
            </label>
            <input
              type="text"
              value={form.industry}
              onChange={(e) => setForm({ ...form, industry: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C544E] dark:text-zinc-400 mb-1.5">
              Website
            </label>
            <input
              type="text"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C544E] dark:text-zinc-400 mb-1.5">
              Headquarters
            </label>
            <input
              type="text"
              value={form.headquarters}
              onChange={(e) => setForm({ ...form, headquarters: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15"
            />
          </div>
        </div>

        <div className="pt-2 flex items-center justify-between gap-4">
          {savedToast ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C2410C] dark:text-[#22C55E]">
              <CheckCircle2 className="w-4 h-4" /> Settings saved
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
            {mutation.isPending ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>
    </div>
  );
}
