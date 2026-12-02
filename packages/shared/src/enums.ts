/**
 * String-literal enums shared by client and server. They mirror the Prisma enums
 * one-to-one, so values can flow between the database and the API without mapping.
 */
export const RATINGS = ['AGAIN', 'HARD', 'GOOD', 'EASY'] as const;
export type Rating = (typeof RATINGS)[number];

export const REVIEW_FORMATS = ['RECOGNITION', 'PRODUCTION', 'CLOZE', 'SENTENCE'] as const;
export type ReviewFormat = (typeof REVIEW_FORMATS)[number];

export const REVIEW_SOURCES = ['SESSION', 'QUIZ_NOTIFICATION', 'SENTENCE_TASK'] as const;
export type ReviewSource = (typeof REVIEW_SOURCES)[number];

export const WORD_STATUSES = ['QUEUED', 'LEARNING', 'LEARNED'] as const;
export type WordStatus = (typeof WORD_STATUSES)[number];

export const CARD_STATES = ['NEW', 'LEARNING', 'REVIEW', 'RELEARNING'] as const;
export type CardState = (typeof CARD_STATES)[number];

export const VERDICTS = ['CORRECT', 'MINOR_ISSUES', 'INCORRECT'] as const;
export type Verdict = (typeof VERDICTS)[number];

export const SENTENCE_MODES = ['PER_WORD', 'PARAGRAPH'] as const;
export type SentenceMode = (typeof SENTENCE_MODES)[number];

export const DEFINITION_SOURCES = ['DICTIONARY_AI', 'AI', 'MANUAL'] as const;
export type DefinitionSource = (typeof DEFINITION_SOURCES)[number];

export const AI_PURPOSES = ['SENTENCE_FEEDBACK', 'WORD_SUGGEST'] as const;
export type AiPurpose = (typeof AI_PURPOSES)[number];

export const SESSION_STEPS = ['REVIEWS', 'SENTENCES', 'NEW_WORDS', 'DONE'] as const;
export type SessionStep = (typeof SESSION_STEPS)[number];

/** Keyboard shortcut / display order of ratings: 1 = Again … 4 = Easy. */
export const RATING_LABELS: Record<Rating, string> = {
  AGAIN: 'Again',
  HARD: 'Hard',
  GOOD: 'Good',
  EASY: 'Easy',
};
