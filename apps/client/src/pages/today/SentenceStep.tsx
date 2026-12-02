import { useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  RATING_LABELS,
  type Rating,
  type SentenceFeedbackResponse,
  type SentenceMode,
  type SentenceWord,
  type TodayResponse,
} from '@lexi/shared';
import { errorMessage } from '../../api/http';
import { useApplyToday, useSentenceFeedback, useSubmitReview } from '../../api/queries';
import {
  AiFeedbackCard,
  Button,
  FeedbackBanner,
  Field,
  PRACTICE_NOTE,
  RatingBar,
  SegmentedControl,
  SessionHeader,
  Spacer,
  SpeakerButton,
  TextArea,
  WordChip,
  type WordChipState,
} from '../../components/ui';
import { useHotkeys } from '../../hooks/useHotkeys';
import { intervalLabel } from '../../lib/format';

const MODES = [
  { value: 'PER_WORD', label: 'One per word' },
  { value: 'PARAGRAPH', label: 'One paragraph' },
] as const;

/**
 * Yesterday's words: one sentence per word (or one paragraph with all of them), AI
 * feedback per word, and the FSRS rating derived from each word's verdict. While an
 * attempt is on screen the word list is frozen; the newer Today state is applied when
 * the user moves on, so the feedback stays readable.
 */
export function SentenceStep({ words }: { words: SentenceWord[] }) {
  const [mode, setMode] = useState<SentenceMode>('PER_WORD');
  const [frozen, setFrozen] = useState<SentenceWord[] | null>(null);
  const applyToday = useApplyToday();

  const shown = frozen ?? words;
  const pending = shown.filter((w) => !w.doneToday);
  const doneCount = shown.length - pending.length;
  const effectiveMode: SentenceMode = pending.length > 1 ? mode : 'PER_WORD';
  const target = effectiveMode === 'PER_WORD' ? pending.slice(0, 1) : pending;
  if (target.length === 0) return null;

  const targetIds = new Set(target.map((w) => w.id));
  const chipState = (w: SentenceWord): WordChipState =>
    w.doneToday ? 'done' : targetIds.has(w.id) ? 'current' : 'pending';
  const subtitle =
    effectiveMode === 'PER_WORD'
      ? `Step 2 of 3 · word ${doneCount + 1} of ${shown.length}`
      : `Step 2 of 3 · ${pending.length} words`;
  const isLast = effectiveMode === 'PARAGRAPH' || pending.length === 1;

  return (
    <>
      <SessionHeader
        title="Sentences"
        subtitle={subtitle}
        progress={shown.length === 0 ? 0 : doneCount / shown.length}
      />
      <main className="flex flex-1 flex-col gap-3.5 px-5 pt-4 pb-7">
        {pending.length > 1 && (
          <SegmentedControl
            label="Writing mode"
            options={MODES}
            value={effectiveMode}
            onChange={(m) => frozen === null && setMode(m)}
          />
        )}
        <ul aria-label="Yesterday's words" className="m-0 flex list-none flex-wrap gap-1.5 p-0">
          {shown.map((w) => (
            <WordChip key={w.id} state={chipState(w)}>
              {w.term}
            </WordChip>
          ))}
        </ul>
        <SentenceTask
          key={`${effectiveMode}:${target.map((w) => w.id).join()}`}
          mode={effectiveMode}
          words={target}
          isLast={isLast}
          onStart={() => setFrozen(shown)}
          onFinish={(today) => {
            if (today) applyToday(today);
            setFrozen(null);
          }}
        />
      </main>
    </>
  );
}

interface Attempt {
  response: SentenceFeedbackResponse;
  text: string;
  practice: boolean;
}

