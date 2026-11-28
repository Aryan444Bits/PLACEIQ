import { cn } from '../../lib/utils';

const STATUS_MAP = {
  interviewing: {
    label: 'Interviewing',
    classes:
      'bg-[#FDF6E2] text-[#D97706] border border-[#F8E2A5] dark:bg-[#3B82F6]/15 dark:text-[#60A5FA] dark:border-[#3B82F6]/30',
  },
  under_review: {
    label: 'Pending Review',
    classes:
      'bg-[#FEF6E9] text-[#D97706] border border-[#F9E1B8] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30',
  },
  applied: {
    label: 'Pending Review',
    classes:
      'bg-[#FEF6E9] text-[#D97706] border border-[#F9E1B8] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30',
  },
  shortlisted: {
    label: 'Shortlisted',
    classes:
      'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30',
  },
  selected: {
    label: 'Hired',
    classes:
      'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30',
  },
  hired: {
    label: 'Hired',
    classes:
      'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30',
  },
  rejected: {
    label: 'Rejected',
    classes:
      'bg-rose-50 text-[#B91C1C] border border-rose-200 dark:bg-[#F43F5E]/15 dark:text-[#F43F5E] dark:border-[#F43F5E]/30',
  },
};

export default function StatusPill({ status, className }) {
  const cfg = STATUS_MAP[status] || STATUS_MAP.under_review;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0',
        cfg.classes,
        className
      )}
    >
      {cfg.label}
    </span>
  );
}
