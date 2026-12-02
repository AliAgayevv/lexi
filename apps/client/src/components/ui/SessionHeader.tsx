import { X } from 'lucide-react';
import { IconLink } from './IconButton';
import { ProgressBar } from './ProgressBar';

/** Close button, centered title + subtitle, optional progress bar underneath. */
export function SessionHeader({
  title,
  subtitle,
  progress,
  closeTo = '/',
  closeLabel = 'Close',
  compact,
}: {
  title: string;
  subtitle?: string;
  /** 0–1; omit for screens without progress (e.g. Settings). */
  progress?: number;
  closeTo?: string;
  closeLabel?: string;
  /** 12px top padding (Quiz) instead of 16px. */
  compact?: boolean;
}) {
  return (
    <header className={compact ? 'flex flex-col gap-3 px-5 pt-3' : 'flex flex-col gap-3 px-5 pt-4'}>
      <div className="flex items-center justify-between">
        <IconLink to={closeTo} label={closeLabel}>
          <X size={20} strokeWidth={2} aria-hidden="true" />
        </IconLink>
        <div className="flex min-w-0 flex-col items-center gap-0.5 text-center">
          <span className="text-[15px] font-semibold">{title}</span>
          {subtitle && <span className="text-[13px] text-muted">{subtitle}</span>}
        </div>
        <span className="w-11 shrink-0" aria-hidden="true" />
      </div>
      {progress !== undefined && <ProgressBar value={progress} label={`${title} progress`} />}
    </header>
  );
}
