import { DefaultScheduler, Rating as FsrsRating, State as FsrsState } from 'ts-fsrs';
import type { CardState, Rating, ReviewSource } from '@lexi/shared';

/** FSRS card fields as stored on the Word row. */
export interface CardFields {
  due: Date;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: CardState;
  scheduleStatus: string;
  lastReview: Date | null;
}

export type FsrsScheduler = Awaited<ReturnType<typeof createScheduler>>;
type SchedulerCard = Parameters<FsrsScheduler['review']>[0]['card'];

/**
 * FSRS-6 with day-based scheduling: short-term (minute) learning steps are off, so every
 * interval is at least one day and "Again" brings a card back tomorrow. In-session repeats
 * are handled by the review queue, not by FSRS. Fuzz is deterministic per card.
 *
 * (FSRS-7, ts-fsrs's default, schedules fractional days even with short-term steps off.)
 */
export function createScheduler() {
  return DefaultScheduler({ version: 'FSRS-6', enableShortTerm: false, enableFuzz: true });
}

/** The scheduler's desired retention (read-only; the parameters are never changed). */
export function desiredRetention(scheduler: FsrsScheduler): number {
  const values = Object.values(scheduler.config.desiredRetention as Record<string, number>);
  return values[0] ?? 0.9;
}

const TO_FSRS_RATING = {
  AGAIN: FsrsRating.Again,
  HARD: FsrsRating.Hard,
  GOOD: FsrsRating.Good,
  EASY: FsrsRating.Easy,
} as const satisfies Record<Rating, number>;

type SchedulerState = SchedulerCard['state'];
type ScheduleStatus = SchedulerCard['scheduleStatus'];

const TO_FSRS_STATE: Record<CardState, SchedulerState> = {
  NEW: FsrsState.New,
  LEARNING: FsrsState.Learning,
  REVIEW: FsrsState.Review,
  RELEARNING: FsrsState.Relearning,
};

const SCHEDULE_STATUSES: readonly ScheduleStatus[] = ['new', 'learning', 'review'];

function toScheduleStatus(value: string, state: CardState): ScheduleStatus {
  const known = SCHEDULE_STATUSES.find((s) => s === value);
  if (known) return known;
  // Fallback for rows written before scheduleStatus existed: derive it from the state.
  if (state === 'NEW') return 'new';
  return state === 'REVIEW' ? 'review' : 'learning';
}

function fromFsrsState(state: number): CardState {
  switch (state) {
    case FsrsState.Learning:
      return 'LEARNING';
    case FsrsState.Review:
      return 'REVIEW';
    case FsrsState.Relearning:
      return 'RELEARNING';
    default:
      return 'NEW';
  }
}

const DAY_MS = 86_400_000;

/** A fresh, never-reviewed card. */
export function emptyCard(now: Date): CardFields {
  return {
    due: now,
    stability: 0,
    difficulty: 0,
    elapsedDays: 0,
    scheduledDays: 0,
    learningSteps: 0,
    reps: 0,
    lapses: 0,
    state: 'NEW',
    scheduleStatus: 'new',
    lastReview: null,
  };
}

function toSchedulerCard(cardId: string, card: CardFields): SchedulerCard {
  return {
    cardId,
    stability: card.stability,
    difficulty: card.difficulty,
    state: TO_FSRS_STATE[card.state],
    scheduleStatus: toScheduleStatus(card.scheduleStatus, card.state),
    dueAt: card.due,
    lastReviewAt: card.lastReview,
    reps: card.reps,
    lapses: card.lapses,
    scheduledDays: card.scheduledDays,
    learningStep: card.learningSteps,
  };
}

const FROM_FSRS_RATING: Record<number, Rating> = {
  [FsrsRating.Again]: 'AGAIN',
  [FsrsRating.Hard]: 'HARD',
  [FsrsRating.Good]: 'GOOD',
  [FsrsRating.Easy]: 'EASY',
};

/**
 * The due date each rating would give the card if it were rated `now` (ts-fsrs
 * `scheduler.preview`, the successor of `repeat()`). Read-only: nothing is stored.
 */
export function previewRatings(
  scheduler: FsrsScheduler,
  cardId: string,
  card: CardFields,
  now: Date,
): Record<Rating, Date> {
  const out: Partial<Record<Rating, Date>> = {};
  for (const item of scheduler.preview({ card: toSchedulerCard(cardId, card), now })) {
    const rating = FROM_FSRS_RATING[item.grade];
    if (rating) out[rating] = new Date(item.card.dueAt);
  }
  const { AGAIN, HARD, GOOD, EASY } = out;
  if (!AGAIN || !HARD || !GOOD || !EASY) throw new Error('FSRS preview is missing a rating');
  return { AGAIN, HARD, GOOD, EASY };
}

/** Applies one rating to a card and returns the new card. Pure: the input is not mutated. */
export function applyRating(
  scheduler: FsrsScheduler,
  cardId: string,
  card: CardFields,
  rating: Rating,
  now: Date,
): CardFields {
  const input = toSchedulerCard(cardId, card);

  const { card: next } = scheduler.review({ card: input, grade: TO_FSRS_RATING[rating], now });

  return {
    due: new Date(next.dueAt),
    stability: next.stability,
    difficulty: next.difficulty,
    elapsedDays: card.lastReview
      ? Math.max(0, Math.round((now.getTime() - card.lastReview.getTime()) / DAY_MS))
      : 0,
    scheduledDays: Math.round(next.scheduledDays),
    learningSteps: next.learningStep,
    reps: next.reps,
    lapses: next.lapses,
    state: fromFsrsState(next.state),
    scheduleStatus: next.scheduleStatus,
    lastReview: now,
  };
}

/**
 * Whether a rating should update the FSRS card. Only the first rating of a day does;
 * later in-session repeats are logged only. Quiz-notification answers never schedule.
 * (The quick recall round on the introduction day never reaches this: it is log-only.)
 */
export function shouldSchedule(source: ReviewSource, alreadyScheduledToday: boolean): boolean {
  if (source === 'QUIZ_NOTIFICATION') return false;
  return !alreadyScheduledToday;
}
