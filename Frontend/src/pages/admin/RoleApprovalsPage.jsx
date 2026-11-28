import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, X, ShieldCheck } from 'lucide-react';
import { adminApi } from '../../api/admin.api';

export default function RoleApprovalsPage() {
  const queryClient = useQueryClient();

  const { data: approvals = [], isLoading } = useQuery({
    queryKey: ['admin-approvals'],
    queryFn: adminApi.getPendingApprovals,
  });

  const approveMutation = useMutation({
    mutationFn: adminApi.approveUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (id) => adminApi.rejectUser(id, 'Verification declined'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    },
  });

  return (
    <div className="max-w-5xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
          Role Approvals
        </h1>
        <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
          Review recruiter and placement coordinator verification requests.
        </p>
      </div>

      <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl divide-y divide-[#E5E1D8]/60 dark:divide-white/10">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#5C544E] dark:text-zinc-400">
            Loading verification queue...
          </div>
        ) : approvals.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <ShieldCheck className="w-8 h-8 text-[#C2410C] dark:text-[#22C55E] mx-auto" />
            <p className="text-sm font-medium text-[#1C1510] dark:text-white">Queue is clear</p>
            <p className="text-xs text-[#5C544E] dark:text-zinc-400">
              All pending recruiter and coordinator requests have been processed.
            </p>
          </div>
        ) : (
          approvals.map((req) => (
            <div
              key={req._id}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="text-sm font-semibold text-[#1C1510] dark:text-white">{req.name}</h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                      req.status === 'verified'
                        ? 'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                        : 'bg-amber-50 text-[#D97706] border border-amber-200 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30'
                    }`}
                  >
                    {req.status === 'verified' ? 'Verified' : 'Pending'}
                  </span>
                </div>
                <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-1">
                  Requested <span className="font-medium">{req.role}</span> at{' '}
                  <span className="font-medium">{req.organization}</span> · {req.email}
                </p>
              </div>

              {req.status !== 'verified' && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => approveMutation.mutate(req._id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-[#22C55E] dark:text-[#09090B] dark:hover:bg-[#16A34A]"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve
                  </button>
                  <button
                    onClick={() => rejectMutation.mutate(req._id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-rose-50 text-[#B91C1C] border border-rose-200 hover:bg-rose-100 dark:bg-[#F43F5E]/10 dark:text-[#F43F5E] dark:border-[#F43F5E]/30"
                  >
                    <X className="w-3.5 h-3.5" />
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
