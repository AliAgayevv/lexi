import type { TodayProgress } from '@lexi/shared';
import { plural } from '../lib/format';

/** "Today: 12 reviews · 6 new · 4 sentences" — what is left to do. */
export function ProgressLine({ progress }: { progress: TodayProgress }) {
  return (
    <p className="text-base text-stone-500">
      Today: {plural(progress.reviewsLeft, 'review')} · {progress.newLeft} new ·{' '}
      {plural(progress.sentencesLeft, 'sentence')}
    </p>
  );
}
