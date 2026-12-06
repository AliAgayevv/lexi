import { z } from 'zod';
import { normalizeTerm } from '../domain/text.js';
import { ENTRY_TYPES } from '../enums.js';
import {
  COLLOCATION_MAX,
  COLLOCATION_NOTE_MAX,
  COLLOCATIONS_MAX,
  ORIGIN_MAX,
  TRANSLATION_MAX,
} from './words.js';

/** Idiom origins longer than this many words are dropped (the prompt asks for ≤ 30). */
export const ORIGIN_MAX_WORDS = 30;

// --- dictionary ------------------------------------------------------------

export const DictionarySenseSchema = z.object({
  partOfSpeech: z.string(),
  definition: z.string(),
  example: z.string().optional(),
});
export type DictionarySense = z.infer<typeof DictionarySenseSchema>;

/** A dictionary lookup, normalized across providers. */
export const DictionaryEntrySchema = z.object({
  term: z.string(),
  phonetic: z.string().optional(),
  audioUrl: z.string().optional(),
  senses: z.array(DictionarySenseSchema),
  source: z.literal('freedictionary'),
  sourceUrl: z.string().optional(),
});
export type DictionaryEntry = z.infer<typeof DictionaryEntrySchema>;

// --- word suggestions -------------------------------------------------------

export const SUGGEST_MAX_TERMS = 10;
export const SUGGEST_MAX_CANDIDATES = 20;

export const WordSuggestBodySchema = z.object({
  terms: z.array(z.string().trim().min(1).max(100)).min(1).max(SUGGEST_MAX_TERMS),
});
export type WordSuggestBody = z.infer<typeof WordSuggestBodySchema>;

/**
 * What the model returns per term. Free of length limits and refinements because it is
 * also sent to the API as the structured-output schema; `suggestionFromModel` applies them.
 */
export const WordSuggestionModelSchema = z.object({
  term: z.string(),
  /** False if the model does not know the word (e.g. a typo); the other fields are then empty. */
  found: z.boolean(),
  partOfSpeech: z.string(),
  definition: z.string(),
  examples: z.array(z.string()),
  note: z.string().nullable(),
  senseNote: z.string().nullable(),
  translation: z.string().nullable(),
  confusableWith: z.array(z.string()),
  entryType: z.enum(ENTRY_TYPES),
  collocations: z.array(z.string()),
  l1Mismatch: z.boolean(),
  collocationNote: z.string().nullable(),
  origin: z.string().nullable(),
});
export const WordSuggestionsModelSchema = z.object({
  suggestions: z.array(WordSuggestionModelSchema),
});
export type WordSuggestionModel = z.infer<typeof WordSuggestionModelSchema>;

/** The validated suggestion the API returns. */
export const WordSuggestionSchema = z.object({
  term: z.string(),
  found: z.boolean(),
  partOfSpeech: z.string().nullable(),
  definition: z.string().max(300),
  examples: z.array(z.string().max(300)).max(2),
  note: z.string().nullable(),
  senseNote: z.string().nullable(),
  translation: z.string().max(TRANSLATION_MAX).nullable(),
  /** Existing terms the word is easily confused with (always from the server's candidates). */
  confusableWith: z.array(z.string()),
  entryType: z.enum(ENTRY_TYPES),
  /** The most common 0–3 collocations for the chosen sense; the mismatched one first. */
  collocations: z.array(z.string().max(COLLOCATION_MAX)).max(COLLOCATIONS_MAX),
  /** A key collocation is built differently in the user's native language. */
  l1Mismatch: z.boolean(),
  collocationNote: z.string().max(COLLOCATION_NOTE_MAX).nullable(),
  /** IDIOM only, and only when the origin is well established. */
  origin: z.string().max(ORIGIN_MAX).nullable(),
});
export type WordSuggestion = z.infer<typeof WordSuggestionSchema>;

const blankToNull = (v: string | null) => (v && v.trim() !== '' ? v.trim() : null);

