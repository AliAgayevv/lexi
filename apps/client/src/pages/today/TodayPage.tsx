import { Bell, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router';
import type { SessionStep, TodayResponse } from '@lexi/shared';
import { errorMessage } from '../../api/http';
import {
  useNewWordSuggestionAction,
  useReadingToday,
  useSettings,
  useToday,
} from '../../api/queries';
import {
  Button,
  ButtonLink,
  FeedbackBanner,
  IconLink,
  Loading,
  PageTitle,
  ProgressBar,
  SmallButton,
  StepperItem,
  type StepState,
} from '../../components/ui';
import { longDate, nextQuizTime, plural } from '../../lib/format';

const STEPS = ['REVIEWS', 'SENTENCES', 'NEW_WORDS'] as const;

/** Today overview: progress, the three steps, and the button into the session. */
export function TodayPage() {
  const today = useToday();

  if (today.isPending) return <Loading />;
  if (today.isError) {
    return (
      <main className="flex flex-1 flex-col gap-4 px-5 pt-6 pb-5">
        <PageTitle large>Today</PageTitle>
        <FeedbackBanner tone="wrong" alert>
          {errorMessage(today.error)}
        </FeedbackBanner>
        <Button variant="secondary" onClick={() => void today.refetch()}>
          Try again
        </Button>
      </main>
    );
  }
  return <Overview data={today.data} />;
}

function Overview({ data }: { data: TodayResponse }) {
  const p = data.progress;
  const reviews = p.reviewsDone + p.reviewsLeft;
  const sentences = p.sentencesDone + p.sentencesLeft;
  const fresh = p.newDone + p.newLeft;
  const total = reviews + sentences + fresh;
  const done = p.reviewsDone + p.sentencesDone + p.newDone;
  const isDone = data.step === 'DONE';

  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pt-6 pb-5">
      <header className="flex items-start justify-between">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] text-muted">{longDate(data.day)}</span>
          <PageTitle large>Today</PageTitle>
        </div>
        <IconLink to="/settings" label="Settings" bordered>
          <SlidersHorizontal size={20} strokeWidth={1.8} aria-hidden="true" />
        </IconLink>
      </header>

      <section className="flex flex-col gap-2">
        <p className="m-0 text-[15px] text-text-2">
          {plural(reviews, 'review')} · {plural(sentences, 'sentence')} · {fresh} new
        </p>
        <ProgressBar thick value={total === 0 ? 1 : done / total} label="Today's progress" />
      </section>

      <ol className="m-0 flex list-none flex-col gap-3 p-0" aria-label="Today's steps">
        <StepperItem
          number={1}
          title="Reviews"
          subtitle="Recall, type and fill the gap"
          state={stepState(data.step, 'REVIEWS')}
          count={countLabel(data.step, 'REVIEWS', `${p.reviewsLeft} due`)}
        />
        <StepperItem
          number={2}
          title="Sentences"
          subtitle="Use yesterday's words, get AI feedback"
          state={stepState(data.step, 'SENTENCES')}
          count={countLabel(data.step, 'SENTENCES', plural(p.sentencesLeft, 'word'))}
        />
        <StepperItem
          number={3}
          title="New words"
          subtitle={`${p.newLeft} from your queue of ${data.queueSize}`}
          state={stepState(data.step, 'NEW_WORDS')}
          count={countLabel(data.step, 'NEW_WORDS', `${p.newLeft} new`)}
        />
      </ol>

      {data.backlogNotice && !isDone && (
        <FeedbackBanner tone="hard">{data.backlogNotice}</FeedbackBanner>
      )}

      {isDone ? (
        <>
          <DoneCard data={data} />
          <ReadingItem />
        </>
      ) : (
        <ButtonLink to="/session">{startLabel(data)}</ButtonLink>
      )}

      <NextQuiz />
    </main>
  );
}

function stepState(current: SessionStep, step: (typeof STEPS)[number]): StepState {
  if (current === 'DONE') return 'done';
  const a = STEPS.indexOf(current);
  const b = STEPS.indexOf(step);
  return b < a ? 'done' : b === a ? 'current' : 'pending';
}

function countLabel(current: SessionStep, step: (typeof STEPS)[number], open: string): string {
  return stepState(current, step) === 'done' ? 'Done' : open;
}

