import { useRef, useState, type FormEvent } from 'react';
import { checkTypedAnswer, type AnswerCheck, type Rating, type ReviewCard } from '@lexi/shared';
import { errorMessage } from '../../api/http';
import { useSubmitReview } from '../../api/queries';
import { RatingBar } from '../../components/RatingBar';
import { Button, Card, Notice, TextInput } from '../../components/ui';
import { TermHeading, WordDetails } from '../../components/WordDetails';
import { useHotkeys } from '../../hooks/useHotkeys';

/** Works through today's review queue one card at a time; the server decides what comes next. */
export function ReviewStep({ cards }: { cards: ReviewCard[] }) {
  const submit = useSubmitReview();
  const card = cards[0];
  if (!card) return null;

  const rate = (
    rating: Rating,
    extra: { responseMs: number; typedAnswer?: string; overridden?: boolean },
  ) =>
    submit.mutate({
      wordId: card.word.id,
      rating,
      format: card.format,
      source: 'SESSION',
      ...extra,
    });

  // Key by id + retry flag so a card coming back starts fresh.
  const key = `${card.word.id}:${card.isRetry}:${cards.length}`;
  return (
    <div className="space-y-4">
      {card.isRetry && <p className="text-sm text-stone-500">Once more — this one came back.</p>}
      {card.format === 'RECOGNITION' ? (
        <RecognitionCard key={key} card={card} busy={submit.isPending} onRate={rate} />
      ) : (
        <TypeAnswerCard key={key} card={card} busy={submit.isPending} onRate={rate} />
      )}
      {submit.isError && <Notice tone="error">{errorMessage(submit.error)}</Notice>}
    </div>
  );
}

interface CardProps {
  card: ReviewCard;
  busy: boolean;
  onRate: (
    rating: Rating,
    extra: { responseMs: number; typedAnswer?: string; overridden?: boolean },
  ) => void;
}

/** Word → recall the meaning → reveal → self-rate. */
function RecognitionCard({ card, busy, onRate }: CardProps) {
  const [revealed, setRevealed] = useState(false);
  const shownAt = useRef(performance.now());
  const revealedAfter = useRef(0);

  const reveal = () => {
    if (revealed) return;
    revealedAfter.current = Math.round(performance.now() - shownAt.current);
    setRevealed(true);
  };
  useHotkeys({ ' ': reveal, Enter: reveal }, !revealed);

  return (
    <Card className="space-y-8">
      <TermHeading word={card.word} size="xl" />
      {!revealed ? (
        <>
          <p className="text-lg text-stone-500">
            What does it mean? Say it to yourself, then check.
          </p>
          <Button block onClick={reveal} hint="Space">
            Show
          </Button>
        </>
      ) : (
        <>
          <WordDetails word={card.word} showTerm={false} />
          <RatingBar
            disabled={busy}
            onRate={(r) => onRate(r, { responseMs: revealedAfter.current })}
          />
        </>
      )}
    </Card>
  );
}

const RESULT_TEXT: Record<AnswerCheck['result'], string> = {
  EXACT: 'Correct',
  TYPO: 'Almost — one letter off',
  WRONG: 'Not quite',
};

/** Definition or cloze sentence → type the word → auto-check (with "I was right" override). */
function TypeAnswerCard({ card, busy, onRate }: CardProps) {
  const [answer, setAnswer] = useState('');
  const [check, setCheck] = useState<AnswerCheck | null>(null);
  const shownAt = useRef(performance.now());
  const answeredAfter = useRef(0);

  const expected = card.cloze ? [card.cloze.answer, card.word.term] : [card.word.term];

  const proceed = (overridden: boolean) => {
    if (!check || busy) return;
    onRate(overridden ? 'GOOD' : check.rating, {
      responseMs: answeredAfter.current,
      typedAnswer: answer,
      ...(overridden ? { overridden: true } : {}),
    });
  };
  // Enter checks the answer; once checked, Enter (in the field or anywhere) continues.
  const submitAnswer = (e: FormEvent) => {
    e.preventDefault();
    if (check) return proceed(false);
    if (answer.trim() === '') return undefined;
    answeredAfter.current = Math.round(performance.now() - shownAt.current);
    setCheck(checkTypedAnswer(answer, expected));
    return undefined;
  };
  useHotkeys({ Enter: () => proceed(false) }, check !== null);

  return (
    <Card className="space-y-6">
      {card.format === 'CLOZE' && card.cloze ? (
        <>
          <p className="text-sm text-stone-500">Fill in the missing word</p>
          <p className="font-serif text-2xl leading-relaxed">{card.cloze.text}</p>
        </>
      ) : (
        <>
          <p className="text-sm text-stone-500">
            Type the word{card.word.partOfSpeech ? ` (${card.word.partOfSpeech})` : ''}
          </p>
          <p className="text-2xl leading-relaxed">{card.word.definition}</p>
        </>
      )}

      <form onSubmit={submitAnswer} className="space-y-3">
        <TextInput
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          readOnly={check !== null}
          autoFocus
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          aria-label="Your answer"
          placeholder="Your answer"
        />
        {!check && (
          <Button type="submit" block disabled={answer.trim() === ''} hint="Enter">
            Check
          </Button>
        )}
      </form>

      {check && (
        <div className="space-y-6">
          <Notice
            tone={check.result === 'EXACT' ? 'success' : check.result === 'TYPO' ? 'warn' : 'error'}
          >
            {RESULT_TEXT[check.result]}
          </Notice>
          <WordDetails word={card.word} />
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <Button block disabled={busy} onClick={() => proceed(false)} hint="Enter">
              Continue
            </Button>
            {check.result !== 'EXACT' && (
              <Button block variant="secondary" disabled={busy} onClick={() => proceed(true)}>
                I was right
              </Button>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
