import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Code2, Plus, Users } from 'lucide-react';
import { coordinatorApi } from '../../api/coordinator.api';

export default function CoordinatorChallengesPage() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [difficulty, setDifficulty] = useState('Medium');
  const [topic, setTopic] = useState('Graphs');

  const { data: challenges = [], isLoading } = useQuery({
    queryKey: ['coordinator-challenges'],
    queryFn: coordinatorApi.getCoordinatorChallenges,
  });

  const createMutation = useMutation({
    mutationFn: coordinatorApi.createCoordinatorChallenge,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coordinator-challenges'] });
      setTitle('');
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    createMutation.mutate({ title: title.trim(), difficulty, topic });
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

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-5 flex flex-col sm:flex-row gap-3"
      >
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New challenge title (e.g., Course Schedule II)..."
          className="flex-1 px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15"
        />
        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white"
        >
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
        <input
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Topic"
          className="w-full sm:w-40 px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white"
        />
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          Assign
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {isLoading ? (
          <div className="h-32 rounded-2xl bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 animate-pulse" />
        ) : (
          challenges.map((ch) => (
            <div
              key={ch._id}
              className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-5 flex items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFF0E6] dark:bg-[#22C55E]/15 flex items-center justify-center text-[#C2410C] dark:text-[#22C55E] shrink-0">
                  <Code2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#1C1510] dark:text-white">{ch.title}</h3>
                  <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-0.5">
                    {ch.topic} · {ch.difficulty}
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
