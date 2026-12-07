import { useState, useEffect, useMemo, useRef } from 'react';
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

const LANGUAGE_LABELS = {
  javascript: 'JavaScript',
  python: 'Python',
  cpp: 'C++',
  java: 'Java',
  c: 'C',
  go: 'Go',
  rust: 'Rust',
};

function getStarterTemplate(starterCode, lang) {
  if (Array.isArray(starterCode)) {
    return starterCode.find((s) => s?.language === lang)?.template || '';
  }
  if (starterCode && typeof starterCode === 'object') {
    return starterCode[lang] || '';
  }
  return typeof starterCode === 'string' ? starterCode : '';
}

function makeIdempotencyKey(challengeId) {
  const rand = Math.random().toString(36).slice(2, 10);
  return `sub:${challengeId}:${Date.now()}:${rand}`.slice(0, 128);
}

export default function CodingChallengesPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState('All');
  const [activeProblemSlug, setActiveProblemSlug] = useState(null);
  const [activeProblemId, setActiveProblemId] = useState(null);
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [inputMode, setInputMode] = useState('sample');
  const [selectedSampleId, setSelectedSampleId] = useState('');
  const [customStdin, setCustomStdin] = useState('');
  const [runResult, setRunResult] = useState(null);
  const [submitResult, setSubmitResult] = useState(null);
  const [pollingSubmission, setPollingSubmission] = useState(false);
  const [actionError, setActionError] = useState(null);
  const pollCancelledRef = useRef(false);

  useEffect(() => {
    return () => {
      pollCancelledRef.current = true;
    };
  }, []);

  const difficultyParam =
    filter === 'All' ? undefined : toBackendEnum(CHALLENGE_DIFFICULTY_TO_VALUE, filter);

  const { data: challengesRes, isLoading, error: listError } = useQuery({
    queryKey: ['challenges', difficultyParam || 'all'],
    queryFn: () =>
      studentServiceApi.getChallenges(
        difficultyParam ? { difficulty: difficultyParam, limit: 50 } : { limit: 50 }
      ),
  });

  const { data: mySubmissionsRes } = useQuery({
    queryKey: ['my-challenge-submissions'],
    queryFn: () => studentServiceApi.getMyChallengeSubmissions({ page: 1, limit: 100 }),
    retry: false,
  });

  const statusByChallengeId = useMemo(() => {
    const subs = Array.isArray(mySubmissionsRes?.submissions)
      ? mySubmissionsRes.submissions
      : Array.isArray(mySubmissionsRes?.data)
        ? mySubmissionsRes.data
        : Array.isArray(mySubmissionsRes)
          ? mySubmissionsRes
          : [];
    const map = new Map();
    for (const sub of subs) {
      const cId = String(sub.challengeId?._id || sub.challengeId || '');
      if (!cId) continue;
      const verdict = String(sub.verdict || sub.status || '').toLowerCase();
      const prev = map.get(cId);
      if (verdict === 'accepted') {
        map.set(cId, 'Accepted');
      } else if (prev !== 'Accepted') {
        map.set(cId, 'Attempted');
      }
    }
    return map;
  }, [mySubmissionsRes]);

  const rawChallenges = Array.isArray(challengesRes?.data)
    ? challengesRes.data
    : Array.isArray(challengesRes?.challenges)
      ? challengesRes.challenges
      : Array.isArray(challengesRes)
        ? challengesRes
        : [];

  const challenges = useMemo(
    () =>
      rawChallenges.map((c) => {
        const id = String(c._id || c.id);
        return {
          ...c,
          id,
          slug: c.slug || id,
          name: c.title || c.name || 'Untitled Challenge',
          category: c.topic || c.category || (Array.isArray(c.tags) ? c.tags[0] : 'General'),
          difficultyLabel: String(c.difficulty || 'medium').toUpperCase(),
          displayStatus: statusByChallengeId.get(id) || 'Pending',
        };
      }),
    [rawChallenges, statusByChallengeId]
  );

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ['challenge-detail', activeProblemSlug],
    queryFn: () => studentServiceApi.getChallengeById(activeProblemSlug),
    enabled: Boolean(activeProblemSlug),
  });

  const listProblem = challenges.find((c) => c.slug === activeProblemSlug) || null;
  const detailProblem = detailData?.challenge ?? detailData ?? null;

  const supportedLanguages = useMemo(() => {
    const langs = detailProblem?.supportedLanguages || listProblem?.supportedLanguages;
    return Array.isArray(langs) && langs.length > 0
      ? langs
      : ['javascript', 'python', 'cpp', 'java'];
  }, [detailProblem, listProblem]);

  const sampleTestCases = useMemo(() => {
    const tcs = detailProblem?.testCases;
    if (Array.isArray(tcs)) {
      return tcs.filter((tc) => tc.visibility === 'sample');
    }
    if (Array.isArray(detailProblem?.sampleTestCases)) {
      return detailProblem.sampleTestCases;
    }
    return [];
  }, [detailProblem]);

  useEffect(() => {
    if (!detailProblem) return;
    if (detailProblem._id) {
      setActiveProblemId(String(detailProblem._id));
    }
    const langs = Array.isArray(detailProblem.supportedLanguages) && detailProblem.supportedLanguages.length > 0
      ? detailProblem.supportedLanguages
      : ['javascript', 'python', 'cpp', 'java'];
    const nextLang = langs.includes(language) ? language : langs[0];
    if (nextLang !== language) {
      setLanguage(nextLang);
    }
    setCode(getStarterTemplate(detailProblem.starterCode, nextLang));

    const samples = Array.isArray(detailProblem.testCases)
      ? detailProblem.testCases.filter((tc) => tc.visibility === 'sample')
      : Array.isArray(detailProblem.sampleTestCases)
        ? detailProblem.sampleTestCases
        : [];
    if (samples.length > 0) {
      setSelectedSampleId(String(samples[0]._id || samples[0].id || ''));
      setInputMode('sample');
    } else {
      setSelectedSampleId('');
      setInputMode('custom');
    }
  }, [detailProblem]);

  const handleLanguageChange = (nextLang) => {
    setLanguage(nextLang);
    const starter = getStarterTemplate(
      detailProblem?.starterCode ?? listProblem?.starterCode,
      nextLang
    );
    setCode(starter);
  };

  const activeProblem = activeProblemSlug
    ? {
        ...listProblem,
        ...detailProblem,
        id: activeProblemId || listProblem?.id,
        slug: activeProblemSlug,
        name: detailProblem?.title || detailProblem?.name || listProblem?.name || '',
        category:
          detailProblem?.topic ||
          detailProblem?.category ||
          (Array.isArray(detailProblem?.tags) ? detailProblem.tags[0] : listProblem?.category) ||
          'General',
        difficultyLabel: String(
          detailProblem?.difficulty || listProblem?.difficultyLabel || 'MEDIUM'
        ).toUpperCase(),
        displayStatus:
          statusByChallengeId.get(String(activeProblemId || listProblem?.id || '')) ||
          listProblem?.displayStatus ||
          'Pending',
        prompt:
          detailProblem?.problemStatement ||
          detailProblem?.description ||
          detailProblem?.prompt ||
          listProblem?.prompt ||
          '',
      }
    : null;

  const openProblem = (problem) => {
    pollCancelledRef.current = true;
    setPollingSubmission(false);
    setActiveProblemSlug(problem.slug);
    setActiveProblemId(problem.id);
    setCode(getStarterTemplate(problem.starterCode, language));
    setRunResult(null);
    setSubmitResult(null);
    setActionError(null);
  };

  const runMutation = useMutation({
    mutationFn: () => {
      const targetId = activeProblemId || listProblem?.id;
      const payload =
        inputMode === 'sample' && selectedSampleId
          ? {
              sourceCode: code,
              language,
              inputMode: 'sample',
              sampleTestCaseId: selectedSampleId,
            }
          : {
              sourceCode: code,
              language,
              inputMode: 'custom',
              stdin: customStdin,
            };
      return studentServiceApi.runChallenge(targetId, payload);
    },
    onSuccess: (res) => {
      setActionError(null);
      setSubmitResult(null);
      setRunResult(res?.result ?? res);
    },
    onError: (err) => setActionError(err.normalized || normalizeApiError(err)),
  });

  const pollSubmissionStatus = async (submissionId) => {
    pollCancelledRef.current = false;
    setPollingSubmission(true);
    try {
      for (let attempt = 0; attempt < 20; attempt++) {
        if (pollCancelledRef.current) return;
        await new Promise((r) => setTimeout(r, 1500));
        if (pollCancelledRef.current) return;
        const res = await studentServiceApi.getChallengeSubmission(submissionId);
        const sub = res?.submission ?? res;
        setSubmitResult(sub);
        if (sub && !['pending', 'evaluating'].includes(sub.status)) {
          qc.invalidateQueries({ queryKey: ['my-challenge-submissions'] });
          break;
        }
      }
    } catch (err) {
      setActionError(err.normalized || normalizeApiError(err));
    } finally {
      setPollingSubmission(false);
    }
  };

  const submitMutation = useMutation({
    mutationFn: () => {
      const targetId = activeProblemId || listProblem?.id;
      const key = makeIdempotencyKey(targetId);
      return studentServiceApi.submitChallenge(
        targetId,
        { sourceCode: code, language },
        key
      );
    },
    onSuccess: (res) => {
      setActionError(null);
      setRunResult(null);
      const sub = res?.submission ?? res;
      setSubmitResult(sub);
      if (sub?._id && ['pending', 'evaluating'].includes(sub.status)) {
        pollSubmissionStatus(sub._id);
      } else {
        qc.invalidateQueries({ queryKey: ['my-challenge-submissions'] });
      }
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
                  {activeProblem.category} · {activeProblem.difficultyLabel} · Status:{' '}
                  {activeProblem.displayStatus}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="px-2.5 py-1 rounded-lg text-xs bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white"
              >
                {supportedLanguages.map((lang) => (
                  <option key={lang} value={lang}>
                    {LANGUAGE_LABELS[lang] || lang}
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  pollCancelledRef.current = true;
                  setPollingSubmission(false);
                  setActiveProblemSlug(null);
                  setActiveProblemId(null);
                }}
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
            <div className="space-y-3">
              {activeProblem.prompt && (
                <p className="text-sm text-[#1C1510] dark:text-zinc-200 whitespace-pre-line">
                  {activeProblem.prompt}
                </p>
              )}

              {(activeProblem.inputFormat || activeProblem.outputFormat) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {activeProblem.inputFormat && (
                    <div className="p-3 rounded-xl bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10">
                      <p className="font-semibold text-[#1C1510] dark:text-white mb-1">
                        Input Format
                      </p>
                      <p className="text-[#5C544E] dark:text-zinc-300 whitespace-pre-line">
                        {activeProblem.inputFormat}
                      </p>
                    </div>
                  )}
                  {activeProblem.outputFormat && (
                    <div className="p-3 rounded-xl bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10">
                      <p className="font-semibold text-[#1C1510] dark:text-white mb-1">
                        Output Format
                      </p>
                      <p className="text-[#5C544E] dark:text-zinc-300 whitespace-pre-line">
                        {activeProblem.outputFormat}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {activeProblem.constraints && (
                <div className="p-3 rounded-xl bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-xs">
                  <p className="font-semibold text-[#1C1510] dark:text-white mb-1">Constraints</p>
                  <p className="font-mono text-[#5C544E] dark:text-zinc-300 whitespace-pre-line">
                    {Array.isArray(activeProblem.constraints)
                      ? activeProblem.constraints.join('\n')
                      : activeProblem.constraints}
                  </p>
                </div>
              )}

              {sampleTestCases.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#1C1510] dark:text-white">
                    Sample Test Cases
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {sampleTestCases.map((tc, idx) => (
                      <div
                        key={tc._id || idx}
                        className="px-3.5 py-2.5 rounded-xl bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-xs font-mono text-[#5C544E] dark:text-zinc-300 space-y-1"
                      >
                        <div>
                          <span className="font-semibold text-[#1C1510] dark:text-white">
                            Input:
                          </span>{' '}
                          {tc.input}
                        </div>
                        <div>
                          <span className="font-semibold text-[#1C1510] dark:text-white">
                            Expected:
                          </span>{' '}
                          {tc.expectedOutput}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <textarea
            rows={10}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Write your solution here..."
            className="w-full p-4 rounded-xl font-mono text-xs bg-[#1C1510] text-stone-100 dark:bg-[#09090B] border border-[#E5E1D8] dark:border-white/10 focus:outline-none focus:border-[#C2410C]"
          />

          {/* Input Mode Selector for Run */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-medium text-[#5C544E] dark:text-zinc-400">Run Input:</span>
            {sampleTestCases.length > 0 && (
              <button
                type="button"
                onClick={() => setInputMode('sample')}
                className={cn(
                  'px-2.5 py-1 rounded-lg border font-medium cursor-pointer',
                  inputMode === 'sample'
                    ? 'bg-[#FDF3EB] text-[#C2410C] border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                    : 'border-[#E5E1D8] dark:border-white/10 text-[#5C544E] dark:text-zinc-400'
                )}
              >
                Sample Case
              </button>
            )}
            <button
              type="button"
              onClick={() => setInputMode('custom')}
              className={cn(
                'px-2.5 py-1 rounded-lg border font-medium cursor-pointer',
                inputMode === 'custom'
                  ? 'bg-[#FDF3EB] text-[#C2410C] border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                  : 'border-[#E5E1D8] dark:border-white/10 text-[#5C544E] dark:text-zinc-400'
              )}
            >
              Custom Stdin
            </button>
            {inputMode === 'sample' && sampleTestCases.length > 0 && (
              <select
                value={selectedSampleId}
                onChange={(e) => setSelectedSampleId(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white"
              >
                {sampleTestCases.map((tc, idx) => (
                  <option key={tc._id || idx} value={tc._id || ''}>
                    Sample #{idx + 1}
                  </option>
                ))}
              </select>
            )}
          </div>

          {inputMode === 'custom' && (
            <textarea
              rows={2}
              value={customStdin}
              onChange={(e) => setCustomStdin(e.target.value)}
              placeholder="Enter custom stdin..."
              className="w-full p-3 rounded-xl font-mono text-xs bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C]"
            />
          )}

          {actionError && <FormError error={actionError} />}

          {/* Run Output */}
          {runResult && (
            <div className="px-4 py-3 rounded-xl text-xs font-mono border border-[#E5E1D8] dark:border-white/10 bg-[#FAF6F0] dark:bg-[#16161A] space-y-2 text-[#1C1510] dark:text-zinc-200">
              <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                <span>Status: {runResult.status || 'Completed'}</span>
                <span className="text-[#5C544E] dark:text-zinc-400">
                  {runResult.runtimeMs !== undefined ? `${runResult.runtimeMs} ms` : ''}
                  {runResult.memoryKb !== undefined ? ` · ${runResult.memoryKb} KB` : ''}
                </span>
              </div>
              {runResult.stdout && (
                <div>
                  <span className="font-semibold">Stdout:</span>
                  <pre className="mt-1 whitespace-pre-wrap">{runResult.stdout}</pre>
                </div>
              )}
              {runResult.stderr && (
                <div className="text-[#B91C1C] dark:text-rose-400">
                  <span className="font-semibold">Stderr:</span>
                  <pre className="mt-1 whitespace-pre-wrap">{runResult.stderr}</pre>
                </div>
              )}
              {runResult.compileOutput && (
                <div className="text-[#D97706] dark:text-[#F59E0B]">
                  <span className="font-semibold">Compile Output:</span>
                  <pre className="mt-1 whitespace-pre-wrap">{runResult.compileOutput}</pre>
                </div>
              )}
            </div>
          )}

          {/* Submit Output */}
          {submitResult && (
            <div
              className={cn(
                'px-4 py-3 rounded-xl text-xs font-medium border space-y-2',
                String(submitResult.verdict || submitResult.status).toLowerCase() === 'accepted'
                  ? 'bg-[#FDF3EB] text-[#C2410C] border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                  : 'bg-amber-50 text-[#D97706] border-amber-200 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold capitalize flex items-center gap-2">
                  {pollingSubmission && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Verdict: {submitResult.verdict || submitResult.status}
                </span>
                {submitResult.passedTests !== undefined && submitResult.totalTests !== undefined && (
                  <span className="font-mono">
                    {submitResult.passedTests}/{submitResult.totalTests} tests passed
                  </span>
                )}
              </div>
              {Array.isArray(submitResult.testResults) && submitResult.testResults.length > 0 && (
                <div className="space-y-1 pt-1 border-t border-current/15 font-mono">
                  {submitResult.testResults.map((tr, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2">
                      <span>Case {idx + 1}</span>
                      <span>
                        {tr.passed ? 'Passed' : tr.status || tr.error || 'Failed'}
                        {tr.runtimeMs !== undefined ? ` (${tr.runtimeMs}ms)` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3">
            <button
              onClick={() => runMutation.mutate()}
              disabled={
                runMutation.isPending ||
                submitMutation.isPending ||
                pollingSubmission ||
                !code.trim()
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-zinc-200 hover:bg-[#FAF6F0] dark:hover:bg-white/5 cursor-pointer disabled:opacity-50"
            >
              {runMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              Run Code
            </button>
            <button
              onClick={() => submitMutation.mutate()}
              disabled={
                runMutation.isPending ||
                submitMutation.isPending ||
                pollingSubmission ||
                !code.trim()
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 cursor-pointer disabled:opacity-50"
            >
              {submitMutation.isPending || pollingSubmission ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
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
