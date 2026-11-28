import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Code2, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/admin.api';

export default function ProblemBankPage() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [difficulty, setDifficulty] = useState('Medium');
  const [topic, setTopic] = useState('Dynamic Programming');

  const { data: problems = [], isLoading } = useQuery({
    queryKey: ['admin-problems'],
    queryFn: adminApi.getProblems,
  });

  const createMutation = useMutation({
    mutationFn: adminApi.createProblem,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-problems'] });
      setTitle('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: adminApi.deleteProblem,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-problems'] });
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
          Coding Problem Bank
        </h1>
        <p className="text-sm text-[#5C544E] dark:text-zinc-400 mt-1">
          Curate Judge0-verified coding challenges available across student practice and drives.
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
          placeholder="Problem title (e.g., LRU Cache)..."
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
          className="w-full sm:w-48 px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white"
        />
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Problem
        </button>
      </form>

      <div className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl divide-y divide-[#E5E1D8]/60 dark:divide-white/10">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#5C544E] dark:text-zinc-400">
            Loading problems...
          </div>
        ) : (
          problems.map((prob) => (
            <div key={prob._id} className="p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-9 h-9 rounded-xl bg-[#FFF0E6] dark:bg-[#22C55E]/15 flex items-center justify-center text-[#C2410C] dark:text-[#22C55E] shrink-0">
                  <Code2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#1C1510] dark:text-white">
                    {prob.title}
                  </h3>
                  <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-0.5">
                    {prob.topic} · Acceptance {prob.acceptance ?? '62%'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                    prob.difficulty === 'Easy'
                      ? 'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                      : prob.difficulty === 'Medium'
                      ? 'bg-amber-50 text-[#D97706] border border-amber-200 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30'
                      : 'bg-rose-50 text-[#B91C1C] border border-rose-200 dark:bg-[#F43F5E]/15 dark:text-[#F43F5E] dark:border-[#F43F5E]/30'
                  }`}
                >
                  {prob.difficulty}
                </span>
                <button
                  onClick={() => deleteMutation.mutate(prob._id)}
                  className="p-2 rounded-lg text-[#5C544E] hover:text-[#B91C1C] hover:bg-rose-50 dark:text-zinc-400 dark:hover:text-[#F43F5E] dark:hover:bg-[#F43F5E]/10 transition-colors"
                  title="Delete problem"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