function startLabel(data: TodayResponse): string {
  const p = data.progress;
  switch (data.step) {
    case 'REVIEWS':
      return p.reviewsDone > 0 ? 'Continue reviews' : 'Start reviews';
    case 'SENTENCES':
      return p.sentencesDone > 0 ? 'Continue sentences' : 'Start sentences';
    default:
      return 'Start new words';
  }
}

function DoneCard({ data }: { data: TodayResponse }) {
  const p = data.progress;
  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-5 text-center">
      <h2 className="m-0 font-display text-2xl font-semibold tracking-[-0.02em]">
        Done for today.
      </h2>
      <p className="m-0 text-[15px] text-text-2">
        {plural(p.reviewsDone, 'review')} · {plural(p.sentencesDone, 'sentence')} ·{' '}
        {plural(p.newDone, 'new word')}
      </p>
      <p className="m-0 text-sm text-muted">Your words will come back when they are due.</p>
      {p.reviewsDone + p.sentencesDone + p.newDone > 0 && (
        <ButtonLink to="/practice" variant="secondary" className="mt-2">
          Practice today's words
        </ButtonLink>
      )}
      {data.newWordSuggestion && <NewWordsSuggestion suggestion={data.newWordSuggestion} />}
      {data.queueSize < 6 && (
        <p className="m-0 text-sm text-text-2">
          Only {plural(data.queueSize, 'word')} left in your queue.{' '}
          <Link to="/add" className="font-semibold text-accent hover:text-accent-hover">
            Add words
          </Link>
        </p>
      )}
    </section>
  );
}

/** "Today's reading" after the session: hidden without AI or with fewer than 3 recent words. */
function ReadingItem() {
  const reading = useReadingToday();
  const r = reading.data;
  if (!r || !r.aiConfigured || (!r.passage && (!r.available || r.remainingToday === 0))) {
    return null;
  }
  const subtitle = r.passage
    ? r.passage.completed
      ? `Done · ${r.passage.title}`
      : r.passage.title
    : 'A short text with your recent words';
  return (
    <Link
      to="/reading"
      className="flex items-center justify-between gap-3 rounded-[14px] border border-border bg-surface px-4 py-3.5 no-underline hover:bg-bg"
    >
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[15px] font-semibold text-ink">Today's reading</span>
        <span className="truncate text-[13px] text-muted">{subtitle}</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
    </Link>
  );
}

/** Suggested change to new words per day: never applied without "Apply". */
function NewWordsSuggestion({
  suggestion,
}: {
  suggestion: NonNullable<TodayResponse['newWordSuggestion']>;
}) {
  const act = useNewWordSuggestionAction();
  return (
    <div className="mt-2 flex flex-col gap-3 rounded-xl bg-bg px-4 py-3.5 text-left">
      <p className="m-0 text-sm leading-normal text-text-2">{suggestion.message}</p>
      <div className="flex gap-2">
        <SmallButton
          disabled={act.isPending}
          onClick={() => act.mutate({ action: 'APPLY', newWordsPerDay: suggestion.to })}
        >
          Apply
        </SmallButton>
        <SmallButton disabled={act.isPending} onClick={() => act.mutate({ action: 'SNOOZE' })}>
          Not now
        </SmallButton>
      </div>
      {act.isError && <p className="m-0 text-sm text-again">{errorMessage(act.error)}</p>}
    </div>
  );
}

/** "Next quick quiz at 15:00" — only when push is configured on the server. */
function NextQuiz() {
  const settings = useSettings();
  if (!settings.data?.vapidPublicKey) return null;
  const s = settings.data.settings;
  const quiet =
    s.quietHoursStart && s.quietHoursEnd
      ? { start: s.quietHoursStart, end: s.quietHoursEnd }
      : null;
  const next = nextQuizTime(s.quizTimes, quiet, s.timezone);
  if (!next) return null;
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface px-3.5 py-3 text-sm text-text-2">
      <Bell size={18} strokeWidth={1.8} className="shrink-0 text-muted" aria-hidden="true" />
      <span>
        Next quick quiz {next.tomorrow ? 'tomorrow ' : ''}at{' '}
        <strong className="font-semibold">{next.time}</strong>
      </span>
    </div>
  );
}
