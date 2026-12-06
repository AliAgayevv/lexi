import { useEffect, useRef, useState, type ReactNode } from 'react';
import { z } from 'zod';
import { answerIntroRecall, introProgress, type IntroduceBody, type WordCard } from '@lexi/shared';
import { errorMessage } from '../../api/http';
import { useIntroduce } from '../../api/queries';
import {
  Button,
  CollocationList,
  CollocationNote,
  Definition,
  Dots,
  ExampleBox,
  FeedbackBanner,
  HighlightedSentence,
  MoreSection,
  OriginNote,
  PartOfSpeech,
  Phonetic,
  RevealSection,
  SessionHeader,
  SourceQuote,
  Spacer,
  SpeakerButton,
  StudyCard,
  WordRow,
  WordTitle,
} from '../../components/ui';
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
      rating: z.enum(['GOOD', 'AGAIN']),
      responseMs: z.number().int().min(0).optional(),
    }),
  ),
});
type Progress = z.infer<typeof ProgressSchema>;

// v2: the round now repeats words until recalled `target` times.
const storageKey = (day: string) => `lexi:new-words:v2:${day}`;

export function shuffle<T>(items: readonly T[]): T[] {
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

export function NewWordsStep({
  day,
  words,
  target,
}: {
  day: string;
  words: WordCard[];
  /** Correct answers each word needs before it leaves the round. */
  target: number;
}) {
  const [progress, setProgress] = useState<Progress>(() => loadProgress(day, words));
  const introduce = useIntroduce();

  useEffect(() => {
    sessionStorage.setItem(storageKey(day), JSON.stringify(progress));
  }, [day, progress]);

  const byId = new Map(words.map((w) => [w.id, w]));
  const total = progress.wordIds.length;
  const finish = (attempts: IntroduceBody['attempts']) =>
    introduce.mutate({ attempts }, { onSuccess: () => sessionStorage.removeItem(storageKey(day)) });
  const error = introduce.isError ? (
    <FeedbackBanner tone="wrong" alert>
      {errorMessage(introduce.error)}
    </FeedbackBanner>
  ) : null;

  if (progress.phase === 'study') {
    const index = progress.studyIndex;
    const word = byId.get(progress.wordIds[index] ?? '');
    if (!word) return null;
    const next = () =>
      setProgress((p) =>
        p.studyIndex + 1 < p.wordIds.length
          ? { ...p, studyIndex: p.studyIndex + 1 }
          : { ...p, phase: 'recall', recallQueue: shuffle(p.wordIds) },
      );
    const back = () => setProgress((p) => ({ ...p, studyIndex: Math.max(0, p.studyIndex - 1) }));
    return (
      <>
        <SessionHeader
          title="New words"
          subtitle={`Step 3 of 3 · ${index + 1} of ${total}`}
          progress={(index + 1) / total}
        />
        <StudyWord
          key={word.id}
          word={word}
          index={index}
          total={total}
          onBack={back}
          onNext={next}
        />
      </>
    );
  }

  // Quick recall: log-only, never an FSRS rating. A word comes back (spaced) until it is
  // recalled `target` times, or leaves after 4 attempts.
  const current = byId.get(progress.recallQueue[0] ?? '');
  const header = (
    <SessionHeader
      title="New words"
      subtitle={`Step 3 of 3 · quick recall · ${new Set(progress.recallQueue).size} left`}
      progress={introProgress(
        { queue: progress.recallQueue, attempts: progress.attempts },
        progress.wordIds,
      )}
    />
  );

  if (!current) {
    // Recall finished (e.g. after a reload) but not yet sent.
    return (
      <>
        {header}
        <main className="flex flex-1 flex-col gap-5 px-5 pt-6 pb-8">
          <StudyCard label="Quick recall">
            <Definition>Quick recall done.</Definition>
          </StudyCard>
          {error}
          <Spacer />
          <Button disabled={introduce.isPending} onClick={() => finish(progress.attempts)}>
            Save and finish
          </Button>
        </main>
      </>
    );
  }

  const answer = (knewIt: boolean, responseMs: number) => {
    const next = answerIntroRecall(
      { queue: progress.recallQueue, attempts: progress.attempts },
      knewIt,
      target,
      responseMs,
    );
    setProgress({ ...progress, recallQueue: next.queue, attempts: next.attempts });
    if (next.queue.length === 0) finish(next.attempts);
  };

  return (
    <>
      {header}
      <RecallWord
        key={`${current.id}:${progress.attempts.length}`}
        word={current}
        busy={introduce.isPending}
        onAnswer={answer}
        error={error}
      />
    </>
  );
}

function ExampleRow({ example, term, index }: { example: string; term: string; index: number }) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-bg py-2.5 pr-2 pl-3.5">
      <p className="m-0 flex-1 text-[15px] leading-normal text-text-2">
        <HighlightedSentence sentence={example} term={term} />
      </p>
      <SpeakerButton
        text={example}
        variant="ghost"
        iconSize={18}
        label={`Play example ${index + 1}`}
      />
    </div>
  );
}

