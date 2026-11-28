import { cn } from '../../lib/utils';

const applications = [
  {
    role: 'Frontend Engineer',
    company: 'Vercel',
    status: 'Shortlisted',
    logoBg: 'bg-black text-white',
    logoText: '▲',
  },
  {
    role: 'Software Intern',
    company: 'Stripe',
    status: 'Applied',
    logoBg: 'bg-[#635bff] text-white',
    logoText: 'S',
  },
  {
    role: 'Software Engineer',
    company: 'Supabase',
    status: 'Applied',
    logoBg: 'bg-[#3ecf8e] text-slate-900',
    logoText: '⚡',
  },
];

export default function ActiveApplicationsCard() {
  return (
    <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm dark:shadow-none space-y-4">
      <h3 className="text-base font-semibold text-[#1C1510] dark:text-white">
        Active Applications
      </h3>

      <div className="divide-y divide-[#E5E1D8]/60 dark:divide-white/[0.06]">
        {applications.map((app) => (
          <div key={`${app.role}-${app.company}`} className="py-3 flex items-center justify-between gap-3 border-b border-[#E5E1D8]/60 dark:border-white/[0.06] last:border-0">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={cn(
                  'w-10 h-10 rounded-xl flex shrink-0 items-center justify-center text-xs font-bold shadow-2xs',
                  app.logoBg
                )}
              >
                {app.logoText}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#1C1510] dark:text-white truncate">
                  {app.role}
                </p>
                <p className="text-xs text-[#5C544E] dark:text-zinc-500">
                  {app.company}
                </p>
              </div>
            </div>

            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0',
                app.status === 'Shortlisted'
                  ? 'bg-[#FDF6E2] text-[#D97706] border border-[#F8E2A5] dark:bg-[#3B82F6]/15 dark:text-[#60A5FA] dark:border dark:border-[#3B82F6]/30'
                  : 'bg-[#F4F3F1] text-[#5C544E] border border-[#E5E3DF] dark:bg-white/[0.08] dark:text-zinc-300 dark:border dark:border-white/10'
              )}
            >
              {app.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
