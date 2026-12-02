import { Link } from 'react-router';
import type { TodayResponse } from '@lexi/shared';
import { plural } from '../../lib/format';
import { Card } from '../../components/ui';

export function DoneStep({ today }: { today: TodayResponse }) {
  const { progress } = today;
  return (
    <Card className="space-y-4 text-center">
      <p className="font-serif text-3xl">Done for today.</p>
      <p className="text-lg text-stone-600 dark:text-stone-400">
        {plural(progress.reviewsDone, 'review')} · {plural(progress.sentencesDone, 'sentence')} ·{' '}
        {plural(progress.newDone, 'new word')}
      </p>
      <p className="text-base text-stone-500">
        Your words will come back when they are due. Come back tomorrow for the next card.
      </p>
      {today.queueSize < 6 && (
        <p className="text-base">
          Only {plural(today.queueSize, 'word')} left in your queue.{' '}
          <Link to="/add" className="underline underline-offset-4">
            Add words
          </Link>
        </p>
      )}
    </Card>
  );
}
