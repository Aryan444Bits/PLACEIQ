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
} from 'lucide-react';
import { cn } from '../lib/utils';

const QUESTION_BANK = {
  'Frontend Engineer': {
    Technical: [
      {
        q: 'Explain how React reconciliation and keys work when rendering dynamic lists.',
        keywords: ['virtual dom', 'diff', 'key', 're-render', 'identity', 'fiber'],
        ideal: 'React uses keys to match elements across renders during Fiber reconciliation, avoiding unnecessary DOM mutations and preserving component state.',
      },
      {
        q: 'How would you optimize a slow-rendering dashboard with frequent WebSocket updates?',
        keywords: ['memo', 'usememo', 'debounce', 'throttle', 'virtual', 'batch'],
        ideal: 'Batch incoming socket events, memoize expensive child subtrees with React.memo/useMemo, and virtualize long lists.',
      },
      {
        q: 'What is the difference between CSS Grid and Flexbox, and when do you choose each?',
        keywords: ['1d', '2d', 'row', 'column', 'layout', 'grid', 'flex'],
        ideal: 'Flexbox excels at 1-dimensional alignment (row or column), while CSS Grid handles 2-dimensional layouts with explicit tracks.',
      },
    ],
    Behavioral: [
      {
        q: 'Tell me about a time you resolved a tricky UI performance or accessibility bug.',
        keywords: ['lighthouse', 'aria', 'profile', 'measure', 'impact', 'fix'],
        ideal: 'Structure with STAR: describe the bottleneck, profiling tool used, accessibility/perf fix, and measurable improvement.',
      },
      {
        q: 'How do you handle disagreements with a designer or backend engineer on API contracts?',
        keywords: ['tradeoff', 'collaborate', 'user', 'prototype', 'compromise', 'data'],
        ideal: 'Focus on user impact, propose concrete tradeoffs, and align on a shared contract early.',
      },
    ],
  },
  'Full Stack Developer': {
    Technical: [
      {
        q: 'How do you design idempotent REST APIs for payment or job application submissions?',
        keywords: ['idempotency', 'key', 'unique', 'retry', 'status', 'transaction'],
        ideal: 'Require a client-generated Idempotency-Key header stored in Redis/DB within a transaction so retries return the original response.',
      },
      {
        q: 'Explain JWT access vs refresh token rotation and how you prevent XSS token theft.',
        keywords: ['httponly', 'cookie', 'short', 'refresh', 'rotate', 'xss'],
        ideal: 'Keep access tokens short-lived, store refresh tokens in HttpOnly Secure SameSite cookies, and rotate refresh tokens on use.',
      },
      {
        q: 'When would you add a database index, and what are the write tradeoffs?',
        keywords: ['b-tree', 'query', 'read', 'write', 'insert', 'cardinality'],
        ideal: 'Index high-cardinality filter/join columns to speed up reads, balancing against slower writes and extra storage.',
      },
    ],
    Behavioral: [
      {
        q: 'Describe a feature you owned end-to-end from database schema to production deployment.',
        keywords: ['schema', 'api', 'frontend', 'test', 'deploy', 'monitor'],
        ideal: 'Walk through schema design, API validation, frontend integration, testing, and post-launch monitoring.',
      },
      {
        q: 'Tell me about a production incident you debugged under time pressure.',
        keywords: ['logs', 'rollback', 'root cause', 'postmortem', 'fix'],
        ideal: 'Highlight calm triage, log/metric inspection, mitigation/rollback, and preventive postmortem action items.',
      },
    ],
  },
  'Backend Engineer': {
    Technical: [
      {
        q: 'How do you implement rate limiting for a public API gateway?',
        keywords: ['token bucket', 'sliding window', 'redis', '429', 'distributed'],
        ideal: 'Use Redis atomic counters with a sliding window or token bucket algorithm and return HTTP 429 with Retry-After.',
      },
      {
        q: 'Explain database connection pooling and why exhausting connections crashes services.',
        keywords: ['pool', 'timeout', 'concurrency', 'reuse', 'queue', 'latency'],
        ideal: 'Pools reuse TCP/auth handshakes, bound max concurrent DB connections, and prevent memory/CPU exhaustion under traffic spikes.',
      },
    ],
    Behavioral: [
      {
        q: 'How do you prioritize technical debt versus shipping new product features?',
        keywords: ['risk', 'velocity', 'impact', 'incremental', 'stakeholder'],
        ideal: 'Quantify reliability/velocity risk, bundle small refactors with feature work, and align with stakeholders on larger paydowns.',
      },
    ],
  },
};

const INITIAL_SESSIONS = [
  { role: 'Frontend Engineer', date: '2 days ago', score: 78, type: 'Technical' },
  { role: 'Full Stack Developer', date: '5 days ago', score: 82, type: 'Behavioral' },
];

