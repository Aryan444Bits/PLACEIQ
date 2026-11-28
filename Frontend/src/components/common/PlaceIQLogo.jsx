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
      {/* Primary paths: Angular P stem with diagonal bottom-left cut + top-right arch */}
      <path
        d="M14 54 L23 45 L23 20 L34 20 C37.5 20 40.2 21.1 42.2 22.9 L47.6 17.5 C44.2 14.1 39.4 12 34 12 L14 12 Z"
        fill="currentColor"
        className="text-slate-900 dark:text-white"
      />

      {/* Centered 4-point AI spark star in the negative space */}
      <path
        d="M32.5 21.5 Q33.3 27.2 39 28 Q33.3 28.8 32.5 34.5 Q31.7 28.8 26 28 Q31.7 27.2 32.5 21.5 Z"
        fill="currentColor"
        className="text-slate-900 dark:text-white"
      />

      {/* Accent paths: Bottom-right curved bowl */}
      <path
        d="M46.8 29.8 C47.5 32.4 47.1 35.8 45.1 38.7 C42.7 42.1 38.6 44 34 44 L27 44 L27 36.2 L34 36.2 C36.8 36.2 39.1 34.6 39.8 32.2 Z"
        fill="currentColor"
        className="text-[#C2410C] dark:text-[#22C55E]"
      />

      {/* Accent paths: Bold upward-right arrow breaking out of top-right corner */}
      <path
        d="M40.5 24.5 L52.5 12.5 M44 12.5 L52.5 12.5 L52.5 21"
        stroke="currentColor"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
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
