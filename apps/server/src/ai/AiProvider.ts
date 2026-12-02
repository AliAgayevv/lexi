import type { SentenceFeedback, SentenceMode } from '@lexi/shared';

export interface FeedbackTargetWord {
  term: string;
  definition: string;
  partOfSpeech: string | null;
}

export interface SentenceFeedbackInput {
  words: readonly FeedbackTargetWord[];
  text: string;
  mode: SentenceMode;
}

export interface FeedbackOptions {
  /** Maximum API calls for this request (1 = no retry). */
  maxAttempts: number;
  /** Extra semantic check (e.g. every target word present); a failure counts as invalid output. */
  isAcceptable: (feedback: SentenceFeedback) => boolean;
}

/** One API call; each becomes an AiCall row (retries included). */
export interface AiCallRecord {
  inputTokens: number;
  outputTokens: number;
  success: boolean;
  errorCode: string | null;
}

export interface AiUsage {
  model: string;
  /** Totals over `callLog`. */
  calls: number;
  inputTokens: number;
  outputTokens: number;
  callLog: AiCallRecord[];
}

export type SentenceFeedbackResult =
  | ({ ok: true; feedback: SentenceFeedback } & AiUsage)
  | ({ ok: false; errorCode: string } & AiUsage);

/** A provider of AI sentence feedback. Lets another vendor be added without touching callers. */
export interface AiProvider {
  readonly name: string;
  readonly model: string;
  sentenceFeedback(
    input: SentenceFeedbackInput,
    options: FeedbackOptions,
  ): Promise<SentenceFeedbackResult>;
}
