import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from './cx';

export type BannerTone = 'good' | 'hard' | 'wrong' | 'info';

const TONES: Record<BannerTone, string> = {
  good: 'bg-good-bg text-good',
  hard: 'bg-hard-bg text-hard',
  wrong: 'bg-again-bg text-again',
  info: 'border border-border bg-surface text-text-2',
};

/**
 * Result / notice banner (radius 12, 15px). `action` sits on the right, e.g. the
 * "I was right" button. `alert` announces errors assertively.
 */
export function FeedbackBanner({
  tone,
  children,
  action,
  alert,
}: {
  tone: BannerTone;
  children: ReactNode;
  action?: ReactNode;
  alert?: boolean;
}) {
  return (
    <div
      role={alert ? 'alert' : 'status'}
      className={cx(
        'flex items-center gap-2.5 rounded-xl text-[15px] leading-normal',
        action ? 'justify-between py-2.5 pr-2.5 pl-4' : 'px-4 py-3.5',
        TONES[tone],
      )}
    >
      {tone === 'good' && <Check size={20} strokeWidth={2.2} className="shrink-0" aria-hidden />}
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  );
}
