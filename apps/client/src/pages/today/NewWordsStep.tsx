import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { RATINGS, type IntroduceBody, type Rating, type WordCard } from '@lexi/shared';
import { errorMessage } from '../../api/http';
import { useIntroduce } from '../../api/queries';
import { RatingBar } from '../../components/RatingBar';
import { Button, Card, Notice } from '../../components/ui';
import { TermHeading, WordDetails } from '../../components/WordDetails';
import { useHotkeys } from '../../hooks/useHotkeys';

/** Study → quick recall progress, kept in sessionStorage so a reload resumes where you were. */
const ProgressSchema = z.object({
  wordIds: z.array(z.string()),
  phase: z.enum(['study', 'recall']),
  studyIndex: z.number().int().min(0),
  recallQueue: z.array(z.string()),
  attempts: z.array(
    z.object({
      wordId: z.string(),
      rating: z.enum(RATINGS),
      responseMs: z.number().int().min(0).optional(),
    }),
  ),
});
type Progress = z.infer<typeof ProgressSchema>;

const storageKey = (day: string) => `lexi:new-words:${day}`;

function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

function loadProgress(day: string, words: WordCard[]): Progress {
  const ids = words.map((w) => w.id);
  const fresh: Progress = {
    wordIds: ids,
    phase: 'study',
    studyIndex: 0,
    recallQueue: [],
    attempts: [],
  };
  try {
    const raw = sessionStorage.getItem(storageKey(day));
    const parsed = ProgressSchema.safeParse(raw ? JSON.parse(raw) : null);
    // Only resume if it is the same set of words.
    if (parsed.success && parsed.data.wordIds.join() === ids.join()) return parsed.data;
  } catch {
    // ignore corrupt storage
  }
  return fresh;
}

export function NewWordsStep({ day, words }: { day: string; words: WordCard[] }) {
  const [progress, setProgress] = useState<Progress>(() => loadProgress(day, words));
  const introduce = useIntroduce();

  useEffect(() => {
    sessionStorage.setItem(storageKey(day), JSON.stringify(progress));
  }, [day, progress]);

  const byId = new Map(words.map((w) => [w.id, w]));

  const finish = (attempts: IntroduceBody['attempts']) =>
    introduce.mutate({ attempts }, { onSuccess: () => sessionStorage.removeItem(storageKey(day)) });

  if (progress.phase === 'study') {
    const word = byId.get(progress.wordIds[progress.studyIndex] ?? '');
    if (!word) return null;
    const next = () =>
      setProgress((p) =>
        p.studyIndex + 1 < p.wordIds.length
          ? { ...p, studyIndex: p.studyIndex + 1 }
          : { ...p, phase: 'recall', recallQueue: shuffle(p.wordIds) },
      );
    return (
      <StudyCard
        key={word.id}
        word={word}
        position={`${progress.studyIndex + 1} / ${progress.wordIds.length}`}
        isLast={progress.studyIndex + 1 === progress.wordIds.length}
        onNext={next}
      />
    );
  }

  const current = byId.get(progress.recallQueue[0] ?? '');
  if (!current) {
    // Recall finished (e.g. after a reload) but not yet sent.
    return (
      <Card className="space-y-4">
        <p className="text-lg">Quick recall done.</p>
        <Button block disabled={introduce.isPending} onClick={() => finish(progress.attempts)}>
          Save and finish
        </Button>
        {introduce.isError && <Notice tone="error">{errorMessage(introduce.error)}</Notice>}
      </Card>
    );
  }

  const rate = (rating: Rating, responseMs: number) => {
    const attempts = [...progress.attempts, { wordId: current.id, rating, responseMs }];
    const rest = progress.recallQueue.slice(1);
    // "Again" puts the word back at the end of the round.
    const recallQueue = rating === 'AGAIN' ? [...rest, current.id] : rest;
    setProgress({ ...progress, attempts, recallQueue });
    if (recallQueue.length === 0) finish(attempts);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-500">Quick recall · {progress.recallQueue.length} left</p>
      <RecallCard
        key={`${current.id}:${progress.attempts.length}`}
        word={current}
        busy={introduce.isPending}
        onRate={rate}
      />
      {introduce.isError && <Notice tone="error">{errorMessage(introduce.error)}</Notice>}
    </div>
  );
}

function StudyCard({
  word,
  position,
  isLast,
  onNext,
}: {
  word: WordCard;
  position: string;
  isLast: boolean;
  onNext: () => void;
}) {
  useHotkeys({ Enter: onNext, ' ': onNext });
  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-500">New word {position}</p>
      <Card className="space-y-6">
        <TermHeading word={word} size="xl" />
        <WordDetails word={word} showTerm={false} />
        <Button block onClick={onNext} hint="Enter">
          {isLast ? 'Start quick recall' : 'Next word'}
        </Button>
      </Card>
    </div>
  );
}

function RecallCard({
  word,
  busy,
  onRate,
}: {
  word: WordCard;
  busy: boolean;
  onRate: (r: Rating, ms: number) => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const shownAt = useRef(performance.now());
  const after = useRef(0);
  const reveal = () => {
    if (revealed) return;
    after.current = Math.round(performance.now() - shownAt.current);
    setRevealed(true);
  };
  useHotkeys({ ' ': reveal, Enter: reveal }, !revealed);

  return (
    <Card className="space-y-8">
      <TermHeading word={word} size="xl" />
      {revealed ? (
        <>
          <WordDetails word={word} showTerm={false} />
          <RatingBar disabled={busy} onRate={(r) => onRate(r, after.current)} />
        </>
      ) : (
        <Button block onClick={reveal} hint="Space">
          Show
        </Button>
      )}
    </Card>
  );
}
