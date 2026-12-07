import { X, FileText, Download, CheckCircle2, Sparkles, GraduationCap, Mail, Eye } from 'lucide-react';
import StatusPill from './StatusPill';

export default function CandidateDrawer({ candidate, onClose, onStatusChange, onRequestReject }) {
  if (!candidate) return null;

  const studentUser = candidate.studentId || candidate.student || {};
  const profile = candidate.studentProfile || candidate.student || {};
  const resume = candidate.resumeSnapshot || {};

  const name = studentUser.name || 'Candidate';
  const email = studentUser.email || '—';
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const branch = profile.branch || '—';
  const batch = profile.batch || '—';
  const cgpa = profile.cgpa ?? '—';
  const skills = Array.isArray(profile.skills) ? profile.skills : [];
  const resumeName = resume.fileName || candidate.student?.resumeName || 'Resume.pdf';
  const resumeUrl = resume.fileUrl || candidate.student?.resumeUrl || '';

  const jobTitle = candidate.jobTitle || candidate.jobId?.title || 'Role';
  const appliedAt = candidate.appliedAt
    ? new Date(candidate.appliedAt).toLocaleDateString()
    : candidate.createdAt
      ? new Date(candidate.createdAt).toLocaleDateString()
      : 'Recently';

  const { matchScore = 0, matchAnalysis, status } = candidate;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} />

      <aside className="relative z-10 w-full max-w-lg h-full bg-white dark:bg-[#111114] border-l border-slate-200/80 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden">
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-sm shrink-0 bg-[#C2410C] text-white">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white truncate">{name}</h3>
                <StatusPill status={status} />
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                Applied for <span className="font-medium text-slate-700 dark:text-zinc-200">{jobTitle}</span> • {appliedAt}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* AI Match & Readiness Summary */}
          <div className="rounded-2xl border border-[#E5E1D8] dark:border-[#22C55E]/25 bg-[#FAF6F0] dark:bg-[#0E1014] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#C2410C] dark:text-[#22C55E]">
                <Sparkles className="w-4 h-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">AI Match Intelligence</span>
              </div>
              <span className="text-lg font-bold font-mono text-[#1C1510] dark:text-[#22C55E]">
                {matchScore}% Match
              </span>
            </div>
            {matchAnalysis?.reasoning && (
              <p className="text-xs text-[#5C544E] dark:text-zinc-300 leading-relaxed">
                {matchAnalysis.reasoning}
              </p>
            )}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {matchAnalysis?.matchedSkills?.map((s) => (
                <span
                  key={s}
                  className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border dark:border-[#22C55E]/30"
                >
                  ✓ {s}
                </span>
              ))}
              {matchAnalysis?.missingSkills?.map((s) => (
                <span
                  key={s}
                  className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#FEF6E9] text-[#D97706] border border-[#F9E1B8] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border dark:border-[#F59E0B]/30"
                >
                  Missing: {s}
                </span>
              ))}
            </div>
          </div>

          {/* Academic & Contact Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-white/[0.02]">
              <p className="text-xs text-slate-400 dark:text-zinc-500 flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5" /> Education
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                {branch} • Batch {batch}
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400 font-mono mt-0.5">
                CGPA: {cgpa}/10
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-white/[0.02]">
              <p className="text-xs text-slate-400 dark:text-zinc-500 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" /> Contact
              </p>
              <p className="text-xs font-medium text-slate-900 dark:text-white truncate mt-1">
                {email}
              </p>
            </div>
          </div>

          {/* Skills */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              Skills
            </h4>
            <div className="flex flex-wrap gap-2">
              {skills.map((skill, idx) => {
                const label = typeof skill === 'string' ? skill : skill?.name || '';
                if (!label) return null;
                return (
                  <span
                    key={`${label}-${idx}`}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 dark:bg-white/[0.06] dark:text-zinc-300 dark:border dark:border-white/10"
                  >
                    {label}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Embedded Resume Preview / Link */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              Resume Document
            </h4>
            <div className="p-4 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.03] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/10 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5 text-rose-500" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {resumeName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">PDF Resume</p>
                </div>
              </div>
              {resumeUrl && (
                <a
                  href={resumeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1.5 transition shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Open PDF
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Drawer Footer Actions */}
        <div className="p-5 border-t border-slate-100 dark:border-white/[0.06] bg-slate-50/70 dark:bg-[#0B0C0E] flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => onRequestReject(candidate)}
            className="px-3.5 py-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-[#F43F5E] border border-rose-500/20 text-xs font-semibold hover:bg-rose-500/20 transition cursor-pointer"
          >
            Reject
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onStatusChange(candidate._id, 'under_review')}
              className="px-3.5 py-2 rounded-xl bg-[#FDF6E2] text-[#D97706] dark:bg-[#3B82F6]/15 dark:text-[#60A5FA] border border-[#F8E2A5] dark:border-[#3B82F6]/30 text-xs font-semibold hover:bg-amber-100 dark:hover:bg-[#3B82F6]/25 transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              Under Review
            </button>
            <button
              type="button"
              onClick={() => onStatusChange(candidate._id, 'shortlisted')}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-700 dark:text-zinc-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-white/5 transition cursor-pointer"
            >
              Shortlist
            </button>
            <button
              type="button"
              onClick={() => onStatusChange(candidate._id, 'selected')}
              className="px-4 py-2 rounded-xl bg-[#C2410C] hover:bg-[#A83204] dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 text-white text-xs font-semibold transition inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Mark Hired
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
