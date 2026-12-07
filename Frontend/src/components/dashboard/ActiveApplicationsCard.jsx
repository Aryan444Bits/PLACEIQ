import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Loader2, Briefcase } from 'lucide-react';
import { studentServiceApi } from '../../api/student.api';
import { isDevToken } from '../../lib/tokens';
import { cn } from '../../lib/utils';

export default function ActiveApplicationsCard() {
  const isDevBypass =
    typeof window !== 'undefined' && isDevToken(localStorage.getItem('cs_token'));

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-applications'],
    queryFn: () => studentServiceApi.getMyApplications({ page: 1, limit: 5 }),
    enabled: !isDevBypass,
    retry: false,
  });

  const rawList = Array.isArray(data?.applications)
    ? data.applications
    : Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data)
        ? data
        : [];
  const applications = rawList.slice(0, 5);

  return (
    <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm dark:shadow-none space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-[#1C1510] dark:text-white">
          Active Applications
        </h3>
        <Link
          to="/jobs"
          className="text-xs font-medium text-[#C2410C] dark:text-[#22C55E] hover:underline"
        >
          View jobs
        </Link>
      </div>

      {isLoading && !isDevBypass ? (
        <div className="flex items-center gap-2 py-4 text-sm text-[#5C544E] dark:text-zinc-400">
          <Loader2 className="w-4 h-4 animate-spin text-[#C2410C] dark:text-[#22C55E]" />
          Loading applications...
        </div>
      ) : applications.length === 0 ? (
        <div className="py-6 text-center space-y-2">
          <Briefcase className="w-6 h-6 mx-auto text-[#5C544E]/60 dark:text-zinc-500" />
          <p className="text-sm text-[#5C544E] dark:text-zinc-400">No applications yet.</p>
          <Link
            to="/jobs"
            className="inline-block text-xs font-semibold text-[#C2410C] dark:text-[#22C55E] hover:underline"
          >
            Browse open roles
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-[#E5E1D8]/60 dark:divide-white/[0.06]">
          {applications.map((app) => {
            const role = app.jobId?.title || app.job?.title || app.role || 'Role';
            const company =
              app.jobId?.companyId?.name ||
              app.companyId?.name ||
              app.companyName ||
              app.company ||
              'Company';
            const statusRaw = app.status || 'applied';
            const statusLabel = statusRaw.charAt(0).toUpperCase() + statusRaw.slice(1).replace(/_/g, ' ');
            const isHighlighted = ['shortlisted', 'interviewing', 'offered', 'selected'].includes(
              statusRaw.toLowerCase()
            );

            return (
              <div
                key={app._id || `${role}-${company}`}
                className="py-3 flex items-center justify-between gap-3 border-b border-[#E5E1D8]/60 dark:border-white/[0.06] last:border-0"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl flex shrink-0 items-center justify-center text-xs font-bold shadow-2xs bg-[#FAF6F0] dark:bg-white/[0.08] text-[#1C1510] dark:text-white border border-[#E5E1D8] dark:border-white/10">
                    {company.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1C1510] dark:text-white truncate">
                      {role}
                    </p>
                    <p className="text-xs text-[#5C544E] dark:text-zinc-500 truncate">{company}</p>
                  </div>
                </div>

                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0',
                    isHighlighted
                      ? 'bg-[#FDF6E2] text-[#D97706] border border-[#F8E2A5] dark:bg-[#3B82F6]/15 dark:text-[#60A5FA] dark:border dark:border-[#3B82F6]/30'
                      : 'bg-[#F4F3F1] text-[#5C544E] border border-[#E5E3DF] dark:bg-white/[0.08] dark:text-zinc-300 dark:border dark:border-white/10'
                  )}
                >
                  {statusLabel}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
