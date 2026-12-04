import { useState } from 'react';
import { Check, Loader2, Sparkles, RefreshCw } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { cn } from '../lib/utils';
import { studentServiceApi } from '../api/student.api';
import { normalizeApiError } from '../lib/api';
import FormError from '../components/common/FormError';

function isTaskDone(task) {
  if (typeof task.done === 'boolean') return task.done;
  if (typeof task.completed === 'boolean') return task.completed;
  return String(task.status || '').toLowerCase() === 'completed';
}

function normalizeSections(roadmapData) {
  const roadmap = roadmapData?.roadmap ?? roadmapData;
  if (!roadmap) return [];
  const rawSections = roadmap.sections || roadmap.phases || roadmap.milestones || roadmap.stages || [];
  if (Array.isArray(rawSections) && rawSections.length > 0) {
    return rawSections.map((sec, sIdx) => {
      const items = (sec.items || sec.tasks || []).map((t, tIdx) => ({
        ...t,
        id: String(t._id || t.id || `${sIdx}-${tIdx}`),
        label: t.title || t.label || t.name || 'Milestone',
        done: isTaskDone(t),
        difficulty: t.difficulty || t.priority || 'Medium',
      }));
      return {
        id: String(sec._id || sec.id || sIdx),
        title: sec.title || sec.name || sec.phase || `Stage ${sIdx + 1}`,
        items,
      };
    });
  }
  if (Array.isArray(roadmap.tasks) && roadmap.tasks.length > 0) {
    return [
      {
        id: 'default',
        title: roadmap.title || 'Learning Milestones',
        items: roadmap.tasks.map((t, tIdx) => ({
          ...t,
          id: String(t._id || t.id || tIdx),
          label: t.title || t.label || t.name || 'Milestone',
          done: isTaskDone(t),
          difficulty: t.difficulty || t.priority || 'Medium',
        })),
      },
    ];
  }
  return [];
}

