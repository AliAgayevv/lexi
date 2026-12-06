import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  checkTypedAnswer,
  RATING_LABELS,
  type AnswerCheck,
  type Rating,
  type ReviewCard,
  type TodayProgress,
} from '@lexi/shared';
import { errorMessage } from '../../api/http';
import { CardBackCollocations, CardBackNotes, hasCardBackExtras } from '../../components/CardBack';
import { LeechBanner } from '../../components/LeechBanner';
import { useSubmitReview } from '../../api/queries';
import {
  Button,
  Definition,
  ExampleBox,
  FeedbackBanner,
  Field,
  PartOfSpeech,
  RatingBar,
  RevealSection,
  SessionHeader,
  SmallButton,
  Spacer,
  StudyCard,
  TextInput,
  TranslationRow,
  WordRow,
} from '../../components/ui';
import { useHotkeys } from '../../hooks/useHotkeys';
import { intervalLabel } from '../../lib/format';

type RateExtra = { responseMs: number; typedAnswer?: string; overridden?: boolean };

/** Works through today's review queue one card at a time; the server decides what comes next. */
export function ReviewStep({ cards, progress }: { cards: ReviewCard[]; progress: TodayProgress }) {
  const submit = useSubmitReview();
  const card = cards[0];
  if (!card) return null;

  const total = progress.reviewsDone + progress.reviewsLeft;
  const position = Math.min(progress.reviewsDone + 1, total);

  const rate = (rating: Rating, extra: RateExtra) =>
    submit.mutate({
      wordId: card.word.id,
      rating,
      format: card.format,
      source: 'SESSION',
      ...extra,
    });

  // Key by id + retry flag so a card coming back starts fresh.
  const key = `${card.word.id}:${card.isRetry}:${cards.length}`;
  const error = submit.isError ? (
    <FeedbackBanner tone="wrong" alert>
      {errorMessage(submit.error)}
    </FeedbackBanner>
  ) : null;

  return (
    <>
      <SessionHeader
        title="Reviews"
        subtitle={`${position} of ${total}`}
        progress={total === 0 ? 0 : progress.reviewsDone / total}
      />
      {card.format === 'RECOGNITION' ? (
        <RecognitionCard
          key={key}
          card={card}
          busy={submit.isPending}
          onRate={rate}
          error={error}
        />
      ) : (
        <TypeAnswerCard key={key} card={card} busy={submit.isPending} onRate={rate} error={error} />
      )}
    </>
  );
}

export interface CardProps {
  card: ReviewCard;
  busy: boolean;
  onRate: (rating: Rating, extra: RateExtra) => void;
  error: ReactNode;
}

const retrySuffix = (card: ReviewCard) => (card.isRetry ? ' · Retry' : '');

/** Word → recall the meaning → "Show answer" → definition + example → rating. */
export function RecognitionCard({ card, busy, onRate, error }: CardProps) {
  const [revealed, setRevealed] = useState(false);
  const shownAt = useRef(performance.now());
  const revealedAfter = useRef(0);

  const reveal = () => {
    if (revealed) return;
    revealedAfter.current = Math.round(performance.now() - shownAt.current);
    setRevealed(true);
  };
  useHotkeys({ ' ': reveal, Enter: reveal }, !revealed);

  const { word } = card;
  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pt-6 pb-8">
      <StudyCard label={`Recall the meaning${retrySuffix(card)}`}>
        <WordRow term={word.term} phonetic={word.phonetic} audioUrl={word.audioUrl} />
        {word.partOfSpeech && <PartOfSpeech>{word.partOfSpeech}</PartOfSpeech>}
        {revealed && (
          <RevealSection>
            <Definition translation={word.translation}>{word.definition}</Definition>
            <CardBackCollocations word={word} />
            {word.examples.map((example) => (
              <ExampleBox key={example} sentence={example} term={word.term} />
            ))}
            <CardBackNotes word={word} />
          </RevealSection>
        )}
      </StudyCard>
      {revealed && <LeechBanner card={card} />}
      {error}
      <Spacer />
      {revealed ? (
        <div className="flex flex-col gap-2.5">
          <p className="m-0 text-center text-sm text-muted">How well did you recall it?</p>
          <RatingBar
            disabled={busy}
            previews={card.previews}
            onRate={(r) => onRate(r, { responseMs: revealedAfter.current })}
          />
        </div>
      ) : (
        <Button variant="dark" onClick={reveal}>
          Show answer
        </Button>
      )}
    </main>
  );
}

/** Splits a cloze text at its blank ("_____"). */
function splitCloze(text: string): [string, string] {
  const m = /_{3,}/.exec(text);
  if (!m) return [text, ''];
  return [text.slice(0, m.index), text.slice(m.index + m[0].length)];
}

function cardLabel(format: ReviewCard['format'], hasSentence: boolean): string {
  if (format === 'COLLOCATION_CLOZE') return 'Complete the phrase';
  return hasSentence ? 'Type the missing word' : 'Type the word';
}

