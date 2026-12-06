import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Pause, Volume2 } from 'lucide-react';
import { segmentParagraph, type ReadingPassage, type ReadingQuestion } from '@lexi/shared';
import { errorMessage } from '../api/http';
import { useCompleteReading, useGenerateReading, useReadingToday } from '../api/queries';
import {
  Button,
  FeedbackBanner,
  Loading,
  SessionHeader,
  SmallButton,
  Spacer,
  TextButton,
  cx,
} from '../components/ui';
import { useSpeech } from '../hooks/useSpeech';

const NOTE_KEY = 'lexi.readingNote.v1';

/** Daily mini reading: a short generated text with today's words, 2 questions, "Done". */
export function ReadingView() {
  const today = useReadingToday();
  const generate = useGenerateReading();
  const header = <SessionHeader title="Today's reading" subtitle={today.data?.passage?.topic} />;

  if (today.isPending) return <Loading />;
  if (today.isError) {
    return (
      <>
        {header}
        <main className="flex flex-1 flex-col gap-4 px-5 pt-4 pb-8">
          <FeedbackBanner tone="wrong" alert>
            {errorMessage(today.error)}
          </FeedbackBanner>
        </main>
      </>
    );
  }
  const { passage, remainingToday, available, aiConfigured } = today.data;
  const error = generate.isError ? (
    <FeedbackBanner tone="wrong" alert>
      {errorMessage(generate.error)}
    </FeedbackBanner>
  ) : null;

  if (!passage) {
    return (
      <>
        {header}
        <main className="flex flex-1 flex-col gap-4 px-5 pt-6 pb-8">
          <p className="m-0 text-[15px] leading-normal text-text-2">
            {!aiConfigured
              ? 'The reading needs AI, which is turned off.'
              : !available
                ? 'Learn a few more words first: the reading uses at least 3 of your recent words.'
                : 'A short text that uses the words you are learning, with two quick questions.'}
          </p>
          {error}
          <Spacer />
          {aiConfigured && available && (
            <Button
              disabled={generate.isPending || remainingToday === 0}
              onClick={() => generate.mutate()}
            >
              {generate.isPending ? 'Writing your text…' : 'Read today’s text'}
            </Button>
          )}
        </main>
      </>
    );
  }
  return (
    <>
      {header}
      <Passage
        key={passage.id}
        passage={passage}
        canRegenerate={remainingToday > 0}
        regenerating={generate.isPending}
        onRegenerate={() => generate.mutate()}
        error={error}
      />
    </>
  );
}