/**
 * First encounter: only word, IPA, audio, part of speech, definition (+ native meaning), one
 * example and an idiom's origin. Everything else waits in a collapsed "More".
 */
export function StudyWord({
  word,
  index,
  total,
  onBack,
  onNext,
}: {
  word: WordCard;
  index: number;
  total: number;
  onBack: () => void;
  onNext: () => void;
}) {
  const isLast = index + 1 === total;
  const [firstExample, ...moreExamples] = word.examples;
  const hasMore =
    moreExamples.length > 0 ||
    word.collocations.length > 0 ||
    word.collocationNote !== null ||
    word.notes !== null ||
    word.contextSentence !== null ||
    word.sourceTitle !== null;
  useHotkeys({ Enter: onNext, ' ': onNext, ArrowRight: onNext, ArrowLeft: onBack });
  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pt-6 pb-8">
      <StudyCard spacing="roomy">
        <span className="self-start rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold tracking-[0.06em] text-accent">
          NEW WORD
        </span>
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <WordTitle term={word.term} size="xl" />
            {word.phonetic && <Phonetic>{word.phonetic}</Phonetic>}
            {word.partOfSpeech && <PartOfSpeech>{word.partOfSpeech}</PartOfSpeech>}
          </div>
          <SpeakerButton text={word.term} audioUrl={word.audioUrl} variant="filled" />
        </div>
        <Definition large translation={word.translation}>
          {word.definition}
        </Definition>
        {firstExample && <ExampleRow example={firstExample} term={word.term} index={0} />}
        {word.entryType === 'IDIOM' && word.origin && <OriginNote origin={word.origin} />}
        {hasMore && (
          <MoreSection>
            {moreExamples.map((example, i) => (
              <ExampleRow key={example} example={example} term={word.term} index={i + 1} />
            ))}
            <CollocationList items={word.collocations} />
            {word.collocationNote && <CollocationNote note={word.collocationNote} />}
            {word.notes && (
              <p className="m-0 text-sm leading-normal text-muted">
                <strong className="font-semibold text-text-2">Note:</strong> {word.notes}
              </p>
            )}
            {word.contextSentence && (
              <SourceQuote
                sentence={word.contextSentence}
                title={word.sourceTitle}
                term={word.term}
              />
            )}
            {!word.contextSentence && word.sourceTitle && (
              <p className="m-0 text-[13px] text-muted">Found in: {word.sourceTitle}</p>
            )}
          </MoreSection>
        )}
      </StudyCard>
      <Spacer />
      <Dots count={total} current={index} label={`Word ${index + 1} of ${total}`} />
      <div className="flex gap-2.5">
        <Button
          variant="secondary"
          size="md"
          className="flex-1"
          onClick={onBack}
          disabled={index === 0}
        >
          Back
        </Button>
        <Button size="md" className="flex-2" onClick={onNext}>
          {isLast ? 'Start quick recall' : 'Next word'}
        </Button>
      </div>
    </main>
  );
}

/** Same card as a Review, but two answers and no FSRS rating. */
export function RecallWord({
  word,
  busy,
  onAnswer,
  error,
}: {
  word: WordCard;
  busy: boolean;
  onAnswer: (knewIt: boolean, responseMs: number) => void;
  error: ReactNode;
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
  useHotkeys(
    {
      '1': () => onAnswer(false, after.current),
      '2': () => onAnswer(true, after.current),
    },
    revealed && !busy,
  );

  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pt-6 pb-8">
      <StudyCard label="Recall the meaning">
        <WordRow term={word.term} phonetic={word.phonetic} audioUrl={word.audioUrl} />
        {word.partOfSpeech && <PartOfSpeech>{word.partOfSpeech}</PartOfSpeech>}
        {revealed && (
          <RevealSection>
            <Definition translation={word.translation}>{word.definition}</Definition>
            {word.examples.slice(0, 1).map((example) => (
              <ExampleBox key={example} sentence={example} term={word.term} />
            ))}
          </RevealSection>
        )}
      </StudyCard>
      {error}
      <Spacer />
      {revealed ? (
        <div className="grid grid-cols-2 gap-2.5">
          <Button
            variant="secondary"
            size="md"
            disabled={busy}
            onClick={() => onAnswer(false, after.current)}
          >
            Not yet
          </Button>
          <Button size="md" disabled={busy} onClick={() => onAnswer(true, after.current)}>
            Knew it
          </Button>
        </div>
      ) : (
        <Button variant="dark" onClick={reveal}>
          Show answer
        </Button>
      )}
    </main>
  );
}
