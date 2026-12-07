import { useState, useEffect, useRef } from 'react';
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
  Flag,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { cn } from '../lib/utils';
import { studentServiceApi } from '../api/student.api';
import { normalizeApiError } from '../lib/api';
import { createSocketClient } from '../lib/socket';
import FormError from '../components/common/FormError';

const TARGET_ROLES = [
  'Frontend Engineer',
  'Full Stack Developer',
  'Backend Engineer',
  'Software Engineer',
  'Data Engineer',
];

const CATEGORIES = [
  { label: 'Technical', value: 'technical' },
  { label: 'Behavioral', value: 'behavioral' },
  { label: 'Mixed', value: 'mixed' },
  { label: 'Project', value: 'project' },
  { label: 'HR', value: 'hr' },
];

const DURATION_OPTIONS = Array.from({ length: 18 }, (_, i) => (i + 1) * 5);

function makeRequestId() {
  return `ans-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function MockInterviewPage() {
  const qc = useQueryClient();
  const socketRef = useRef(null);
  const questionReceivedAtRef = useRef(Date.now());
  const activeSessionIdRef = useRef(null);

  const [stage, setStage] = useState('idle'); // 'idle' | 'setup' | 'active' | 'summary'
  const [targetRole, setTargetRole] = useState('Frontend Engineer');
  const [category, setCategory] = useState('technical');
  const [difficulty, setDifficulty] = useState('medium');
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [title, setTitle] = useState('');

  const [activeSessionId, setActiveSessionId] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [streamingText, setStreamingText] = useState('');
  const [answer, setAnswer] = useState('');
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const [socketBusy, setSocketBusy] = useState(false);
  const [report, setReport] = useState(null);
  const [actionError, setActionError] = useState(null);

  useEffect(() => {
    activeSessionIdRef.current = activeSessionId;
  }, [activeSessionId]);

  const disconnectSocket = () => {
    if (socketRef.current) {
      socketRef.current.removeAllListeners();
      socketRef.current.disconnect();
      socketRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      disconnectSocket();
    };
  }, []);

  const { data: historyRes, isLoading: historyLoading } = useQuery({
    queryKey: ['interviews-history'],
    queryFn: () => studentServiceApi.getInterviewHistory({ page: 1, limit: 20 }),
  });

  const { data: resumeRes } = useQuery({
    queryKey: ['resume'],
    queryFn: async () => {
      const data = await studentServiceApi.getResume();
      return data?.resume ?? data ?? null;
    },
    retry: false,
  });

  const { data: parsedResumeRes } = useQuery({
    queryKey: ['parsed-resume'],
    queryFn: () => studentServiceApi.getParsedResume(),
    enabled: Boolean(resumeRes),
    retry: false,
  });

  const confirmedResumeId =
    resumeRes?.confirmedAt || parsedResumeRes?.confirmedAt
      ? resumeRes?._id || resumeRes?.id || parsedResumeRes?.resumeId || null
      : null;

  const pastSessions = Array.isArray(historyRes?.items)
    ? historyRes.items
    : Array.isArray(historyRes?.data)
      ? historyRes.data
      : Array.isArray(historyRes?.interviews)
        ? historyRes.interviews
        : Array.isArray(historyRes)
          ? historyRes
          : [];

  const fetchFinalReport = async (interviewId) => {
    try {
      const rep = await studentServiceApi.getInterviewReport(interviewId);
      setReport(rep?.report ?? rep);
      setStage('summary');
      qc.invalidateQueries({ queryKey: ['interviews-history'] });
    } catch (err) {
      setActionError(err.normalized || normalizeApiError(err));
    } finally {
      setSocketBusy(false);
      disconnectSocket();
    }
  };

  const connectAndJoinInterview = (interviewId) => {
    disconnectSocket();
    const socket = createSocketClient(localStorage.getItem('cs_token'));
    socketRef.current = socket;
    let hasJoinedOnce = false;

    socket.on('connect', () => {
      if (hasJoinedOnce) {
        socket.emit('interview:resume', { interviewId });
      } else {
        socket.emit('interview:join', { interviewId });
      }
    });

    socket.on('interview:joined', () => {
      if (!hasJoinedOnce) {
        hasJoinedOnce = true;
        setSocketBusy(true);
        socket.emit('interview:start', { interviewId });
      }
    });

    socket.on('interview:started', (session) => {
      if (typeof session?.remainingSeconds === 'number') {
        setRemainingSeconds(session.remainingSeconds);
      }
    });

    socket.on('interview:timer', (payload) => {
      if (typeof payload?.remainingSeconds === 'number') {
        setRemainingSeconds(payload.remainingSeconds);
      }
    });

    socket.on('interview:question:stream', ({ delta, reset }) => {
      setStreamingText((prev) => (reset ? delta || '' : `${prev}${delta || ''}`));
    });

    socket.on('interview:question', (q) => {
      setCurrentQuestion(q);
      setStreamingText('');
      setSocketBusy(false);
      questionReceivedAtRef.current = Date.now();
    });

    socket.on('interview:next_question', (q) => {
      setCurrentQuestion(q);
      setStreamingText('');
      setAnswer('');
      setSocketBusy(false);
      questionReceivedAtRef.current = Date.now();
    });

    socket.on('interview:answer_received', () => {
      setAnswer('');
    });

    socket.on('interview:completed', () => {
      const id = activeSessionIdRef.current || interviewId;
      fetchFinalReport(id);
    });

    socket.on('interview:error', (err) => {
      setSocketBusy(false);
      setActionError({
        message: err?.message || 'Interview socket error occurred.',
      });
    });

    socket.on('connect_error', (err) => {
      setSocketBusy(false);
      setActionError({
        message: err?.message || 'Failed to connect to interview server.',
      });
    });

    socket.connect();
  };

  const createMutation = useMutation({
    mutationFn: () => {
      const payload = {
        targetRole: targetRole.trim(),
        category,
        difficulty,
        durationMinutes: Number(durationMinutes),
        ...(confirmedResumeId ? { resumeId: confirmedResumeId } : {}),
        ...(title.trim().length >= 2 ? { title: title.trim() } : {}),
      };
      return studentServiceApi.createInterview(payload);
    },
    onSuccess: (res) => {
      setActionError(null);
      const session = res?.interview ?? res;
      const interviewId = String(session?.id || session?._id || '');
      if (!interviewId) {
        setActionError({ message: 'Failed to initialize interview session ID.' });
        return;
      }
      setActiveSessionId(interviewId);
      setCurrentQuestion(null);
      setStreamingText('');
      setAnswer('');
      setRemainingSeconds(Number(durationMinutes) * 60);
      setReport(null);
      setStage('active');
      qc.invalidateQueries({ queryKey: ['interviews-history'] });
      connectAndJoinInterview(interviewId);
    },
    onError: (err) => setActionError(err.normalized || normalizeApiError(err)),
  });

  const loadReportMutation = useMutation({
    mutationFn: async (session) => {
      const id = String(session.id || session._id);
      const rep = await studentServiceApi.getInterviewReport(id);
      return { session, report: rep?.report ?? rep };
    },
    onSuccess: ({ session, report: rep }) => {
      setActionError(null);
      setTargetRole(session.targetRole || rep?.targetRole || 'Mock Interview');
      setCategory(session.category || rep?.category || 'technical');
      setReport(rep);
      setStage('summary');
    },
    onError: (err) => setActionError(err.normalized || normalizeApiError(err)),
  });

  const handleSubmitAnswer = (e) => {
    e.preventDefault();
    if (!answer.trim() || !currentQuestion || !socketRef.current || !activeSessionId) return;
    setActionError(null);
    setSocketBusy(true);
    const latencyMs = Math.max(0, Date.now() - questionReceivedAtRef.current);
    socketRef.current.emit('interview:answer', {
      interviewId: activeSessionId,
      questionNumber: currentQuestion.questionNumber,
      answer: answer.trim(),
      requestId: makeRequestId(),
      latencyMs,
    });
  };

  const handleFinishEarly = () => {
    if (!socketRef.current || !activeSessionId) return;
    setSocketBusy(true);
    socketRef.current.emit('interview:finish', { interviewId: activeSessionId });
  };

  const handleExitSession = () => {
    disconnectSocket();
    setStage('idle');
    setActiveSessionId(null);
    setCurrentQuestion(null);
    setStreamingText('');
    setSocketBusy(false);
    setActionError(null);
  };

  const scoredSessions = pastSessions.filter(
    (s) => typeof (s.overallScore ?? s.score) === 'number'
  );
  const avgScore = scoredSessions.length
    ? Math.round(
        scoredSessions.reduce((acc, s) => acc + (s.overallScore ?? s.score ?? 0), 0) /
          scoredSessions.length
      )
    : 0;

  const formatTime = (sec) => {
    const safe = Math.max(0, Number(sec) || 0);
    const m = String(Math.floor(safe / 60)).padStart(2, '0');
    const s = String(safe % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const feedback = report?.feedback || {};
  const reportQuestions = Array.isArray(report?.questions) ? report.questions : [];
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
            onClick={handleExitSession}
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
                Practice technical &amp; behavioral interviews with a live streaming AI interviewer. Get instant feedback, scoring breakdowns, and actionable tips.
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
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

            <div>
              <label className="block text-xs font-medium text-[#5C544E] dark:text-zinc-400 mb-1.5">
                Duration
              </label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C]"
              >
                {DURATION_OPTIONS.map((mins) => (
                  <option key={mins} value={mins}>
                    {mins} minutes
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5C544E] dark:text-zinc-400 mb-1.5">
              Session Title (optional)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Pre-placement Frontend Practice"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C]"
            />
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
      {stage === 'active' && (
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E5E1D8]/60 dark:border-white/10">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#C2410C] dark:text-[#22C55E]">
                {targetRole} · {category} · {difficulty}
              </span>
              <p className="text-xs text-[#5C544E] dark:text-zinc-400 mt-0.5">
                {currentQuestion
                  ? `Question ${currentQuestion.questionNumber} (${currentQuestion.questionType || category})`
                  : 'Connecting to AI interviewer...'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {remainingSeconds !== null && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold bg-[#FAF6F0] text-[#1C1510] border border-[#E5E1D8] dark:bg-white/10 dark:text-white dark:border-white/10">
                  <Clock className="w-3.5 h-3.5 text-[#C2410C] dark:text-[#22C55E]" />
                  {formatTime(remainingSeconds)}
                </span>
              )}
              <button
                type="button"
                onClick={handleFinishEarly}
                disabled={socketBusy}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border border-rose-200 dark:border-rose-500/30 text-[#B91C1C] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
              >
                <Flag className="w-3 h-3" />
                End Early
              </button>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 min-h-[76px] flex items-center">
            {streamingText ? (
              <p className="text-base font-semibold text-[#1C1510] dark:text-white leading-relaxed">
                {streamingText}
                <span className="inline-block w-1.5 h-4 ml-1 bg-[#C2410C] dark:bg-[#22C55E] animate-pulse align-middle" />
              </p>
            ) : currentQuestion ? (
              <p className="text-base font-semibold text-[#1C1510] dark:text-white leading-relaxed">
                {currentQuestion.questionText}
              </p>
            ) : (
              <div className="flex items-center gap-2 text-sm text-[#5C544E] dark:text-zinc-400">
                <Loader2 className="w-4 h-4 animate-spin text-[#C2410C] dark:text-[#22C55E]" />
                Preparing your interview question...
              </div>
            )}
          </div>

          <form onSubmit={handleSubmitAnswer} className="space-y-3">
            <textarea
              rows={5}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              disabled={!currentQuestion || socketBusy}
              placeholder="Type your structured answer here (mention architecture, tradeoffs, or STAR examples)..."
              className="w-full p-4 rounded-xl text-sm bg-white dark:bg-[#09090B] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white placeholder:text-[#5C544E]/60 focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15 dark:focus:border-[#22C55E] disabled:opacity-60"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#5C544E] dark:text-zinc-400">
                {answer.trim()
                  ? `${answer.trim().split(/\s+/).length} words`
                  : 'Aim for 2–4 concise sentences'}
              </span>
              <button
                type="submit"
                disabled={!answer.trim() || !currentQuestion || socketBusy}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#C2410C] hover:bg-[#A83204] disabled:opacity-50 text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                {socketBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Submit Answer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Session Summary / Persisted Report */}
      {stage === 'summary' && report && (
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
                  {category} Round · Evaluation: {report.evaluationStatus || 'completed'}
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

          {feedback.overallSummary && (
            <p className="text-sm text-[#1C1510] dark:text-zinc-200 leading-relaxed">
              {feedback.overallSummary}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {Array.isArray(feedback.strengths) && feedback.strengths.length > 0 && (
              <div className="p-4 rounded-xl bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8] dark:border-white/10">
                <p className="font-semibold text-[#C2410C] dark:text-[#22C55E] mb-1.5">Strengths</p>
                <ul className="list-disc pl-4 space-y-1 text-[#1C1510] dark:text-zinc-200">
                  {feedback.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            )}
            {Array.isArray(feedback.weaknesses) && feedback.weaknesses.length > 0 && (
              <div className="p-4 rounded-xl bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8] dark:border-white/10">
                <p className="font-semibold text-[#D97706] dark:text-[#F59E0B] mb-1.5">Weaknesses</p>
                <ul className="list-disc pl-4 space-y-1 text-[#1C1510] dark:text-zinc-200">
                  {feedback.weaknesses.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
            {Array.isArray(feedback.incorrectConcepts) && feedback.incorrectConcepts.length > 0 && (
              <div className="p-4 rounded-xl bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20">
                <p className="font-semibold text-[#B91C1C] dark:text-rose-400 mb-1.5">
                  Incorrect Concepts
                </p>
                <ul className="list-disc pl-4 space-y-1 text-[#1C1510] dark:text-zinc-200">
                  {feedback.incorrectConcepts.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
            {Array.isArray(feedback.recommendations) && feedback.recommendations.length > 0 && (
              <div className="p-4 rounded-xl bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8] dark:border-white/10">
                <p className="font-semibold text-[#1C1510] dark:text-white mb-1.5">
                  Recommendations
                </p>
                <ul className="list-disc pl-4 space-y-1 text-[#1C1510] dark:text-zinc-200">
                  {feedback.recommendations.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {Array.isArray(feedback.topicsToStudy) && feedback.topicsToStudy.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#5C544E] dark:text-zinc-400">
                Topics to Study:
              </span>
              {feedback.topicsToStudy.map((t, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 rounded-full text-xs font-medium bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-zinc-200"
                >
                  {t}
                </span>
              ))}
            </div>
          )}

          <div className="space-y-4">
            {reportQuestions.map((q, idx) => (
              <div
                key={q.questionNumber || idx}
                className="p-4 rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-[#FAF6F0]/60 dark:bg-[#16161A] space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-mono uppercase text-[#C2410C] dark:text-[#22C55E]">
                      {q.questionType || category}
                    </span>
                    <p className="text-sm font-semibold text-[#1C1510] dark:text-white">
                      Q{q.questionNumber || idx + 1}. {q.questionText}
                    </p>
                  </div>
                  {q.evaluation?.score !== undefined && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30 shrink-0">
                      {q.evaluation.score}/100
                    </span>
                  )}
                </div>

                {q.answer && (
                  <p className="text-xs text-[#1C1510] dark:text-zinc-200 bg-white dark:bg-white/5 p-2.5 rounded-lg border border-[#E5E1D8]/70 dark:border-white/10">
                    <strong>Your Answer:</strong> {q.answer}
                  </p>
                )}

                {q.evaluation?.feedback && (
                  <p className="text-xs text-[#5C544E] dark:text-zinc-300">
                    {q.evaluation.feedback}
                  </p>
                )}

                {Array.isArray(q.evaluation?.strengths) && q.evaluation.strengths.length > 0 && (
                  <p className="text-xs text-[#C2410C] dark:text-[#22C55E]">
                    <strong>Strengths:</strong> {q.evaluation.strengths.join('; ')}
                  </p>
                )}

                {Array.isArray(q.evaluation?.improvements) && q.evaluation.improvements.length > 0 && (
                  <p className="text-xs text-[#D97706] dark:text-[#F59E0B]">
                    <strong>Improvements:</strong> {q.evaluation.improvements.join('; ')}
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
              const id = String(s.id || s._id);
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
                        {s.targetRole || s.title || 'Mock Interview'}
                      </p>
                      <p className="text-xs text-[#5C544E] dark:text-slate-400 flex items-center gap-1.5 mt-0.5 capitalize">
                        <Clock className="w-3.5 h-3.5 text-[#5C544E]" />
                        <span>{dateLabel}</span>
                        <span>•</span>
                        <span>{s.category || 'technical'}</span>
                        {s.completionStatus && (
                          <>
                            <span>•</span>
                            <span>{s.completionStatus}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap bg-[#FEF6E9] text-[#D97706] border border-[#F9E1B8] dark:bg-[#F59E0B]/10 dark:text-[#F59E0B] dark:border-transparent font-mono shrink-0">
                    <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706] dark:fill-[#F59E0B] dark:text-[#F59E0B]" />
                    {typeof scoreVal === 'number'
                      ? `${scoreVal}/100`
                      : s.evaluationStatus || 'View'}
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