function Passage({
  passage,
  canRegenerate,
  regenerating,
  onRegenerate,
  error,
}: {
  passage: ReadingPassage;
  canRegenerate: boolean;
  regenerating: boolean;
  onRegenerate: () => void;
  error: React.ReactNode;
}) {
  const [open, setOpen] = useState<{ paragraph: number; target: number } | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>(passage.questions.map(() => null));
  const [reading, setReading] = useState<number | null>(null);
  const [showNote] = useState(() => localStorage.getItem(NOTE_KEY) === null);
  const speech = useSpeech();
  const complete = useCompleteReading();
  const { stop } = speech;

  useEffect(() => {
    if (showNote) localStorage.setItem(NOTE_KEY, '1');
  }, [showNote]);
  useEffect(() => stop, [stop]);

  const listen = () => {
    if (reading !== null) {
      stop();
      setReading(null);
      return;
    }
    speech.speakParts([passage.title, ...passage.paragraphs], (i) =>
      setReading(i === null ? null : i - 1),
    );
  };
  const answered = answers.every((a) => a !== null);
  const done = passage.completed || complete.isSuccess;

  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pt-6 pb-8">
      <div className="flex items-start justify-between gap-3">
        <h2 className="m-0 font-display text-2xl leading-tight font-semibold tracking-[-0.02em]">
          {passage.title}
        </h2>
        {speech.supported && (
          <SmallButton
            onClick={listen}
            aria-pressed={reading !== null}
            className="shrink-0 gap-1.5"
          >
            {reading !== null ? (
              <Pause size={16} aria-hidden="true" />
            ) : (
              <Volume2 size={16} aria-hidden="true" />
            )}
            {reading !== null ? 'Stop' : 'Listen'}
          </SmallButton>
        )}
      </div>

      <article className="flex flex-col gap-4">
        {passage.paragraphs.map((p, pi) => {
          const target = open?.paragraph === pi ? passage.targets[open.target] : undefined;
          return (
            <div key={pi} className="flex flex-col gap-3">
              <p
                className={cx(
                  'm-0 rounded-lg text-[18px] leading-[1.6] transition-colors',
                  reading === pi && 'bg-accent-soft',
                )}
              >
                {segmentParagraph(p, passage.targets).map((seg, si) =>
                  seg.target === null ? (
                    <span key={si}>{seg.text}</span>
                  ) : (
                    <button
                      key={si}
                      type="button"
                      aria-expanded={open?.paragraph === pi && open.target === seg.target}
                      onClick={() =>
                        setOpen(
                          open?.paragraph === pi && open.target === seg.target
                            ? null
                            : { paragraph: pi, target: seg.target ?? 0 },
                        )
                      }
                      className="cursor-pointer border-0 bg-transparent p-0 text-[18px] leading-[1.6] text-ink underline decoration-accent decoration-dotted decoration-2 underline-offset-4"
                    >
                      {seg.text}
                    </button>
                  ),
                )}
              </p>
              {target && (
                <div
                  role="note"
                  className="flex flex-col gap-1 rounded-xl border border-accent/30 bg-accent-soft px-4 py-3"
                >
                  <span className="text-[15px] font-semibold text-accent">{target.term}</span>
                  <span className="text-[15px] leading-normal text-text-2">
                    {target.definition}
                  </span>
                  {target.translation && (
                    <span className="text-sm text-muted">TR · {target.translation}</span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </article>

      {showNote && (
        <p className="m-0 text-[13px] text-muted">
          Generated practice text — real books and films are still your main reading.
        </p>
      )}

      <section aria-label="Questions" className="flex flex-col gap-4">
        {passage.questions.map((q, qi) => (
          <Question
            key={qi}
            question={q}
            answer={answers[qi] ?? null}
            onAnswer={(a) => setAnswers((prev) => prev.map((x, i) => (i === qi ? a : x)))}
          />
        ))}
      </section>

      {error}
      {complete.isError && (
        <FeedbackBanner tone="wrong" alert>
          {errorMessage(complete.error)}
        </FeedbackBanner>
      )}
      <Spacer />
      {done ? (
        <div className="flex flex-col items-center gap-3">
          <FeedbackBanner tone="good">
            Nice — the words you met here are logged as seen in reading.
          </FeedbackBanner>
          <Link to="/" className="text-[15px] font-semibold text-accent hover:text-accent-hover">
            Back to Today
          </Link>
        </div>
      ) : (
        <Button
          disabled={!answered || complete.isPending}
          onClick={() => complete.mutate(passage.id)}
        >
          Done
        </Button>
      )}
      {canRegenerate && (
        <TextButton disabled={regenerating} onClick={onRegenerate} className="self-center">
          {regenerating ? 'Writing a new text…' : 'New text'}
        </TextButton>
      )}
    </main>
  );
}

function Question({
  question,
  answer,
  onAnswer,
}: {
  question: ReadingQuestion;
  answer: number | null;
  onAnswer: (index: number) => void;
}) {
  const right = answer === question.answerIndex;
  return (
    <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
      <legend className="mb-2 p-0 text-[15px] font-semibold">{question.question}</legend>
      {question.options.map((option, i) => {
        const chosen = answer === i;
        const correct = answer !== null && i === question.answerIndex;
        return (
          <button
            key={i}
            type="button"
            disabled={answer !== null}
            aria-pressed={chosen}
            onClick={() => onAnswer(i)}
            className={cx(
              'min-h-11 rounded-xl border px-4 py-2.5 text-left text-[15px] transition-colors',
              answer === null && 'border-border bg-surface hover:bg-bg',
              correct && 'border-good bg-good-bg text-good',
              chosen && !correct && 'border-again-border bg-again-bg text-again',
              answer !== null && !chosen && !correct && 'border-border bg-surface text-muted',
            )}
          >
            {option}
          </button>
        );
      })}
      {answer !== null && (
        <p className={cx('m-0 text-sm font-medium', right ? 'text-good' : 'text-again')}>
          {right ? 'Correct' : `Not quite — it's “${question.options[question.answerIndex]}”`}
        </p>
      )}
    </fieldset>
  );
}
