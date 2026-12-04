import { useState, useEffect } from 'react';
import {
  MonitorPlay,
  ArrowRight,
  Clock,
  Star,
  Sparkles,
  CheckCircle2,
  Send,
  RotateCcw,
  X,
  Loader2,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { cn } from '../lib/utils';
import { studentServiceApi } from '../api/student.api';
import { normalizeApiError } from '../lib/api';
import FormError from '../components/common/FormError';

const TARGET_ROLES = [
  'Frontend Engineer',
  'Full Stack Developer',
  'Backend Engineer',
  'Software Engineer',
  'Data Engineer',
];

const INTERVIEW_TYPES = [
  { label: 'Technical', value: 'technical' },
  { label: 'Behavioral', value: 'behavioral' },
];

export default function MockInterviewPage() {
  const qc = useQueryClient();
  const [stage, setStage] = useState('idle'); // 'idle' | 'setup' | 'active' | 'summary'
  const [targetRole, setTargetRole] = useState('Frontend Engineer');
  const [interviewType, setInterviewType] = useState('technical');
  const [difficulty, setDifficulty] = useState('medium');
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [report, setReport] = useState(null);
  const [actionError, setActionError] = useState(null);

  const { data: historyRes, isLoading: historyLoading } = useQuery({
    queryKey: ['interviews-history'],
    queryFn: () => studentServiceApi.getInterviewHistory({ page: 1, limit: 20 }),
  });

  const pastSessions = Array.isArray(historyRes?.data)
    ? historyRes.data
    : Array.isArray(historyRes?.interviews)
      ? historyRes.interviews
      : Array.isArray(historyRes)
        ? historyRes
        : [];

  useEffect(() => {
    if (stage !== 'active') return;
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [stage]);

  const createMutation = useMutation({
    mutationFn: () =>
      studentServiceApi.createInterview({
        targetRole,
        role: targetRole,
        type: interviewType,
        difficulty,
      }),
    onSuccess: async (res) => {
      setActionError(null);
      const session = res?.interview ?? res;
      const sessionId = String(session?._id || session?.id || '');
      let sessionQuestions = session?.questions || [];
      if (sessionId && sessionQuestions.length === 0) {
        const detail = await studentServiceApi.getInterviewById(sessionId);
        const detailObj = detail?.interview ?? detail;
        sessionQuestions = detailObj?.questions || [];
      }
      setActiveSessionId(sessionId);
      setQuestions(sessionQuestions);
      setCurrentIdx(0);
      setAnswer('');
      setElapsedSec(0);
      setReport(null);
      setStage('active');
      qc.invalidateQueries({ queryKey: ['interviews-history'] });
    },
    onError: (err) => setActionError(err.normalized || normalizeApiError(err)),
  });

  const submitAnswerMutation = useMutation({
    mutationFn: async ({ questionId, answerText }) => {
      await studentServiceApi.submitInterviewAnswer(activeSessionId, {
        questionId,
        questionIndex: currentIdx,
        answer: answerText,
      });
      if (currentIdx + 1 >= questions.length) {
        try {
          await studentServiceApi.completeInterview(activeSessionId);
        } catch {
          // Some backends auto-complete on final answer
        }
        const rep = await studentServiceApi.getInterviewReport(activeSessionId);
        return { finished: true, report: rep?.report ?? rep };
      }
      return { finished: false };
    },
    onSuccess: (res) => {
      setActionError(null);
      setAnswer('');
      if (res.finished) {
        setReport(res.report);
        setStage('summary');
        qc.invalidateQueries({ queryKey: ['interviews-history'] });
      } else {
        setCurrentIdx((i) => i + 1);
      }
    },
    onError: (err) => setActionError(err.normalized || normalizeApiError(err)),
  });

  const loadReportMutation = useMutation({
    mutationFn: async (session) => {
      const id = String(session._id || session.id);
      const rep = await studentServiceApi.getInterviewReport(id);
      return { session, report: rep?.report ?? rep };
    },
    onSuccess: ({ session, report: rep }) => {
      setActionError(null);
      setTargetRole(session.targetRole || session.role || 'Mock Interview');
      setInterviewType(session.type || 'technical');
      setReport(rep);
      setStage('summary');
    },
    onError: (err) => setActionError(err.normalized || normalizeApiError(err)),
  });

  const handleSubmitAnswer = (e) => {
    e.preventDefault();
    if (!answer.trim() || !questions[currentIdx]) return;
    const currentQ = questions[currentIdx];
    submitAnswerMutation.mutate({
      questionId: currentQ._id || currentQ.id,
      answerText: answer.trim(),
    });
  };

  const scoredSessions = pastSessions.filter((s) => typeof (s.overallScore ?? s.score) === 'number');
  const avgScore = scoredSessions.length
    ? Math.round(
        scoredSessions.reduce((acc, s) => acc + (s.overallScore ?? s.score ?? 0), 0) /
          scoredSessions.length
      )
    : 0;

  const formatTime = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const reportItems =
    report?.questionFeedback ||
    report?.questions ||
    report?.responses ||
    report?.evaluations ||
    [];
  const overallReportScore = report?.overallScore ?? report?.score ?? null;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
            AI Mock Interview
          </h2>
          <p className="text-sm text-[#5C544E] dark:text-slate-400 mt-1">
            Practice role-tailored technical &amp; behavioral interviews with real-time AI feedback.
          </p>
        </div>
        {stage !== 'idle' && (
          <button
            onClick={() => {
              setStage('idle');
              setActionError(null);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] text-[#5C544E] dark:text-zinc-300 hover:bg-[#FAF6F0] dark:hover:bg-white/5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Exit Session
          </button>
        )}
      </div>

      {actionError && <FormError error={actionError} />}

      {/* Idle Hero Spotlight Card */}
      {stage === 'idle' && (
        <div className="rounded-2xl p-8 bg-gradient-to-br from-[#1C100A] via-[#2D1B11] to-[#0D0805] dark:from-[#0E1018] dark:via-[#0E1018] dark:to-[#09090B] text-white border border-[#2D1B11] dark:border-[#22C55E]/20 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              <MonitorPlay className="w-6 h-6 text-[#EA580C] dark:text-[#22C55E]" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">Start a New Session</h3>
              <p className="text-sm text-stone-300 dark:text-slate-400 mt-1 max-w-xl leading-relaxed">
                Practice technical &amp; behavioral interviews with an AI interviewer. Get instant feedback, scoring breakdowns, and actionable tips.
              </p>
            </div>
          </div>

          <button
            onClick={() => setStage('setup')}
            className="px-6 py-3 rounded-xl bg-white text-[#1C100A] dark:text-[#09090B] font-semibold whitespace-nowrap hover:bg-zinc-100 transition shadow-sm flex items-center gap-2 cursor-pointer self-start md:self-auto shrink-0"
          >
            <span>Start Interview</span>
            <ArrowRight className="w-4 h-4 text-[#1C100A] dark:text-[#09090B]" />
          </button>
        </div>
      )}

      {/* Setup Card */}
      {stage === 'setup' && (
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-[#C2410C] dark:text-[#22C55E]" />
            <h3 className="text-lg font-semibold text-[#1C1510] dark:text-white">
              Configure Mock Interview
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5C544E] dark:text-zinc-400 mb-1.5">
                Target Role
              </label>
              <select
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C]"
              >
                {TARGET_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C544E] dark:text-zinc-400 mb-1.5">
                Interview Focus
              </label>
              <div className="grid grid-cols-2 gap-2">
                {INTERVIEW_TYPES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setInterviewType(t.value)}
                    className={cn(
                      'py-2.5 rounded-xl text-sm font-medium border transition-colors cursor-pointer',
                      interviewType === t.value
                        ? 'bg-[#FFF0E6] text-[#C2410C] border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                        : 'bg-[#FAF6F0] text-[#5C544E] border-[#E5E1D8] dark:bg-[#16161A] dark:text-zinc-400 dark:border-white/10'
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C544E] dark:text-zinc-400 mb-1.5">
                Difficulty
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C]"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStage('idle')}
              className="px-4 py-2.5 rounded-xl text-sm font-medium border border-[#E5E1D8] dark:border-white/10 text-[#5C544E] dark:text-zinc-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => createMutation.mutate()}
              disabled={createMutation.isPending}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 transition-colors inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {createMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ArrowRight className="w-4 h-4" />
              )}
              Begin Session
            </button>
          </div>
        </div>
      )}

      {/* Active Interview Session */}
      {stage === 'active' && questions[currentIdx] && (
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E5E1D8]/60 dark:border-white/10">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#C2410C] dark:text-[#22C55E]">
                {targetRole} · {interviewType}
              </span>
              <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-0.5">
                Question {currentIdx + 1} of {questions.length}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold bg-[#FAF6F0] text-[#1C1510] border border-[#E5E1D8] dark:bg-white/10 dark:text-white dark:border-white/10">
              <Clock className="w-3.5 h-3.5 text-[#C2410C] dark:text-[#22C55E]" />
              {formatTime(elapsedSec)}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10">
            <p className="text-base font-semibold text-[#1C1510] dark:text-white leading-relaxed">
              {questions[currentIdx].question || questions[currentIdx].prompt || questions[currentIdx].q}
            </p>
          </div>

          <form onSubmit={handleSubmitAnswer} className="space-y-3">
            <textarea
              rows={5}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Type your structured answer here (mention architecture, tradeoffs, or STAR examples)..."
              className="w-full p-4 rounded-xl text-sm bg-white dark:bg-[#09090B] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white placeholder:text-[#5C544E]/60 focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15 dark:focus:border-[#22C55E]"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#5C544E] dark:text-zinc-400">
                {answer.trim() ? `${answer.trim().split(/\s+/).length} words` : 'Aim for 2–4 concise sentences'}
              </span>
              <button
                type="submit"
                disabled={!answer.trim() || submitAnswerMutation.isPending}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#C2410C] hover:bg-[#A83204] disabled:opacity-50 text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                {submitAnswerMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                {currentIdx + 1 < questions.length ? 'Submit & Next' : 'Finish & Score'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Session Summary / Persisted Report */}
      {stage === 'summary' && (
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E5E1D8]/60 dark:border-white/10">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-7 h-7 text-[#C2410C] dark:text-[#22C55E]" />
              <div>
                <h3 className="text-lg font-bold text-[#1C1510] dark:text-white">
                  Session Report — {targetRole}
                  {overallReportScore !== null ? ` (${overallReportScore}/100)` : ''}
                </h3>
                <p className="text-xs text-[#5C544E] dark:text-zinc-400 capitalize">
                  {elapsedSec > 0 ? `Completed in ${formatTime(elapsedSec)} · ` : ''}
                  {interviewType} Round
                </p>
              </div>
            </div>
            <button
              onClick={() => setStage('setup')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Practice Again
            </button>
          </div>

          {report?.summary && (
            <p className="text-sm text-[#1C1510] dark:text-zinc-200">{report.summary}</p>
          )}

          <div className="space-y-4">
            {reportItems.map((res, idx) => (
              <div
                key={res._id || idx}
                className="p-4 rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-[#FAF6F0]/60 dark:bg-[#16161A] space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold text-[#1C1510] dark:text-white">
                    Q{idx + 1}. {res.question || res.prompt}
                  </p>
                  {res.score !== undefined && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30 shrink-0">
                      {res.score}/100
                    </span>
                  )}
                </div>
                {res.feedback && (
                  <p className="text-xs text-[#5C544E] dark:text-zinc-300">{res.feedback}</p>
                )}
                {(res.idealAnswer || res.ideal) && (
                  <p className="text-xs text-[#1C1510] dark:text-zinc-200 bg-white dark:bg-white/5 p-2.5 rounded-lg border border-[#E5E1D8]/70 dark:border-white/10">
                    <strong>Model Takeaway:</strong> {res.idealAnswer || res.ideal}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {[
          { label: 'Sessions Done', value: String(pastSessions.length) },
          { label: 'Avg. Score', value: `${avgScore}/100` },
          { label: 'Evaluated', value: String(scoredSessions.length) },
        ].map(({ label, value }) => (
          <div
            key={label}
            className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 text-center space-y-1 shadow-sm"
          >
            <p className="text-3xl font-bold tracking-tight text-[#1C1510] dark:text-white font-mono">
              {value}
            </p>
            <p className="text-sm font-medium text-[#5C544E] dark:text-slate-400">{label}</p>
          </div>
        ))}
      </div>

      {/* Past Sessions Card */}
      <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-4">
        <h3 className="text-lg font-semibold text-[#1C1510] dark:text-white">Past Sessions</h3>

        {historyLoading ? (
          <div className="flex items-center gap-2 text-sm text-[#5C544E] dark:text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-[#C2410C]" />
            Loading interview history...
          </div>
        ) : pastSessions.length === 0 ? (
          <p className="text-sm text-[#5C544E] dark:text-slate-400">
            No mock interview sessions completed yet.
          </p>
        ) : (
          <div className="space-y-3">
            {pastSessions.map((s) => {
              const id = String(s._id || s.id);
              const scoreVal = s.overallScore ?? s.score;
              const dateLabel = s.createdAt
                ? new Date(s.createdAt).toLocaleDateString()
                : s.date || 'Recent';
              return (
                <button
                  type="button"
                  key={id}
                  onClick={() => loadReportMutation.mutate(s)}
                  disabled={loadReportMutation.isPending}
                  className="w-full text-left p-4 rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-[#FAF6F0]/60 dark:bg-white/5 flex items-center justify-between hover:bg-[#FAF6F0] dark:hover:bg-white/10 transition gap-4 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#FDF3EB] dark:bg-[#22C55E]/10 flex items-center justify-center shrink-0">
                      <MonitorPlay className="w-5 h-5 text-[#C2410C] dark:text-[#22C55E]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1C1510] dark:text-white truncate">
                        {s.targetRole || s.role || 'Mock Interview'}
                      </p>
                      <p className="text-xs text-[#5C544E] dark:text-slate-400 flex items-center gap-1.5 mt-0.5 capitalize">
                        <Clock className="w-3.5 h-3.5 text-[#5C544E]" />
                        <span>{dateLabel}</span>
                        <span>•</span>
                        <span>{s.type || 'technical'}</span>
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap bg-[#FEF6E9] text-[#D97706] border border-[#F9E1B8] dark:bg-[#F59E0B]/10 dark:text-[#F59E0B] dark:border-transparent font-mono shrink-0">
                    <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706] dark:fill-[#F59E0B] dark:text-[#F59E0B]" />
                    {scoreVal !== undefined ? `${scoreVal}/100` : s.status || 'View'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
