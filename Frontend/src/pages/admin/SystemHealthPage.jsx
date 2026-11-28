import { useQuery } from '@tanstack/react-query';
import { Server, Activity } from 'lucide-react';
import { adminApi } from '../../api/admin.api';

export default function SystemHealthPage() {
  const { data: services = [], isLoading } = useQuery({
    queryKey: ['admin-health'],
    queryFn: adminApi.getSystemHealth,
  });

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
          System Health & Telemetry
        </h1>
        <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
          Real-time status of database clusters, code execution sandboxes, and AI gateways.
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 rounded-2xl bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {services.map((svc) => (
            <div
              key={svc.id}
              className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FFF0E6] dark:bg-[#22C55E]/15 flex items-center justify-center text-[#C2410C] dark:text-[#22C55E]">
                    <Server className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-[#1C1510] dark:text-white">
                      {svc.name}
                    </h3>
                    <p className="text-xs text-[#5C544E] dark:text-zinc-400">{svc.region}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C2410C] dark:bg-[#22C55E] animate-pulse" />
                  {svc.status}
                </span>
              </div>

              <div className="pt-3 border-t border-[#E5E1D8]/60 dark:border-white/10 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#5C544E] dark:text-zinc-400">
                  <Activity className="w-3.5 h-3.5 text-[#C2410C] dark:text-[#22C55E]" />
                  Latency: <strong className="text-[#1C1510] dark:text-white">{svc.metric}</strong>
                </span>
                <span className="text-[#5C544E] dark:text-zinc-400">Uptime: {svc.uptime}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