export default function RoadmapPage() {
  const qc = useQueryClient();
  const [actionError, setActionError] = useState(null);

  const { data: roadmapRes, isLoading, error: loadError } = useQuery({
    queryKey: ['roadmap'],
    queryFn: () => studentServiceApi.getRoadmap(),
    retry: false,
  });

  const { data: progressRes } = useQuery({
    queryKey: ['roadmap-progress'],
    queryFn: () => studentServiceApi.getRoadmapProgress(),
    retry: false,
  });

  const sections = normalizeSections(roadmapRes);

  const generateMutation = useMutation({
    mutationFn: () => studentServiceApi.generateRoadmap({}),
    onSuccess: () => {
      setActionError(null);
      qc.invalidateQueries({ queryKey: ['roadmap'] });
      qc.invalidateQueries({ queryKey: ['roadmap-progress'] });
    },
    onError: (err) => setActionError(err.normalized || normalizeApiError(err)),
  });

  const regenerateMutation = useMutation({
    mutationFn: () => studentServiceApi.regenerateRoadmap({}),
    onSuccess: () => {
      setActionError(null);
      qc.invalidateQueries({ queryKey: ['roadmap'] });
      qc.invalidateQueries({ queryKey: ['roadmap-progress'] });
    },
    onError: (err) => setActionError(err.normalized || normalizeApiError(err)),
  });

  const toggleTaskMutation = useMutation({
    mutationFn: ({ taskId, nextDone }) =>
      studentServiceApi.updateRoadmapTask(taskId, {
        status: nextDone ? 'completed' : 'pending',
        completed: nextDone,
      }),
    onSuccess: () => {
      setActionError(null);
      qc.invalidateQueries({ queryKey: ['roadmap'] });
      qc.invalidateQueries({ queryKey: ['roadmap-progress'] });
    },
    onError: (err) => setActionError(err.normalized || normalizeApiError(err)),
  });

  const totalItems = sections.reduce((acc, s) => acc + s.items.length, 0);
  const doneItems = sections.reduce(
    (acc, s) => acc + s.items.filter((i) => i.done).length,
    0
  );
  const computedPct = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;
  const progressData = progressRes?.progress ?? progressRes;
  const overallPct =
    typeof progressData?.percentage === 'number'
      ? Math.round(progressData.percentage)
      : typeof progressData?.progressPercentage === 'number'
        ? Math.round(progressData.progressPercentage)
        : computedPct;

  const isBusy = generateMutation.isPending || regenerateMutation.isPending;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Overall Progress Header Card */}
      <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#1C1510] dark:text-white">
              Learning Roadmap
            </h2>
            <p className="text-xs text-[#5C544E] dark:text-slate-400 mt-0.5">
              Click any milestone below to mark it complete and track placement readiness.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            {sections.length > 0 && (
              <button
                type="button"
                onClick={() => regenerateMutation.mutate()}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-slate-200 hover:bg-[#FAF6F0] dark:hover:bg-white/5 cursor-pointer disabled:opacity-50"
              >
                {regenerateMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                Regenerate
              </button>
            )}
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/10 dark:text-[#22C55E] dark:border-transparent font-mono">
              {overallPct}% Complete
            </span>
          </div>
        </div>

        <div className="h-3 w-full rounded-full bg-[#E5E1D8]/50 dark:bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#C2410C] to-[#EA580C] dark:from-[#22C55E] dark:to-[#22C55E] transition-all duration-500"
            style={{ width: `${overallPct}%` }}
          />
        </div>
      </div>

      {actionError && <FormError error={actionError} />}
      {loadError && loadError?.response?.status !== 404 && (
        <FormError error={loadError.normalized || normalizeApiError(loadError)} />
      )}

      {/* Stage Cards */}
      {isLoading ? (
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-8 flex items-center justify-center gap-2 text-sm text-[#5C544E] dark:text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-[#C2410C]" />
          Loading roadmap...
        </div>
      ) : sections.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-8 text-center space-y-4 shadow-sm">
          <p className="text-sm text-[#5C544E] dark:text-slate-400">
            No learning roadmap generated yet. Generate a personalized roadmap based on your profile and target role.
          </p>
          <button
            type="button"
            onClick={() => generateMutation.mutate()}
            disabled={isBusy}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] cursor-pointer disabled:opacity-50"
          >
            {generateMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            Generate Roadmap
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {sections.map((section) => {
            const secDone = section.items.filter((i) => i.done).length;
            const secPct = Math.round((secDone / Math.max(1, section.items.length)) * 100);
            return (
              <div
                key={section.id}
                className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-[#1C1510] dark:text-white">
                    {section.title}
                  </h3>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F4F3F1] text-[#5C544E] border border-[#E5E3DF] dark:bg-white/10 dark:text-slate-300 dark:border-transparent font-mono">
                    {secPct}%
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-[#E5E1D8]/50 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#C2410C] to-[#EA580C] dark:bg-none dark:bg-[#22C55E] transition-all duration-500"
                    style={{ width: `${secPct}%` }}
                  />
                </div>

                <div className="space-y-2.5 pt-1">
                  {section.items.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      disabled={toggleTaskMutation.isPending}
                      onClick={() =>
                        toggleTaskMutation.mutate({ taskId: item.id, nextDone: !item.done })
                      }
                      className="w-full text-left py-3 px-4 rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-[#FAF6F0]/60 dark:bg-white/5 flex items-center justify-between gap-4 hover:bg-[#FAF6F0] dark:hover:bg-white/10 transition cursor-pointer disabled:opacity-60"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        {item.done ? (
                          <div className="w-5 h-5 rounded-md bg-[#C2410C] border border-[#C2410C] dark:bg-[#22C55E] dark:border-[#22C55E] text-white flex items-center justify-center shrink-0 shadow-2xs">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </div>
                        ) : (
                          <div className="w-5 h-5 rounded-md border-2 border-[#E5E1D8] dark:border-white/20 shrink-0" />
                        )}
                        <span
                          className={cn(
                            'text-sm font-medium truncate',
                            item.done
                              ? 'text-[#1C1510] dark:text-white'
                              : 'text-[#5C544E] dark:text-slate-400'
                          )}
                        >
                          {item.label}
                        </span>
                      </div>

                      <span
                        className={cn(
                          'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 capitalize',
                          String(item.difficulty).toLowerCase() === 'high' ||
                            String(item.difficulty).toLowerCase() === 'hard'
                            ? 'bg-rose-50 text-[#B91C1C] border border-rose-200 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-transparent'
                            : 'bg-[#FEF6E9] text-[#D97706] border border-[#F9E1B8] dark:bg-white/10 dark:text-slate-300 dark:border-transparent'
                        )}
                      >
                        {item.difficulty}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
