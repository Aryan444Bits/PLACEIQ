import { useQuery } from '@tanstack/react-query';
import { Megaphone, Bell, Clock, Info } from 'lucide-react';
import { coordinatorApi } from '../../api/coordinator.api';

export default function AlertsPage() {
  const { data: alerts = [], isLoading } = useQuery({
    queryKey: ['coordinator-alerts'],
    queryFn: coordinatorApi.getAlerts,
  });

  return (
    <div className="max-w-5xl mx-auto w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
            Campus Broadcasts & Alerts
          </h1>
          <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
            Send real-time drive reminders, shortlists, and deadline notices to students.
          </p>
        </div>
        <button
          type="button"
          disabled
          title="Coming soon — awaiting backend broadcast endpoint"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[#C2410C] text-white dark:bg-white dark:text-[#09090B] opacity-50 cursor-not-allowed shrink-0"
        >
          <Megaphone className="w-4 h-4" />
          New Broadcast
        </button>
      </div>

      <div className="flex items-center gap-2.5 rounded-xl border border-[#FAD3B4] bg-[#FDF3EB] px-4 py-3 text-xs font-medium text-[#C2410C] dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
        <Info className="w-4 h-4 shrink-0" />
        <span>Campus broadcast creation is coming soon — awaiting backend broadcast endpoint.</span>
      </div>

      <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl divide-y divide-[#E5E1D8]/60 dark:divide-white/10">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#5C544E] dark:text-zinc-400">
            Loading broadcasts...
          </div>
        ) : (
          alerts.map((alert) => (
            <div key={alert._id} className="p-5 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-xl bg-[#FFF0E6] dark:bg-[#22C55E]/15 flex items-center justify-center text-[#C2410C] dark:text-[#22C55E] shrink-0 mt-0.5">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#1C1510] dark:text-white">
                      {alert.title}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#FAF6F0] text-[#5C544E] border border-[#E5E1D8] dark:bg-white/10 dark:text-zinc-300 dark:border-white/10">
                      {alert.audience}
                    </span>
                  </div>
                  <p className="text-xs text-[#5C544E] dark:text-zinc-300 mt-1">{alert.message}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs text-[#5C544E] dark:text-zinc-400 shrink-0">
                <Clock className="w-3.5 h-3.5" />
                {alert.sentAt}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
