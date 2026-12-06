import type {
  DictionarySense,
  MnemonicModel,
  ReadingModel,
  SentenceFeedback,
  SentenceMode,
  WordSuggestionModel,
} from '@lexi/shared';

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

export interface SuggestTerm {
  term: string;
  /** Dictionary context for this term (up to 8 senses), if the dictionary had it. */
  senses?: readonly DictionarySense[];
  /** Existing words it may be confused with: the only allowed `confusableWith` values. */
  candidates: readonly { term: string; definition: string }[];
}

export interface SuggestInput {
  terms: readonly SuggestTerm[];
  /** Language name for the translation (e.g. "Turkish"), or null to leave it empty. */
  translateTo: string | null;
  /** Language name for the collocation-mismatch check (e.g. "Turkish"), or null to skip it. */
  nativeLanguage: string | null;
}

export type SuggestResult =
  | ({ ok: true; suggestions: WordSuggestionModel[] } & AiUsage)
  | ({ ok: false; errorCode: string } & AiUsage);

export interface MnemonicInput {
  term: string;
  definition: string;
  partOfSpeech: string | null;
  /** Language name for the keyword mnemonic, e.g. "Turkish". */
  nativeLanguage: string;
}

export type MnemonicResult =
  ({ ok: true; mnemonic: MnemonicModel } & AiUsage) | ({ ok: false; errorCode: string } & AiUsage);

export interface ReadingInput {
  targets: readonly { term: string; definition: string; partOfSpeech: string | null }[];
  topic: string;
}

export type ReadingResult =
  ({ ok: true; reading: ReadingModel } & AiUsage) | ({ ok: false; errorCode: string } & AiUsage);

/** A provider of AI features. Lets another vendor be added without touching callers. */
export interface AiProvider {
  readonly name: string;
  readonly model: string;
  sentenceFeedback(
    input: SentenceFeedbackInput,
    options: FeedbackOptions,
  ): Promise<SentenceFeedbackResult>;
  /** Fills definition, examples, note, translation and confusables for 1–10 terms. */
  suggestWordFields(input: SuggestInput, options: { maxAttempts: number }): Promise<SuggestResult>;
  /** Two memory-hint options for a word that keeps slipping. */
  mnemonicHints(input: MnemonicInput, options: { maxAttempts: number }): Promise<MnemonicResult>;
  /** A short graded passage using the target words, with 2 questions. */
  readingPassage(input: ReadingInput, options: { maxAttempts: number }): Promise<ReadingResult>;
}