export default function MockInterviewPage() {
  const [pastSessions, setPastSessions] = useState(INITIAL_SESSIONS);
  const [stage, setStage] = useState('idle'); // 'idle' | 'setup' | 'active' | 'summary'
  const [role, setRole] = useState('Frontend Engineer');
  const [interviewType, setInterviewType] = useState('Technical');
  const [questions, setQuestions] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [responses, setResponses] = useState([]);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (stage !== 'active') return;
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [stage]);

  const startSession = () => {
    const bank =
      QUESTION_BANK[role]?.[interviewType] ||
      QUESTION_BANK['Frontend Engineer'].Technical;
    setQuestions(bank);
    setCurrentIdx(0);
    setAnswer('');
    setResponses([]);
    setElapsedSec(0);
    setStage('active');
  };

  const evaluateAnswer = (text, qObj) => {
    const lower = text.toLowerCase();
    const hits = qObj.keywords.filter((kw) => lower.includes(kw));
    const lengthBonus = Math.min(25, Math.floor(text.trim().split(/\s+/).length * 1.2));
    const keywordScore = Math.round((hits.length / Math.max(1, qObj.keywords.length)) * 60);
    const score = Math.min(98, Math.max(58, 30 + lengthBonus + keywordScore));
    const feedback =
      hits.length >= 2
        ? `Strong coverage of key concepts (${hits.slice(0, 3).join(', ')}). Consider adding concrete production metrics.`
        : `Good start. Try mentioning concepts like ${qObj.keywords.slice(0, 3).join(', ')} for a sharper answer.`;
    return { score, feedback, ideal: qObj.ideal };
  };

  const handleSubmitAnswer = (e) => {
    e.preventDefault();
    if (!answer.trim()) return;
    const currentQ = questions[currentIdx];
    const evalResult = evaluateAnswer(answer, currentQ);
    const nextResponses = [
      ...responses,
      { question: currentQ.q, answer: answer.trim(), ...evalResult },
    ];
    setResponses(nextResponses);
    setAnswer('');

    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
    } else {
      const avg = Math.round(
        nextResponses.reduce((acc, r) => acc + r.score, 0) / nextResponses.length
      );
      setPastSessions((prev) => [
        { role, date: 'Just now', score: avg, type: interviewType },
        ...prev,
      ]);
      setStage('summary');
    }
  };

  const avgScore = pastSessions.length
    ? Math.round(pastSessions.reduce((acc, s) => acc + s.score, 0) / pastSessions.length)
    : 80;

  const formatTime = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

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
            onClick={() => setStage('idle')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] text-[#5C544E] dark:text-zinc-300 hover:bg-[#FAF6F0] dark:hover:bg-white/5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Exit Session
          </button>
        )}
      </div>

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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5C544E] dark:text-zinc-400 mb-1.5">
                Target Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C]"
              >
                {Object.keys(QUESTION_BANK).map((r) => (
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
                {['Technical', 'Behavioral'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setInterviewType(t)}
                    className={cn(
                      'py-2.5 rounded-xl text-sm font-medium border transition-colors cursor-pointer',
                      interviewType === t
                        ? 'bg-[#FFF0E6] text-[#C2410C] border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                        : 'bg-[#FAF6F0] text-[#5C544E] border-[#E5E1D8] dark:bg-[#16161A] dark:text-zinc-400 dark:border-white/10'
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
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
              onClick={startSession}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              Begin Session <ArrowRight className="w-4 h-4" />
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
                {role} · {interviewType}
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
              {questions[currentIdx].q}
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
                disabled={!answer.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#C2410C] hover:bg-[#A83204] disabled:opacity-50 text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {currentIdx + 1 < questions.length ? 'Submit & Next' : 'Finish & Score'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Session Summary */}
      {stage === 'summary' && (
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E5E1D8]/60 dark:border-white/10">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-7 h-7 text-[#C2410C] dark:text-[#22C55E]" />
              <div>
                <h3 className="text-lg font-bold text-[#1C1510] dark:text-white">
                  Session Complete — {role}
                </h3>
                <p className="text-xs text-[#5C544E] dark:text-zinc-400">
                  Completed in {formatTime(elapsedSec)} · {interviewType} Round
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

          <div className="space-y-4">
            {responses.map((res, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-[#FAF6F0]/60 dark:bg-[#16161A] space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold text-[#1C1510] dark:text-white">
                    Q{idx + 1}. {res.question}
                  </p>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30 shrink-0">
                    {res.score}/100
                  </span>
                </div>
                <p className="text-xs text-[#5C544E] dark:text-zinc-300">{res.feedback}</p>
                <p className="text-xs text-[#1C1510] dark:text-zinc-200 bg-white dark:bg-white/5 p-2.5 rounded-lg border border-[#E5E1D8]/70 dark:border-white/10">
                  <strong>Model Takeaway:</strong> {res.ideal}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {[
          { label: 'Sessions Done', value: String(pastSessions.length + 5) },
          { label: 'Avg. Score', value: `${avgScore}/100` },
          { label: 'Top Percentile', value: '15%' },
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

        <div className="space-y-3">
          {pastSessions.map((s, idx) => (
            <div
              key={`${s.role}-${s.date}-${idx}`}
              className="p-4 rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-[#FAF6F0]/60 dark:bg-white/5 flex items-center justify-between hover:bg-[#FAF6F0] dark:hover:bg-white/10 transition gap-4"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#FDF3EB] dark:bg-[#22C55E]/10 flex items-center justify-center shrink-0">
                  <MonitorPlay className="w-5 h-5 text-[#C2410C] dark:text-[#22C55E]" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1C1510] dark:text-white truncate">
                    {s.role}
                  </p>
                  <p className="text-xs text-[#5C544E] dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                    <Clock className="w-3.5 h-3.5 text-[#5C544E]" />
                    <span>{s.date}</span>
                    <span>•</span>
                    <span>{s.type}</span>
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap bg-[#FEF6E9] text-[#D97706] border border-[#F9E1B8] dark:bg-[#F59E0B]/10 dark:text-[#F59E0B] dark:border-transparent font-mono shrink-0">
                <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706] dark:fill-[#F59E0B] dark:text-[#F59E0B]" />
                {s.score}/100
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
