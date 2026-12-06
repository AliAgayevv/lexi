import { useState } from 'react';
import type { WordCard } from '@lexi/shared';
import { errorMessage } from '../../api/http';
import { usePractice } from '../../api/queries';
import {
  Button,
  ButtonLink,
  Definition,
  FeedbackBanner,
  Loading,
  SessionHeader,
  Spacer,
  StudyCard,
} from '../../components/ui';
import { useHotkeys } from '../../hooks/useHotkeys';
import { plural } from '../../lib/format';
import { RecallWord, shuffle } from './NewWordsStep';

/**
 * /practice: free practice of every word studied today, as many rounds as you like.
 * Nothing is sent to the server, so the FSRS schedule and today's progress never change.
 */
export function PracticePage() {
  const practice = usePractice();

  if (practice.isPending) return <Loading />;
  if (practice.isError) {
    return (
      <>
        <SessionHeader title="Practice" />
        <main className="flex flex-1 flex-col gap-4 px-5 pt-6 pb-8">
          <FeedbackBanner tone="wrong" alert>
            {errorMessage(practice.error)}
          </FeedbackBanner>
          <Button variant="secondary" onClick={() => void practice.refetch()}>
            Try again
          </Button>
        </main>
      </>
    );
  }

  const { words } = practice.data;
  if (words.length === 0) {
    return (
      <>
        <SessionHeader title="Practice" />
        <main className="flex flex-1 flex-col gap-5 px-5 pt-6 pb-8">
          <StudyCard label="Practice">
            <Definition>You haven't studied any words today yet.</Definition>
          </StudyCard>
          <Spacer />
          <ButtonLink to="/">Back to Today</ButtonLink>
        </main>
      </>
    );
  }
  return <PracticeRounds key={words.map((w) => w.id).join()} words={words} />;
}

/** A "Not yet" word comes back at most this many times per round. */
export const PRACTICE_MAX_RETRIES = 1;

export function PracticeRounds({ words }: { words: WordCard[] }) {
  const [round, setRound] = useState(1);
  const [queue, setQueue] = useState(() => shuffle(words.map((w) => w.id)));
  const [knewFirstTry, setKnewFirstTry] = useState(0);
  const [missed, setMissed] = useState<ReadonlyMap<string, number>>(new Map());
  const [known, setKnown] = useState<ReadonlySet<string>>(new Set());
  const [answers, setAnswers] = useState(0);

  const byId = new Map(words.map((w) => [w.id, w]));
  const total = words.length;
  const remaining = new Set(queue).size;
  const current = byId.get(queue[0] ?? '');

  const restart = () => {
    setRound((r) => r + 1);
    setQueue(shuffle(words.map((w) => w.id)));
    setKnewFirstTry(0);
    setMissed(new Map());
    setKnown(new Set());
    setAnswers(0);
  };
  useHotkeys({ Enter: restart }, !current);

  const header = (
    <SessionHeader
      title="Practice"
      subtitle={`Round ${round} · ${current ? `${remaining} left` : 'done'}`}
      progress={(total - remaining) / total}
    />
  );

  if (!current) {
    const notYet = words.filter((w) => missed.has(w.id) && !known.has(w.id));
    return (
      <>
        {header}
        <main className="flex flex-1 flex-col gap-5 px-5 pt-6 pb-8">
          <StudyCard label={`Round ${round} done`}>
            <Definition>
              {knewFirstTry} of {plural(total, 'word')} on the first try.
            </Definition>
            {notYet.length > 0 && (
              <p className="m-0 text-[15px] text-text-2">
                <span className="font-semibold">Not yet:</span>{' '}
                {notYet.map((w) => w.term).join(', ')}
              </p>
            )}
            <p className="m-0 text-sm text-muted">
              Practice doesn't change your schedule, so repeat it as often as you like.
            </p>
          </StudyCard>
          <Spacer />
          <div className="flex flex-col gap-2.5">
            <Button onClick={restart}>Practice again</Button>
            <ButtonLink to="/" variant="secondary">
              Back to Today
            </ButtonLink>
          </div>
        </main>
      </>
    );
  }

  const answer = (knewIt: boolean) => {
    const rest = queue.slice(1);
    if (knewIt) {
      if (!missed.has(current.id)) setKnewFirstTry((n) => n + 1);
      setKnown((k) => new Set(k).add(current.id));
      setQueue(rest);
    } else {
      // "Not yet" brings the word back once at the end of this round, and only with other
      // words in between: never the same card again right away, and the round always ends.
      const misses = (missed.get(current.id) ?? 0) + 1;
      setMissed((m) => new Map(m).set(current.id, misses));
      const comesBack = misses <= PRACTICE_MAX_RETRIES && rest.length > 0;
      setQueue(comesBack ? [...rest, current.id] : rest);
    }
    setAnswers((n) => n + 1);
  };

  return (
    <>
      {header}
      <RecallWord
        key={`${round}:${answers}`}
        word={current}
        busy={false}
        onAnswer={answer}
        error={null}
      />
    </>
  );
}
