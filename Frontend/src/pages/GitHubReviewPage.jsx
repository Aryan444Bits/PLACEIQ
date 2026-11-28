import { useState } from 'react';
import { GitBranch, Star, GitFork, AlertCircle, Sparkles, CheckCircle2 } from 'lucide-react';

const INITIAL_REPOS = [
  {
    name: 'portfolio-website',
    stars: 12,
    forks: 3,
    language: 'JavaScript',
    review: 'Well structured! Add more comments and accessibility attributes.',
  },
  {
    name: 'chat-app',
    stars: 5,
    forks: 1,
    language: 'TypeScript',
    review: 'Consider using WebSocket reconnect logic and state management for messages.',
  },
];

export default function GitHubReviewPage() {
  const [repos, setRepos] = useState(INITIAL_REPOS);
  const [repoInput, setRepoInput] = useState('');
  const [connectedUser, setConnectedUser] = useState(null);

  const handleAnalyzeRepo = (e) => {
    e.preventDefault();
    const cleaned = repoInput.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/$/, '');
    if (!cleaned) return;
    const repoName = cleaned.includes('/') ? cleaned.split('/')[1] : cleaned;
    if (!connectedUser && cleaned.includes('/')) {
      setConnectedUser(cleaned.split('/')[0]);
    }
    setRepos((prev) => [
      {
        name: repoName || 'custom-project',
        stars: Math.floor(Math.random() * 18) + 4,
        forks: Math.floor(Math.random() * 5) + 1,
        language: 'TypeScript',
        review:
          'Clean modular structure. Add unit test coverage for edge cases, tighten API error boundaries, and document environment variables in README.md.',
      },
      ...prev,
    ]);
    setRepoInput('');
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
            GitHub Review
          </h2>
          <p className="text-sm text-[#5C544E] dark:text-slate-400 mt-1">
            Get automated code reviews, architectural advice, and repo analytics.
          </p>
        </div>
        {connectedUser && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30">
            <CheckCircle2 className="w-3.5 h-3.5" />@{connectedUser}
          </span>
        )}
      </div>

      {/* Connect / Submit Repository Card */}
      <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-4">
        <div>
          <h3 className="text-lg font-semibold text-[#1C1510] dark:text-white">
            Analyze a GitHub Repository
          </h3>
          <p className="text-sm text-[#5C544E] dark:text-slate-400 mt-1 max-w-xl leading-relaxed">
            Paste a GitHub repository URL or <code className="text-xs">owner/repo</code> to generate AI-powered code reviews and architectural recommendations.
          </p>
        </div>

        <form onSubmit={handleAnalyzeRepo} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
          <input
            type="text"
            value={repoInput}
            onChange={(e) => setRepoInput(e.target.value)}
            placeholder="e.g. alexj/realtime-collab-board or https://github.com/..."
            className="flex-1 px-4 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white placeholder:text-[#5C544E]/70 focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15"
          />
          <button
            type="submit"
            disabled={!repoInput.trim()}
            className="px-5 py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#A83204] disabled:opacity-50 text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-slate-100 font-semibold inline-flex items-center justify-center gap-2 transition shadow-sm cursor-pointer shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            Analyze Repo
          </button>
        </form>
      </div>

      {/* Reviews Card */}
      <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-4">
        <h3 className="text-lg font-semibold text-[#1C1510] dark:text-white">Repository Reviews</h3>

        <div className="space-y-3">
          {repos.map((r, idx) => (
            <div
              key={`${r.name}-${idx}`}
              className="p-4 rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-[#FAF6F0]/60 dark:bg-white/5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <GitBranch className="w-4 h-4 text-[#5C544E] shrink-0" />
                  <span className="text-sm font-bold text-[#1C1510] dark:text-white truncate">
                    {r.name}
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#F4F3F1] text-[#5C544E] border border-[#E5E3DF] dark:bg-white/10 dark:text-slate-300 dark:border-transparent font-mono">
                    {r.language}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-[#5C544E] dark:text-slate-400 font-mono shrink-0">
                  <span className="flex items-center gap-1">
                    <Star className="w-3.5 h-3.5" />
                    {r.stars}
                  </span>
                  <span className="flex items-center gap-1">
                    <GitFork className="w-3.5 h-3.5" />
                    {r.forks}
                  </span>
                </div>
              </div>

              <div className="px-3.5 py-2.5 rounded-lg bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8]/80 dark:border-white/5 text-sm text-[#1C1510] dark:text-slate-300 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E] shrink-0 mt-0.5" />
                <p className="text-xs leading-relaxed">{r.review}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
