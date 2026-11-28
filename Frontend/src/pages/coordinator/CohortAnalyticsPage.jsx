import { useQuery } from '@tanstack/react-query';
import { BarChart3, TrendingUp } from 'lucide-react';
import { coordinatorApi } from '../../api/coordinator.api';

export default function CohortAnalyticsPage() {
  const { data: analytics, isLoading } = useQuery({
    queryKey: ['coordinator-analytics'],
    queryFn: coordinatorApi.getAnalyticsData,
  });

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
          Cohort Analytics
        </h1>
        <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
          Branch-wise placement conversion and student readiness benchmarks.
        </p>
      </div>

      {isLoading ? (
        <div className="h-64 rounded-2xl bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2.5">
              <BarChart3 className="w-5 h-5 text-[#C2410C] dark:text-[#22C55E]" />
              <h2 className="text-base font-semibold text-[#1C1510] dark:text-white">
                Placement Rate by Branch
              </h2>
            </div>

            <div className="space-y-4">
              {(analytics?.branchPlacement || []).map((row) => (
                <div key={row.branch} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1C1510] dark:text-white">
                      {row.branch} ({row.placed}/{row.total} placed)
                    </span>
                    <span className="font-semibold text-[#C2410C] dark:text-[#22C55E]">
                      {row.rate}%
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#FAF6F0] dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#C2410C] to-[#EA580C] dark:from-[#22C55E] dark:to-[#10B981]"
                      style={{ width: `${row.rate}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2.5">
              <TrendingUp className="w-5 h-5 text-[#C2410C] dark:text-[#22C55E]" />
              <h2 className="text-base font-semibold text-[#1C1510] dark:text-white">
                Readiness Funnel
              </h2>
            </div>

            <div className="space-y-4">
              {(analytics?.readinessFunnel || []).map((item) => (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#1C1510] dark:text-zinc-200">{item.label}</span>
                    <span className="font-semibold text-[#C2410C] dark:text-[#22C55E]">
                      {item.pct}%
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#FAF6F0] dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#C2410C] to-[#EA580C] dark:from-[#22C55E] dark:to-[#10B981]"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