/** The model's collocations, cleaned: trimmed, ≤ 40 chars, no duplicates, at most 3. */
export function cleanCollocations(raw: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of raw) {
    const v = c.trim().replace(/\s+/g, ' ');
    const key = normalizeTerm(v);
    if (v === '' || v.length > COLLOCATION_MAX || seen.has(key)) continue;
    seen.add(key);
    out.push(v);
  }
  return out.slice(0, COLLOCATIONS_MAX);
}

/**
 * Turns one model item into a WordSuggestion, or null if it is unusable (a found word
 * without a definition or example). Never fails on the soft fields: `confusableWith`
 * values outside `candidates` are dropped (structured outputs can't express that rule),
 * and a translation over the length limit is dropped rather than retried. Likewise an
 * origin is kept only for idioms and within limits, and an L1 mismatch only with a note,
 * a collocation, and a native language to compare with (`l1` false = never).
 */
export function suggestionFromModel(
  raw: WordSuggestionModel,
  candidates: readonly string[],
  { l1 = true }: { l1?: boolean } = {},
): WordSuggestion | null {
  const allowed = new Map(candidates.map((c) => [normalizeTerm(c), c]));
  const confusableWith = [
    ...new Set(
      raw.confusableWith
        .map((c) => allowed.get(normalizeTerm(c)))
        .filter((c): c is string => c !== undefined),
    ),
  ];
  const examples = raw.examples
    .map((e) => e.trim())
    .filter(Boolean)
    .slice(0, 2);
  const definition = raw.definition.trim();
  if (raw.found && (definition === '' || examples.length === 0)) return null;
  const translation = blankToNull(raw.translation);
  const collocations = raw.found ? cleanCollocations(raw.collocations) : [];
  const note = blankToNull(raw.collocationNote);
  const l1Mismatch =
    l1 &&
    raw.l1Mismatch &&
    collocations.length > 0 &&
    note !== null &&
    note.length <= COLLOCATION_NOTE_MAX;
  const origin = blankToNull(raw.origin);
  const keepOrigin =
    raw.entryType === 'IDIOM' &&
    origin !== null &&
    origin.length <= ORIGIN_MAX &&
    origin.split(/\s+/).length <= ORIGIN_MAX_WORDS;
  const parsed = WordSuggestionSchema.safeParse({
    term: raw.term.trim(),
    found: raw.found,
    partOfSpeech: blankToNull(raw.partOfSpeech),
    definition,
    examples,
    note: blankToNull(raw.note),
    senseNote: blankToNull(raw.senseNote),
    translation: translation && translation.length <= TRANSLATION_MAX ? translation : null,
    confusableWith,
    entryType: raw.entryType,
    collocations,
    l1Mismatch,
    collocationNote: l1Mismatch ? note : null,
    origin: keepOrigin ? origin : null,
  });
  return parsed.success ? parsed.data : null;
}

export const SuggestSourceSchema = z.enum(['DICTIONARY_AI', 'AI']);

export const SimilarWordSchema = z.object({
  id: z.string(),
  term: z.string(),
  confusableGroup: z.string().nullable(),
});
export type SimilarWord = z.infer<typeof SimilarWordSchema>;

export const WordSuggestResultSchema = z.object({
  term: z.string(),
  /** DICTIONARY_AI when dictionary senses were given to the model, else AI. */
  source: SuggestSourceSchema,
  suggestion: WordSuggestionSchema.nullable(),
  phonetic: z.string().nullable(),
  audioUrl: z.string().nullable(),
  /** Raw dictionary senses for the "Other meanings" picker. */
  senses: z.array(DictionarySenseSchema),
  /** The confusable words the model picked, with their current group. */
  similar: z.array(SimilarWordSchema),
});
export type WordSuggestResult = z.infer<typeof WordSuggestResultSchema>;

export const WordSuggestResponseSchema = z.object({
  results: z.array(WordSuggestResultSchema),
  /** Terms left in today's suggest limit after this request. */
  remainingToday: z.number().int(),
});
export type WordSuggestResponse = z.infer<typeof WordSuggestResponseSchema>;
