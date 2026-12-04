import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Code2, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/admin.api';
import { normalizeApiError } from '../../lib/api';
import ChallengeForm from '../../components/common/ChallengeForm';

export default function ProblemBankPage() {
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState(null);

  const { data: problemsRes, isLoading } = useQuery({
    queryKey: ['admin-problems'],
    queryFn: () => adminApi.getProblems({ limit: 50 }),
  });

  const problems = Array.isArray(problemsRes?.data)
    ? problemsRes.data
    : Array.isArray(problemsRes?.challenges)
      ? problemsRes.challenges
      : Array.isArray(problemsRes)
        ? problemsRes
        : [];

  const createMutation = useMutation({
    mutationFn: adminApi.createProblem,
    onSuccess: () => {
      setFormError(null);
      queryClient.invalidateQueries({ queryKey: ['admin-problems'] });
    },
    onError: (err) => setFormError(err.normalized || normalizeApiError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: adminApi.deleteProblem,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-problems'] });
    },
  });

  const handleCreate = (payload, resetForm) => {
    createMutation.mutate(payload, {
      onSuccess: () => resetForm?.(),
    });
  };

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
          Coding Problem Bank
        </h1>
        <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
          Curate Judge0-verified coding challenges available across student practice and drives.
        </p>
      </div>

      <ChallengeForm
        onSubmit={handleCreate}
        isPending={createMutation.isPending}
        error={formError}
        submitLabel="Add Problem"
      />

      <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl divide-y divide-[#E5E1D8]/60 dark:divide-white/10">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#5C544E] dark:text-zinc-400">
            Loading problems...
          </div>
        ) : problems.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5C544E] dark:text-zinc-400">
            No problems found.
          </div>
        ) : (
          problems.map((prob) => {
            const diff = String(prob.difficulty || 'medium').toLowerCase();
            return (
              <div key={prob._id || prob.id} className="p-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FFF0E6] dark:bg-[#22C55E]/15 flex items-center justify-center text-[#C2410C] dark:text-[#22C55E] shrink-0">
                    <Code2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#1C1510] dark:text-white">
                      {prob.title}
                    </h3>
                    <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-0.5">
                      {prob.topic || prob.category || 'Algorithms'} · Acceptance {prob.acceptance ?? '62%'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium capitalize ${
                      diff === 'easy'
                        ? 'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                        : diff === 'medium'
                        ? 'bg-amber-50 text-[#D97706] border border-amber-200 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30'
                        : 'bg-rose-50 text-[#B91C1C] border border-rose-200 dark:bg-[#F43F5E]/15 dark:text-[#F43F5E] dark:border-[#F43F5E]/30'
                    }`}
                  >
                    {diff}
                  </span>
                  <button
                    onClick={() => deleteMutation.mutate(prob._id || prob.id)}
                    className="p-2 rounded-lg text-[#5C544E] hover:text-[#B91C1C] hover:bg-rose-50 dark:text-zinc-400 dark:hover:text-[#F43F5E] dark:hover:bg-[#F43F5E]/10 transition-colors cursor-pointer"
                    title="Delete problem"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
