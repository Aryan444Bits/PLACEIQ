import { useState } from 'react';
import {
  CheckCircle2,
  CircleDot,
  Circle,
  ChevronRight,
  Play,
  Send,
  X,
  Code2,
  Loader2,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { cn } from '../lib/utils';
import { studentServiceApi } from '../api/student.api';
import { normalizeApiError } from '../lib/api';
import { CHALLENGE_DIFFICULTY_TO_VALUE, toBackendEnum } from '../lib/enums';
import FormError from '../components/common/FormError';

function normalizeChallengeStatus(rawStatus) {
  const s = String(rawStatus || 'pending').toLowerCase();
  if (s === 'accepted' || s === 'solved' || s === 'passed') return 'Accepted';
  if (s === 'attempted' || s === 'failed' || s === 'partial' || s === 'wrong_answer') return 'Attempted';
  return 'Pending';
}

function formatRunOutput(result) {
  if (!result) return null;
  const passed =
    result.passed === true ||
    String(result.status || '').toLowerCase() === 'accepted' ||
    String(result.verdict || '').toLowerCase() === 'accepted';
  const passedCount = result.passedCount ?? result.passedCases;
  const totalCount = result.totalCount ?? result.totalCases;
  const countText =
    passedCount !== undefined && totalCount !== undefined
      ? ` (${passedCount}/${totalCount})`
      : '';
  const runtimeText = result.runtime ? ` · Runtime: ${result.runtime}` : '';
  const text =
    result.message ||
    result.summary ||
    `${result.status || (passed ? 'Passed' : 'Failed')}${countText}${runtimeText}`;
  const cases = Array.isArray(result.testCases)
    ? result.testCases
    : Array.isArray(result.results)
      ? result.results
      : [];
  return { passed, text, cases };
}

export default function CodingChallengesPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState('All');
  const [activeProblemId, setActiveProblemId] = useState(null);
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [testOutput, setTestOutput] = useState(null);
  const [actionError, setActionError] = useState(null);

  const difficultyParam = filter === 'All' ? undefined : toBackendEnum(CHALLENGE_DIFFICULTY_TO_VALUE, filter);

  const { data: challengesRes, isLoading, error: listError } = useQuery({
    queryKey: ['challenges', difficultyParam || 'all'],
    queryFn: () => studentServiceApi.getChallenges(difficultyParam ? { difficulty: difficultyParam, limit: 50 } : { limit: 50 }),
  });

  const rawChallenges = Array.isArray(challengesRes?.data)
    ? challengesRes.data
    : Array.isArray(challengesRes?.challenges)
      ? challengesRes.challenges
      : Array.isArray(challengesRes)
        ? challengesRes
        : [];

  const challenges = rawChallenges.map((c) => ({
    ...c,
    id: String(c._id || c.id),
    name: c.title || c.name || 'Untitled Challenge',
    category: c.category || (Array.isArray(c.tags) ? c.tags[0] : 'General'),
    difficultyLabel: String(c.difficulty || 'medium').toUpperCase(),
    displayStatus: normalizeChallengeStatus(c.submissionStatus || c.status),
  }));

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ['challenge-detail', activeProblemId],
    queryFn: () => studentServiceApi.getChallengeById(activeProblemId),
    enabled: Boolean(activeProblemId),
    onSuccess: (res) => {
      const p = res?.challenge ?? res;
      if (!code && p) {
        setCode(p.starterCode?.[language] || p.starterCode || p.starter || '');
      }
    },
  });

  const listProblem = challenges.find((c) => c.id === activeProblemId) || null;
  const detailProblem = detailData?.challenge ?? detailData ?? null;
  const activeProblem = activeProblemId
    ? {
        ...listProblem,
        ...detailProblem,
        id: activeProblemId,
        name: detailProblem?.title || detailProblem?.name || listProblem?.name || '',
        category:
          detailProblem?.category ||
          (Array.isArray(detailProblem?.tags) ? detailProblem.tags[0] : listProblem?.category) ||
          'General',
        difficultyLabel: String(
          detailProblem?.difficulty || listProblem?.difficultyLabel || 'MEDIUM'
        ).toUpperCase(),
        displayStatus: normalizeChallengeStatus(
          detailProblem?.submissionStatus || detailProblem?.status || listProblem?.displayStatus
        ),
        prompt: detailProblem?.description || detailProblem?.prompt || listProblem?.prompt || '',
        example:
          detailProblem?.example ||
          (Array.isArray(detailProblem?.sampleTestCases) && detailProblem.sampleTestCases[0]
            ? `Input: ${detailProblem.sampleTestCases[0].input} → Output: ${detailProblem.sampleTestCases[0].expectedOutput}`
            : ''),
      }
    : null;

  const openProblem = (problem) => {
    setActiveProblemId(problem.id);
    setCode(problem.starterCode?.[language] || problem.starterCode || problem.starter || '');
    setTestOutput(null);
    setActionError(null);
  };

  const runMutation = useMutation({
    mutationFn: () =>
      studentServiceApi.runChallenge(activeProblemId, { code, language }),
    onSuccess: (res) => {
      setActionError(null);
      setTestOutput(formatRunOutput(res?.result ?? res));
    },
    onError: (err) => setActionError(err.normalized || normalizeApiError(err)),
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      studentServiceApi.submitChallenge(activeProblemId, { code, language }),
    onSuccess: (res) => {
      setActionError(null);
      setTestOutput(formatRunOutput(res?.submission ?? res?.result ?? res));
      qc.invalidateQueries({ queryKey: ['challenges'] });
      qc.invalidateQueries({ queryKey: ['challenge-detail', activeProblemId] });
    },
    onError: (err) => setActionError(err.normalized || normalizeApiError(err)),
  });

  const solvedCount = challenges.filter((c) => c.displayStatus === 'Accepted').length;
  const attemptedCount = challenges.filter((c) => c.displayStatus === 'Attempted').length;
  const totalCount = challengesRes?.meta?.total ?? challenges.length;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
            Coding Challenges
          </h2>
          <p className="text-sm text-[#5C544E] dark:text-slate-400 mt-1">
            Sharpen algorithms, data structures, and problem-solving skills.
          </p>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 text-center space-y-1 shadow-sm">
          <p className="text-3xl font-bold tracking-tight text-[#C2410C] dark:text-[#22C55E] font-mono">
            {solvedCount}
          </p>
          <p className="text-sm font-medium text-[#5C544E] dark:text-slate-400">Solved</p>
        </div>
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 text-center space-y-1 shadow-sm">
          <p className="text-3xl font-bold tracking-tight text-[#D97706] dark:text-[#F59E0B] font-mono">
            {attemptedCount}
          </p>
          <p className="text-sm font-medium text-[#5C544E] dark:text-slate-400">Attempted</p>
        </div>
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 text-center space-y-1 shadow-sm">
          <p className="text-3xl font-bold tracking-tight text-[#1C1510] dark:text-white font-mono">
            {totalCount}
          </p>
          <p className="text-sm font-medium text-[#5C544E] dark:text-slate-400">Total</p>
        </div>
      </div>

      {listError && <FormError error={listError.normalized || normalizeApiError(listError)} />}

      {/* Interactive Problem Workspace */}
      {activeProblem && (
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#E5E1D8]/60 dark:border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FDF3EB] dark:bg-[#22C55E]/15 flex items-center justify-center text-[#C2410C] dark:text-[#22C55E]">
                <Code2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#1C1510] dark:text-white">
                  {activeProblem.name}
                </h3>
                <p className="text-xs text-[#5C544E] dark:text-zinc-400">
                  {activeProblem.category} · {activeProblem.difficultyLabel} · Status: {activeProblem.displayStatus}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="px-2.5 py-1 rounded-lg text-xs bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white"
              >
                <option value="javascript">JavaScript</option>
                <option value="python">Python</option>
                <option value="cpp">C++</option>
                <option value="java">Java</option>
              </select>
              <button
                onClick={() => setActiveProblemId(null)}
                className="p-1.5 rounded-lg text-[#5C544E] hover:bg-[#FAF6F0] dark:text-zinc-400 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {detailLoading ? (
            <div className="flex items-center gap-2 text-xs text-[#5C544E] dark:text-zinc-400">
              <Loader2 className="w-4 h-4 animate-spin text-[#C2410C]" /> Loading problem details...
            </div>
          ) : (
            <>
              <p className="text-sm text-[#1C1510] dark:text-zinc-200">{activeProblem.prompt}</p>
              {activeProblem.example && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-xs font-mono text-[#5C544E] dark:text-zinc-300">
                  {activeProblem.example}
                </div>
              )}
            </>
          )}

          <textarea
            rows={8}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Write your solution here..."
            className="w-full p-4 rounded-xl font-mono text-xs bg-[#1C1510] text-stone-100 dark:bg-[#09090B] border border-[#E5E1D8] dark:border-white/10 focus:outline-none focus:border-[#C2410C]"
          />

          {actionError && <FormError error={actionError} />}

          {testOutput && (
            <div
              className={cn(
                'px-4 py-2.5 rounded-xl text-xs font-medium border space-y-2',
                testOutput.passed
                  ? 'bg-[#FDF3EB] text-[#C2410C] border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                  : 'bg-amber-50 text-[#D97706] border-amber-200 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30'
              )}
            >
              <p>{testOutput.text}</p>
              {testOutput.cases.length > 0 && (
                <div className="space-y-1 pt-1 border-t border-current/15 font-mono">
                  {testOutput.cases.map((tc, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2">
                      <span>Case {idx + 1}</span>
                      <span>{tc.passed ? 'Passed' : tc.error || 'Failed'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3">
            <button
              onClick={() => runMutation.mutate()}
              disabled={runMutation.isPending || submitMutation.isPending || !code.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-zinc-200 hover:bg-[#FAF6F0] dark:hover:bg-white/5 cursor-pointer disabled:opacity-50"
            >
              {runMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              Run Tests
            </button>
            <button
              onClick={() => submitMutation.mutate()}
              disabled={runMutation.isPending || submitMutation.isPending || !code.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 cursor-pointer disabled:opacity-50"
            >
              {submitMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Submit Code
            </button>
          </div>
        </div>
      )}

      {/* Problem List Card */}
      <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E1D8]/60 dark:border-white/5 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold text-[#1C1510] dark:text-white">Problem List</h3>

          <div className="flex items-center gap-1.5 bg-[#FAF6F0] dark:bg-white/5 p-1 rounded-xl border border-[#E5E1D8]/60 dark:border-transparent">
            {['All', 'Easy', 'Medium', 'Hard'].map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={cn(
                  'px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer',
                  filter === tab
                    ? 'bg-white dark:bg-[#09090B] text-[#C2410C] dark:text-white shadow-2xs'
                    : 'text-[#5C544E] dark:text-slate-400 hover:text-[#1C1510] dark:hover:text-white'
                )}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 flex items-center justify-center gap-2 text-sm text-[#5C544E] dark:text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-[#C2410C]" />
            Loading challenges...
          </div>
        ) : challenges.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5C544E] dark:text-slate-400">
            No coding challenges available.
          </div>
        ) : (
          <div className="divide-y divide-[#E5E1D8]/60 dark:divide-white/5">
            {challenges.map((c) => (
              <div
                key={c.id}
                onClick={() => openProblem(c)}
                className="px-6 py-4 border-b border-[#E5E1D8]/60 dark:border-white/5 last:border-0 flex items-center justify-between gap-4 hover:bg-[#FAF6F0]/70 dark:hover:bg-white/5 transition cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {c.displayStatus === 'Accepted' && (
                    <CheckCircle2 className="w-5 h-5 text-[#C2410C] dark:text-[#22C55E] shrink-0" />
                  )}
                  {c.displayStatus === 'Attempted' && (
                    <CircleDot className="w-5 h-5 text-[#D97706] dark:text-[#F59E0B] shrink-0" />
                  )}
                  {c.displayStatus === 'Pending' && (
                    <Circle className="w-5 h-5 text-[#E5E1D8] dark:text-slate-600 shrink-0" />
                  )}

                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1C1510] dark:text-white truncate">
                      {c.name}
                    </p>
                    <p className="text-xs text-[#5C544E] dark:text-slate-400 mt-0.5">{c.category}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap font-mono',
                      c.difficultyLabel === 'EASY' &&
                        'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/10 dark:text-[#22C55E] dark:border-transparent',
                      c.difficultyLabel === 'MEDIUM' &&
                        'bg-[#FEF6E9] text-[#D97706] border border-[#F9E1B8] dark:bg-[#F59E0B]/10 dark:text-[#F59E0B] dark:border-transparent',
                      c.difficultyLabel === 'HARD' &&
                        'bg-rose-50 text-[#B91C1C] border border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-transparent'
                    )}
                  >
                    {c.difficultyLabel}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#5C544E]" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