function SentenceTask({
  mode,
  words,
  isLast,
  onStart,
  onFinish,
}: {
  mode: SentenceMode;
  words: SentenceWord[];
  isLast: boolean;
  onStart: () => void;
  onFinish: (today: TodayResponse | null) => void;
}) {
  const [text, setText] = useState('');
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  /** After "Rewrite" a new check is practice: it costs an AI call but changes no schedule. */
  const [practice, setPractice] = useState(false);
  const [latestToday, setLatestToday] = useState<TodayResponse | null>(null);
  const feedback = useSentenceFeedback();

  const first = words[0];
  const canCheck = text.trim().length >= 3 && !feedback.isPending;
  const next = () => onFinish(latestToday);
  const selfRatingOpen =
    attempt?.response.status === 'UNAVAILABLE' && !attempt.practice && latestToday === null;

  const check = (e?: FormEvent) => {
    e?.preventDefault();
    if (!canCheck || attempt) return;
    onStart();
    const submitted = text.trim();
    feedback.mutate(
      { wordIds: words.map((w) => w.id), text: submitted, mode },
      {
        onSuccess: (response) => {
          setAttempt({ response, text: submitted, practice });
          // Self-rating (AI unavailable) produces the Today state to apply.
          if (response.status === 'OK' || practice) setLatestToday(response.today);
        },
      },
    );
  };
  const rewrite = () => {
    setAttempt(null);
    setPractice(true);
    feedback.reset();
  };
  // Enter submits; Shift+Enter adds a line break. After feedback, Enter moves on.
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    if (attempt && latestToday) next();
    else if (!attempt) check();
  };
  useHotkeys({ Enter: next }, attempt !== null && latestToday !== null);

  return (
    <>
      {mode === 'PER_WORD' && first && (
        <div className="flex flex-col gap-1 rounded-2xl border border-border bg-surface px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="font-display text-2xl font-semibold">{first.term}</span>
            <SpeakerButton text={first.term} audioUrl={first.audioUrl} iconSize={18} />
          </div>
          <span className="text-sm text-muted">{first.definition}</span>
        </div>
      )}

      <form onSubmit={check} id="sentence-form">
        <Field
          label={
            <>
              {mode === 'PER_WORD'
                ? 'Your sentence'
                : `Your paragraph (use all ${words.length} words)`}
              {practice && (
                <span className="ml-2 rounded-full bg-chip px-2 py-0.5 text-xs font-semibold text-text-2">
                  Practice
                </span>
              )}
            </>
          }
        >
          {(id) => (
            <TextArea
              id={id}
              rows={mode === 'PER_WORD' ? 3 : 6}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              readOnly={attempt !== null}
              autoFocus
              placeholder={
                mode === 'PER_WORD' && first
                  ? `Write a sentence with “${first.term}”`
                  : 'Write a short paragraph…'
              }
            />
          )}
        </Field>
      </form>

      {attempt?.response.status === 'OK' && (
        <AiFeedbackCard
          feedback={attempt.response.feedback}
          original={attempt.text}
          footer={
            attempt.practice ? (
              PRACTICE_NOTE
            ) : (
              <RatedLines words={words} ratings={attempt.response.ratings} />
            )
          }
        />
      )}
      {attempt?.response.status === 'UNAVAILABLE' && (
        <FeedbackBanner tone="hard">
          {attempt.response.message}
          {attempt.practice && ` ${PRACTICE_NOTE}.`}
        </FeedbackBanner>
      )}
      {selfRatingOpen && (
        <SelfRating
          words={words}
          onDone={(today) => {
            setLatestToday(today);
            onFinish(today);
          }}
        />
      )}
      {feedback.isError && (
        <FeedbackBanner tone="wrong" alert>
          {errorMessage(feedback.error)}
        </FeedbackBanner>
      )}

      <Spacer />
      {attempt === null ? (
        <Button variant="dark" type="submit" form="sentence-form" disabled={!canCheck}>
          {feedback.isPending ? 'Checking…' : practice ? 'Check (practice)' : 'Check'}
        </Button>
      ) : (
        !selfRatingOpen && (
          <div className="flex gap-2.5">
            <Button variant="secondary" size="md" className="flex-1" onClick={rewrite}>
              Rewrite
            </Button>
            <Button size="md" className="flex-2" onClick={next} disabled={latestToday === null}>
              {isLast ? 'Continue' : 'Next word'}
            </Button>
          </div>
        )
      )}
    </>
  );
}

/** "Rated Hard · next review in 3 days", one line per word in paragraph mode. */
function RatedLines({
  words,
  ratings,
}: {
  words: SentenceWord[];
  ratings: Record<string, Rating>;
}) {
  const line = (w: SentenceWord) => {
    const rating = ratings[w.id];
    if (!rating) return 'Not rated';
    const due = w.previews?.[rating];
    return `Rated ${RATING_LABELS[rating]}${due ? ` · next review in ${intervalLabel(due)}` : ''}`;
  };
  const only = words[0];
  if (words.length === 1 && only) return <>{line(only)}</>;
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0">
      {words.map((w) => (
        <li key={w.id}>
          <strong className="font-semibold text-text-2">{w.term}</strong>: {line(w)}
        </li>
      ))}
    </ul>
  );
}

/** Fallback when AI feedback is unavailable: rate each word yourself (first attempt only). */
function SelfRating({
  words,
  onDone,
}: {
  words: SentenceWord[];
  onDone: (today: TodayResponse | null) => void;
}) {
  const submit = useSubmitReview();
  const [index, setIndex] = useState(0);
  const word = words[index];
  if (!word) return null;

  const rate = (rating: Rating) => {
    if (submit.isPending) return;
    submit.mutate(
      { wordId: word.id, rating, format: 'SENTENCE', source: 'SENTENCE_TASK' },
      {
        onSuccess: (res) => {
          if (index + 1 >= words.length) onDone(res.today);
          else setIndex(index + 1);
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-2.5">
      <p className="m-0 text-center text-sm text-muted">How well did you use “{word.term}”?</p>
      <RatingBar key={word.id} disabled={submit.isPending} previews={word.previews} onRate={rate} />
      {submit.isError && (
        <FeedbackBanner tone="wrong" alert>
          {errorMessage(submit.error)}
        </FeedbackBanner>
      )}
    </div>
  );
}
