import { useState } from 'react';
import { GitBranch, Star, GitFork, AlertCircle, Sparkles, CheckCircle2, Loader2, X } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { studentServiceApi } from '../api/student.api';
import { normalizeApiError } from '../lib/api';
import FormError from '../components/common/FormError';

function normalizeGitHubUrl(input) {
  const trimmed = input.trim().replace(/\/$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://github.com/${trimmed.replace(/^\/+/, '')}`;
}

export default function GitHubReviewPage() {
  const qc = useQueryClient();
  const [repoInput, setRepoInput] = useState('');
  const [selectedReviewId, setSelectedReviewId] = useState(null);
  const [submitError, setSubmitError] = useState(null);

  const { data: reviewsRes, isLoading, error: listError } = useQuery({
    queryKey: ['project-reviews'],
    queryFn: () => studentServiceApi.getProjectReviews({ page: 1, limit: 20 }),
  });

  const reviews = Array.isArray(reviewsRes?.data)
    ? reviewsRes.data
    : Array.isArray(reviewsRes?.reviews)
      ? reviewsRes.reviews
      : Array.isArray(reviewsRes)
        ? reviewsRes
        : [];

  const { data: detailRes, isLoading: detailLoading } = useQuery({
    queryKey: ['project-review-detail', selectedReviewId],
    queryFn: () => studentServiceApi.getProjectReviewById(selectedReviewId),
    enabled: Boolean(selectedReviewId),
  });

  const selectedReview = detailRes?.review ?? detailRes ?? null;

  const createMutation = useMutation({
    mutationFn: (repoUrl) => studentServiceApi.createProjectReview({ repoUrl }),
    onSuccess: (res) => {
      setSubmitError(null);
      setRepoInput('');
      const created = res?.review ?? res;
      if (created?._id || created?.id) {
        setSelectedReviewId(String(created._id || created.id));
      }
      qc.invalidateQueries({ queryKey: ['project-reviews'] });
    },
    onError: (err) => setSubmitError(err.normalized || normalizeApiError(err)),
  });

  const handleAnalyzeRepo = (e) => {
    e.preventDefault();
    const repoUrl = normalizeGitHubUrl(repoInput);
    if (!repoUrl) {
      setSubmitError({ message: 'Please enter a GitHub repository URL or owner/repo.' });
      return;
    }
    setSubmitError(null);
    createMutation.mutate(repoUrl);
  };

  const firstOwner = reviews[0]?.repoMetadata?.owner || reviews[0]?.owner || reviews[0]?.repoOwner || null;

  const selectedOverview =
    selectedReview?.aiReview?.overview ||
    selectedReview?.summary ||
    selectedReview?.review ||
    selectedReview?.feedback ||
    '';
  const selectedWeaknesses =
    selectedReview?.aiReview?.weaknesses || selectedReview?.strengths || [];
  const selectedImprovements =
    selectedReview?.aiReview?.suggestedImprovements ||
    selectedReview?.improvements ||
    selectedReview?.suggestions ||
    [];
  const selectedIssues = selectedReview?.issues || [];
  const selectedSuggestions = selectedReview?.suggestions || [];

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
        {firstOwner && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30">
            <CheckCircle2 className="w-3.5 h-3.5" />@{firstOwner}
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
            disabled={!repoInput.trim() || createMutation.isPending}
            className="px-5 py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#A83204] disabled:opacity-50 text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-slate-100 font-semibold inline-flex items-center justify-center gap-2 transition shadow-sm cursor-pointer shrink-0"
          >
            {createMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            Analyze Repo
          </button>
        </form>

        {submitError && <FormError error={submitError} />}
      </div>

      {/* Selected Review Detail Card */}
      {selectedReviewId && (
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold text-[#1C1510] dark:text-white">
                {selectedReview?.repoMetadata?.fullName ||
                  selectedReview?.repoName ||
                  selectedReview?.name ||
                  selectedReview?.repoUrl ||
                  'Review Details'}
              </h3>
              {(selectedReview?.score !== undefined || selectedReview?.overallScore !== undefined) && (
                <p className="text-xs text-[#C2410C] dark:text-[#22C55E] font-mono font-semibold mt-0.5">
                  Score: {selectedReview.overallScore ?? selectedReview.score}/100
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedReviewId(null)}
              className="p-1.5 rounded-lg text-[#5C544E] hover:bg-[#FAF6F0] dark:text-slate-400 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {detailLoading ? (
            <div className="flex items-center gap-2 text-sm text-[#5C544E] dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-[#C2410C]" />
              Loading review details...
            </div>
          ) : selectedReview ? (
            <div className="space-y-3 text-xs text-[#1C1510] dark:text-slate-300">
              {selectedOverview && <p className="leading-relaxed">{selectedOverview}</p>}

              {Array.isArray(selectedIssues) && selectedIssues.length > 0 && (
                <div>
                  <p className="font-semibold mb-1">Issues</p>
                  <ul className="list-disc pl-5 space-y-1">
                    {selectedIssues.map((item, idx) => (
                      <li key={idx}>
                        {typeof item === 'string' ? item : item.message || item.title || JSON.stringify(item)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {Array.isArray(selectedWeaknesses) && selectedWeaknesses.length > 0 && (
                <div>
                  <p className="font-semibold mb-1">Weaknesses</p>
                  <ul className="list-disc pl-5 space-y-1">
                    {selectedWeaknesses.map((item, idx) => (
                      <li key={idx}>
                        {typeof item === 'string' ? item : item.message || item.title || JSON.stringify(item)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {Array.isArray(selectedImprovements) && selectedImprovements.length > 0 && (
                <div>
                  <p className="font-semibold mb-1">Suggested Improvements</p>
                  <ul className="list-disc pl-5 space-y-1">
                    {selectedImprovements.map((item, idx) => (
                      <li key={idx}>
                        {typeof item === 'string' ? item : item.message || item.title || JSON.stringify(item)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {Array.isArray(selectedSuggestions) &&
                selectedSuggestions.length > 0 &&
                selectedSuggestions !== selectedImprovements && (
                  <div>
                    <p className="font-semibold mb-1">Suggestions</p>
                    <ul className="list-disc pl-5 space-y-1">
                      {selectedSuggestions.map((item, idx) => (
                        <li key={idx}>
                          {typeof item === 'string' ? item : item.message || item.title || JSON.stringify(item)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
            </div>
          ) : null}
        </div>
      )}

      {/* Reviews Card */}
      <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-4">
        <h3 className="text-lg font-semibold text-[#1C1510] dark:text-white">Repository Reviews</h3>

        {listError && <FormError error={listError.normalized || normalizeApiError(listError)} />}

        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-[#5C544E] dark:text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-[#C2410C]" />
            Loading repository reviews...
          </div>
        ) : reviews.length === 0 ? (
          <p className="text-sm text-[#5C544E] dark:text-slate-400">
            No repository reviews yet. Submit a GitHub URL above to get started.
          </p>
        ) : (
          <div className="space-y-3">
            {reviews.map((r) => {
              const id = String(r._id || r.id);
              const repoName =
                r.repoMetadata?.fullName || r.repoName || r.name || r.repoUrl || 'Repository';
              const primaryLanguage = r.repoMetadata?.primaryLanguage || r.primaryLanguage || r.language;
              const stars = r.repoMetadata?.stars ?? r.stars;
              const forks = r.repoMetadata?.forks ?? r.forks;
              const score = r.overallScore ?? r.score;
              const reviewText =
                r.aiReview?.overview || r.summary || r.review || r.feedback || 'Review generated.';
              return (
                <div
                  key={id}
                  onClick={() => setSelectedReviewId(id)}
                  className="p-4 rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-[#FAF6F0]/60 dark:bg-white/5 space-y-2.5 hover:bg-[#FAF6F0] dark:hover:bg-white/10 transition cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <GitBranch className="w-4 h-4 text-[#5C544E] shrink-0" />
                      <span className="text-sm font-bold text-[#1C1510] dark:text-white truncate">
                        {repoName}
                      </span>
                      {primaryLanguage && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#F4F3F1] text-[#5C544E] border border-[#E5E3DF] dark:bg-white/10 dark:text-slate-300 dark:border-transparent font-mono">
                          {primaryLanguage}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-[#5C544E] dark:text-slate-400 font-mono shrink-0">
                      {stars !== undefined && (
                        <span className="flex items-center gap-1">
                          <Star className="w-3.5 h-3.5" />
                          {stars}
                        </span>
                      )}
                      {forks !== undefined && (
                        <span className="flex items-center gap-1">
                          <GitFork className="w-3.5 h-3.5" />
                          {forks}
                        </span>
                      )}
                      {score !== undefined && (
                        <span className="font-semibold text-[#C2410C] dark:text-[#22C55E]">
                          {score}/100
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="px-3.5 py-2.5 rounded-lg bg-[#FAF6F0] dark:bg-white/5 border border-[#E5E1D8]/80 dark:border-white/5 text-sm text-[#1C1510] dark:text-slate-300 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-[#C2410C] dark:text-[#22C55E] shrink-0 mt-0.5" />
                    <p className="text-xs leading-relaxed">{reviewText}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
