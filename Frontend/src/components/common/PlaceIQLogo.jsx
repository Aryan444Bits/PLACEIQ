import { cn } from '../../lib/utils';

const sizeConfig = {
  sm: {
    icon: 'w-7 h-7',
    text: 'text-base',
    gap: 'gap-2',
    box: 'p-1.5 rounded-lg',
  },
  md: {
    icon: 'w-8 h-8',
    text: 'text-lg',
    gap: 'gap-2.5',
    box: 'p-2 rounded-xl',
  },
  lg: {
    icon: 'w-10 h-10',
    text: 'text-2xl',
    gap: 'gap-3',
    box: 'p-3 rounded-2xl',
  },
};

export function PlaceIQMark({ className = 'w-8 h-8' }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      {/* Primary: Top-left L-bracket of the P */}
      <path
        d="M8 14 H27.2 L25.6 20 H14.5 V34.5 L8 41 Z"
        fill="currentColor"
        className="text-slate-900 dark:text-white"
      />

      {/* Primary: Top-right segmented arch */}
      <path
        d="M29.2 14 C33.2 14.1 36.8 14.9 39.6 16.5 L35.2 20.9 C33.5 20.2 31.6 19.9 29.8 19.9 Z"
        fill="currentColor"
        className="text-slate-900 dark:text-white"
      />

      {/* Primary: Bottom-left diagonal stem leg */}
      <path
        d="M8 44.5 L19.4 33.1 C21.2 34 22.8 35.3 24.1 36.9 L14.5 46.5 V51 L8 57.5 Z"
        fill="currentColor"
        className="text-slate-900 dark:text-white"
      />

      {/* Primary: Centered 4-point AI spark star */}
      <path
        d="M28 20.5 Q29.2 29.3 37.5 30.5 Q29.2 31.7 28 40.5 Q26.8 31.7 18.5 30.5 Q26.8 29.3 28 20.5 Z"
        fill="currentColor"
        className="text-slate-900 dark:text-white"
      />

      {/* Accent: Bottom-left wedge */}
      <path
        d="M22.2 42.8 H26.2 L27.6 49 H16.6 Z"
        fill="currentColor"
        className="text-[#C2410C] dark:text-[#22C55E]"
      />

      {/* Accent: Bottom-right curved bowl */}
      <path
        d="M30 42.8 C36.8 42.5 42.2 37.3 42.2 30.5 C42.2 29.7 42.1 28.9 41.9 28.1 L46.6 24.4 C48 26.7 48.8 29.3 48.8 32 C48.8 41.5 41.1 49 31.2 49 H28.8 Z"
        fill="currentColor"
        className="text-[#C2410C] dark:text-[#22C55E]"
      />

      {/* Accent: Solid upward-right breakout arrow */}
      <path
        d="M33.4 26 L45.2 14.2 L41.2 10.2 L56.5 7.5 L53.8 22.8 L49.8 18.8 L38.5 30.1 C36.7 29.2 34.9 27.8 33.4 26 Z"
        fill="currentColor"
        className="text-[#EA580C] dark:text-[#22C55E]"
      />
    </svg>
  );
}

export default function PlaceIQLogo({
  variant = 'horizontal',
  size = 'md',
  className,
  withIconContainer = false,
}) {
  const cfg = sizeConfig[size] || sizeConfig.md;

  if (variant === 'icon') {
    return (
      <div className={cn('inline-flex items-center justify-center', className)}>
        <PlaceIQMark className={cfg.icon} />
      </div>
    );
  }

  if (variant === 'stacked') {
    return (
      <div className={cn('inline-flex flex-col items-center', cfg.gap, className)}>
        <div
          className={cn(
            'inline-flex items-center justify-center',
            withIconContainer
              ? cn(
                  cfg.box,
                  'bg-[#FAF6F0] dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 shadow-sm'
                )
              : ''
          )}
        >
          <PlaceIQMark className={cfg.icon} />
        </div>
        <span className={cn('font-bold tracking-tight text-[#111827] dark:text-white', cfg.text)}>
          Place<span className="text-[#C2410C] dark:text-[#22C55E]">IQ</span>
        </span>
      </div>
    );
  }

  return (
    <div className={cn('inline-flex items-center', cfg.gap, className)}>
      <PlaceIQMark className={cfg.icon} />
      <span className={cn('font-bold tracking-tight text-[#111827] dark:text-white', cfg.text)}>
        Place<span className="text-[#C2410C] dark:text-[#22C55E]">IQ</span>
      </span>
    </div>
  );
}