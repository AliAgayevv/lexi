import { useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  RATING_LABELS,
  type Rating,
  type SentenceFeedback,
  type SentenceFeedbackResponse,
  type SentenceMode,
  type TodayResponse,
  type Verdict,
  type WordCard,
} from '@lexi/shared';
import { errorMessage } from '../../api/http';
import { useApplyToday, useSentenceFeedback, useSubmitReview } from '../../api/queries';
import { RatingBar } from '../../components/RatingBar';
import { Button, Card, Notice, TextArea, cx } from '../../components/ui';
import { TermHeading } from '../../components/WordDetails';
import { useHotkeys } from '../../hooks/useHotkeys';

/**
 * Yesterday's words: write your own sentence with each word (or one paragraph with all of
 * them), get AI feedback, and the rating is derived from each word's verdict.
 */
export function SentenceStep({ words }: { words: WordCard[] }) {
  const [mode, setMode] = useState<SentenceMode>('PER_WORD');
  const [result, setResult] = useState<{
    response: SentenceFeedbackResponse;
    words: WordCard[];
  } | null>(null);
  const applyToday = useApplyToday();

  if (result) {
    // Apply the newest Today state only now, after the user has read the feedback.
    const done = (today: TodayResponse) => {
      applyToday(today);
      setResult(null);
    };
    const { response } = result;
    return response.status === 'OK' ? (
      <FeedbackView
        feedback={response.feedback}
        words={result.words}
        ratings={response.ratings}
        onContinue={() => done(response.today)}
      />
    ) : (
      <SelfRating message={response.message} words={result.words} onDone={done} />
    );
  }

  const target = mode === 'PER_WORD' ? words.slice(0, 1) : words;
  return (
    <div className="space-y-6">
      {words.length > 1 && (
        <div
          className="flex gap-1 rounded-xl bg-stone-200/60 p-1 text-sm dark:bg-stone-900"
          role="tablist"
        >
          {(['PER_WORD', 'PARAGRAPH'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cx(
                'flex-1 rounded-lg px-3 py-2',
                mode === m ? 'bg-white font-medium shadow-sm dark:bg-stone-800' : 'text-stone-500',
              )}
            >
              {m === 'PER_WORD' ? 'One sentence per word' : 'One paragraph, all words'}
            </button>
          ))}
        </div>
      )}
      <Composer
        key={`${mode}:${target.map((w) => w.id).join(',')}`}
        mode={mode}
        words={target}
        onResult={(response) => setResult({ response, words: target })}
      />
    </div>
  );
}

function Composer({
  mode,
  words,
  onResult,
}: {
  mode: SentenceMode;
  words: WordCard[];
  onResult: (r: SentenceFeedbackResponse) => void;
}) {
  const [text, setText] = useState('');
  const feedback = useSentenceFeedback();

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (text.trim().length < 3 || feedback.isPending) return;
    feedback.mutate(
      { wordIds: words.map((w) => w.id), text: text.trim(), mode },
      { onSuccess: onResult },
    );
  };
  // Enter submits; Shift+Enter adds a line break.
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  };

  return (
    <Card className="space-y-6">
      <div className="space-y-4">
        {words.map((w) => (
          <div key={w.id}>
            <TermHeading word={w} />
            <p className="mt-1 text-lg text-stone-600 dark:text-stone-400">{w.definition}</p>
          </div>
        ))}
      </div>
      <form onSubmit={submit} className="space-y-3">
        <TextArea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          autoFocus
          placeholder={
            mode === 'PER_WORD'
              ? `Write your own sentence with “${words[0]?.term ?? ''}”…`
              : 'Write a short paragraph using all of these words…'
          }
          aria-label="Your sentence"
          className={mode === 'PARAGRAPH' ? 'min-h-40' : undefined}
        />
        <Button
          type="submit"
          block
          disabled={text.trim().length < 3 || feedback.isPending}
          hint="Enter"
        >
          {feedback.isPending ? 'Checking…' : 'Check my sentence'}
        </Button>
      </form>
      {feedback.isError && <Notice tone="error">{errorMessage(feedback.error)}</Notice>}
    </Card>
  );
}

const VERDICT_TEXT: Record<Verdict, string> = {
  CORRECT: 'Well done',
  MINOR_ISSUES: 'Nearly there',
  INCORRECT: 'Not quite',
};
const VERDICT_TONE: Record<Verdict, 'success' | 'warn' | 'error'> = {
  CORRECT: 'success',
  MINOR_ISSUES: 'warn',
  INCORRECT: 'error',
};

function FeedbackView({
  feedback,
  words,
  ratings,
  onContinue,
}: {
  feedback: SentenceFeedback;
  words: WordCard[];
  ratings: Record<string, Rating>;
  onContinue: () => void;
}) {
  useHotkeys({ Enter: onContinue });
  return (
    <Card className="space-y-6">
      <Notice tone={VERDICT_TONE[feedback.verdict]}>{VERDICT_TEXT[feedback.verdict]}</Notice>
      <p className="font-serif text-xl leading-relaxed">{feedback.correctedText}</p>
      <p className="text-lg text-stone-600 dark:text-stone-400">{feedback.explanation}</p>
      {feedback.perWord.length > 1 || feedback.perWord.some((p) => p.note) ? (
        <ul className="space-y-2 text-base">
          {feedback.perWord.map((p) => (
            <li key={p.term}>
              <span className="font-medium">{p.term}</span>{' '}
              <span className="text-stone-500">
                — {VERDICT_TEXT[p.verdict].toLowerCase()}
                {p.note ? `: ${p.note}` : ''}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-sm text-stone-500">
        Scheduled:{' '}
        {words
          .map((w) => `${w.term} (${ratings[w.id] ? RATING_LABELS[ratings[w.id] as Rating] : '—'})`)
          .join(', ')}
      </p>
      <Button block onClick={onContinue} hint="Enter">
        Continue
      </Button>
    </Card>
  );
}

/** Fallback when AI feedback is unavailable: the user rates each word themselves. */
function SelfRating({
  message,
  words,
  onDone,
}: {
  message: string;
  words: WordCard[];
  onDone: (today: TodayResponse) => void;
}) {
  const submit = useSubmitReview();
  const [index, setIndex] = useState(0);
  const word = words[index];

  const rate = (rating: Rating) => {
    if (!word || submit.isPending) return;
    submit.mutate(
      { wordId: word.id, rating, format: 'SENTENCE', source: 'SENTENCE_TASK' },
      {
        onSuccess: (res) => {
          // The review response carries the newest Today state; the feedback response's is stale.
          if (index + 1 >= words.length && res.today) onDone(res.today);
          else setIndex(index + 1);
        },
      },
    );
  };

  if (!word) return null;
  return (
    <Card className="space-y-6">
      <Notice tone="warn">{message}</Notice>
      <div className="space-y-2">
        <TermHeading word={word} />
        <p className="text-lg text-stone-600 dark:text-stone-400">{word.definition}</p>
      </div>
      <p className="text-base text-stone-500">How well did you use it?</p>
      <RatingBar disabled={submit.isPending} onRate={rate} />
      {submit.isError && <Notice tone="error">{errorMessage(submit.error)}</Notice>}
    </Card>
  );
}