/** Cloze sentence (or definition) → type the word → "Check" → banner → "Continue". */
export function TypeAnswerCard({ card, busy, onRate, error }: CardProps) {
  const [answer, setAnswer] = useState('');
  const [check, setCheck] = useState<AnswerCheck | null>(null);
  const [overridden, setOverridden] = useState(false);
  const shownAt = useRef(performance.now());
  const answeredAfter = useRef(0);

  const { word } = card;
  const cloze = card.format === 'CLOZE' || card.format === 'COLLOCATION_CLOZE' ? card.cloze : null;
  const phrase = card.format === 'PRODUCTION' ? card.phrase : null;
  const blank = cloze ?? phrase;
  const expected = blank ? blank.accepted : [word.term];
  const shownAnswer = blank?.answer ?? word.term;
  const rating: Rating | null = check ? (overridden ? 'GOOD' : check.rating) : null;

  const proceed = () => {
    if (!check || !rating || busy) return;
    onRate(rating, {
      responseMs: answeredAfter.current,
      typedAnswer: answer,
      ...(overridden ? { overridden: true } : {}),
    });
  };
  // Enter checks the answer; once checked, Enter (in the field or anywhere) continues.
  const submitAnswer = (e: FormEvent) => {
    e.preventDefault();
    if (check) return proceed();
    if (answer.trim() === '') return undefined;
    answeredAfter.current = Math.round(performance.now() - shownAt.current);
    setCheck(checkTypedAnswer(answer, expected));
    return undefined;
  };
  useHotkeys({ Enter: proceed }, check !== null);

  const next = (r: Rating) =>
    card.previews ? ` · next in ${intervalLabel(card.previews[r])}` : ' · practice';

  const [before, after] = cloze ? splitCloze(cloze.text) : ['', ''];
  const [phraseBefore, phraseAfter] = phrase ? splitCloze(phrase.text) : ['', ''];
  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pt-6 pb-8">
      <StudyCard label={`${cardLabel(card.format, cloze !== null)}${retrySuffix(card)}`}>
        {cloze ? (
          <>
            <p className="m-0 font-display text-2xl leading-[1.4] font-medium">
              {before}
              <span
                className="inline-block min-w-24 border-b-2 border-accent text-accent"
                aria-label={check ? undefined : 'blank'}
              >
                {check ? shownAnswer : ' '}
              </span>
              {after}
            </p>
            <p className="m-0 text-[15px] leading-normal text-muted">
              {card.format === 'COLLOCATION_CLOZE' ? (
                <>Hint: the word that usually goes with “{word.term}”</>
              ) : (
                <>
                  Hint: {word.definition}
                  {word.partOfSpeech ? ` (${word.partOfSpeech})` : ''}
                </>
              )}
            </p>
            {/* The native meaning would give the answer away: only after checking. */}
            {check && word.translation && <TranslationRow text={word.translation} />}
          </>
        ) : (
          <>
            <Definition large translation={check ? word.translation : null}>
              {word.definition}
            </Definition>
            {phrase && (
              <p className="m-0 font-display text-2xl leading-[1.4] font-medium">
                {phraseBefore}
                <span
                  className="inline-block min-w-20 border-b-2 border-accent text-accent"
                  aria-label={check ? undefined : 'blank'}
                >
                  {check ? shownAnswer : ' '}
                </span>
                {phraseAfter}
              </p>
            )}
            {word.partOfSpeech && <PartOfSpeech>{word.partOfSpeech}</PartOfSpeech>}
          </>
        )}
        {/* The back of the card: only once the answer was checked. */}
        {check && hasCardBackExtras(word) && (
          <RevealSection>
            <CardBackCollocations word={word} />
            <CardBackNotes word={word} />
          </RevealSection>
        )}
      </StudyCard>

      <form onSubmit={submitAnswer} className="flex flex-col gap-5" id="answer-form">
        <Field label="Your answer" gap="gap-2">
          {(id) => (
            <TextInput
              id={id}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              readOnly={check !== null}
              autoFocus
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              placeholder="Type the word"
              size="lg"
            />
          )}
        </Field>
      </form>

      {check && rating && (
        <>
          {rating === 'GOOD' && (
            <FeedbackBanner tone="good">
              <strong className="font-semibold">Correct</strong> · rated {RATING_LABELS.GOOD}
              {next('GOOD')}
            </FeedbackBanner>
          )}
          {rating === 'HARD' && (
            <FeedbackBanner tone="hard">
              <strong className="font-semibold">Almost</strong> — small typo, counted as Hard.
              Answer: {shownAnswer}
            </FeedbackBanner>
          )}
          {rating === 'AGAIN' && (
            <FeedbackBanner
              tone="wrong"
              action={
                <SmallButton tone="danger" onClick={() => setOverridden(true)} disabled={busy}>
                  I was right
                </SmallButton>
              }
            >
              <strong className="font-semibold">Not quite</strong> — it's “{shownAnswer}”
            </FeedbackBanner>
          )}
          <LeechBanner card={card} />
        </>
      )}
      {error}

      <Spacer />
      {check ? (
        <Button onClick={proceed} disabled={busy}>
          Continue
        </Button>
      ) : (
        <Button variant="dark" type="submit" form="answer-form" disabled={answer.trim() === ''}>
          Check
        </Button>
      )}
    </main>
  );
}
