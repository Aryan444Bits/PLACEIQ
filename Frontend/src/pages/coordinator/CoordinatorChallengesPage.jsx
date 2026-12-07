import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Code2, Users } from 'lucide-react';
import { coordinatorApi } from '../../api/coordinator.api';
import { normalizeApiError } from '../../lib/api';
import ChallengeForm from '../../components/common/ChallengeForm';

export default function CoordinatorChallengesPage() {
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState(null);

  const { data: challengesRes = [], isLoading } = useQuery({
    queryKey: ['coordinator-challenges'],
    queryFn: coordinatorApi.getCoordinatorChallenges,
  });

  const challenges = Array.isArray(challengesRes?.challenges)
    ? challengesRes.challenges
    : Array.isArray(challengesRes?.data)
      ? challengesRes.data
      : Array.isArray(challengesRes)
        ? challengesRes
        : [];

  const createMutation = useMutation({
    mutationFn: coordinatorApi.createCoordinatorChallenge,
    onSuccess: () => {
      setFormError(null);
      queryClient.invalidateQueries({ queryKey: ['coordinator-challenges'] });
    },
    onError: (err) => setFormError(err.normalized || normalizeApiError(err)),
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
          Cohort Coding Assessments
        </h1>
        <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
          Assign curated coding challenges to benchmark student readiness before placement drives.
        </p>
      </div>

      <ChallengeForm
        onSubmit={handleCreate}
        isPending={createMutation.isPending}
        error={formError}
        submitLabel="Assign"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {isLoading ? (
          <div className="h-32 rounded-2xl bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 animate-pulse" />
        ) : (
          challenges.map((ch) => (
            <div
              key={ch._id || ch.id}
              className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-5 flex items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFF0E6] dark:bg-[#22C55E]/15 flex items-center justify-center text-[#C2410C] dark:text-[#22C55E] shrink-0">
                  <Code2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#1C1510] dark:text-white">{ch.title}</h3>
                  <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-0.5 capitalize">
                    {ch.topic || ch.category} · {String(ch.difficulty || '').toLowerCase()}
                  </p>
                </div>
              </div>
              <div className="text-right text-xs text-[#5C544E] dark:text-zinc-400 shrink-0">
                <span className="inline-flex items-center gap-1 font-medium text-[#1C1510] dark:text-zinc-200">
                  <Users className="w-3.5 h-3.5" />
                  {ch.assignedCount ?? 120}
                </span>
                <p>Assigned</p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
