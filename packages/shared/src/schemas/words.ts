import { z } from 'zod';
import {
  CARD_STATES,
  DEFINITION_SOURCES,
  ENTRY_TYPES,
  SOURCE_TYPES,
  WORD_STATUSES,
} from '../enums.js';
import { IsoDateTimeSchema } from './common.js';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v == null || v === '' ? null : v));

export const TRANSLATION_MAX = 60;
export const COLLOCATIONS_MAX = 3;
export const COLLOCATION_MAX = 40;
export const COLLOCATION_NOTE_MAX = 120;
export const ORIGIN_MAX = 200;
export const SOURCE_TITLE_MAX = 120;
export const CONTEXT_SENTENCE_MAX = 300;
export const MNEMONIC_MAX = 200;

export const CollocationsSchema = z
  .array(z.string().trim().min(1).max(COLLOCATION_MAX, `At most ${COLLOCATION_MAX} characters`))
  .max(COLLOCATIONS_MAX, `At most ${COLLOCATIONS_MAX} collocations`);

export const WordInputSchema = z.object({
  term: z.string().trim().min(1, 'Term is required').max(100),
  definition: z.string().trim().min(1, 'Definition is required').max(1000),
  examples: z
    .array(z.string().trim().min(1).max(500))
    .min(1, 'Add at least one example sentence')
    .max(3, 'At most 3 example sentences'),
  partOfSpeech: optionalText(40),
  notes: optionalText(2000),
  confusableGroup: optionalText(100),
  /** Short native-language meaning, e.g. "köpük" or "isteksiz, gönülsüz". */
  translation: optionalText(TRANSLATION_MAX),
  phonetic: optionalText(100),
  audioUrl: z
    .url({ protocol: /^https$/ })
    .max(500)
    .nullish()
    .transform((v) => v ?? null),
  /** Omitted on update = unchanged; omitted on create = MANUAL. */
  definitionSource: z.enum(DEFINITION_SOURCES).optional(),
  /** Omitted on update = unchanged; omitted on create = WORD. */
  entryType: z.enum(ENTRY_TYPES).optional(),
  /** IDIOM only (ignored otherwise): the literal origin or image behind it. */
  origin: optionalText(ORIGIN_MAX),
  /** Omitted on update = unchanged; omitted on create = []. */
  collocations: CollocationsSchema.optional(),
  l1Mismatch: z.boolean().optional(),
  /** E.g. "make a decision — not 'give a decision' (Turkish: karar vermek)". */
  collocationNote: optionalText(COLLOCATION_NOTE_MAX),
  sourceType: z
    .enum(SOURCE_TYPES)
    .nullish()
    .transform((v) => v ?? null),
  sourceTitle: optionalText(SOURCE_TITLE_MAX),
  /** The original sentence where the word was met. */
  contextSentence: optionalText(CONTEXT_SENTENCE_MAX),
  /** Memory hint, shown for leeches. */
  mnemonic: optionalText(MNEMONIC_MAX),
});
export type WordInput = z.input<typeof WordInputSchema>;
export type WordInputParsed = z.output<typeof WordInputSchema>;

export const CreateWordBodySchema = WordInputSchema.extend({
  /** Create even if a word with the same term exists. */
  allowDuplicate: z.boolean().optional().default(false),
});
export type CreateWordBody = z.input<typeof CreateWordBodySchema>;

export const UpdateWordBodySchema = WordInputSchema.partial();
export type UpdateWordBody = z.input<typeof UpdateWordBodySchema>;

export const BulkCreateBodySchema = z.object({
  words: z.array(WordInputSchema).min(1).max(200),
  /** If false, words whose term already exists are skipped and reported. */
  allowDuplicates: z.boolean().optional().default(false),
});
export type BulkCreateBody = z.input<typeof BulkCreateBodySchema>;

export const WordListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(WORD_STATUSES).optional(),
  entryType: z.enum(ENTRY_TYPES).optional(),
  sourceTitle: z.string().trim().min(1).max(SOURCE_TITLE_MAX).optional(),
});
export type WordListQuery = z.infer<typeof WordListQuerySchema>;

export const WordDtoSchema = z.object({
  id: z.string(),
  term: z.string(),
  definition: z.string(),
  examples: z.array(z.string()),
  partOfSpeech: z.string().nullable(),
  notes: z.string().nullable(),
  confusableGroup: z.string().nullable(),
  translation: z.string().nullable(),
  phonetic: z.string().nullable(),
  audioUrl: z.string().nullable(),
  definitionSource: z.enum(DEFINITION_SOURCES),
  entryType: z.enum(ENTRY_TYPES),
  origin: z.string().nullable(),
  collocations: z.array(z.string()),
  l1Mismatch: z.boolean(),
  collocationNote: z.string().nullable(),
  frequencyRank: z.number().int().nullable(),
  sourceType: z.enum(SOURCE_TYPES).nullable(),
  sourceTitle: z.string().nullable(),
  contextSentence: z.string().nullable(),
  isLeech: z.boolean(),
  mnemonic: z.string().nullable(),
  /** "Seen N× outside reviews". */
  encounterCount: z.number().int(),
  status: z.enum(WORD_STATUSES),
  state: z.enum(CARD_STATES),
  due: IsoDateTimeSchema,
  reps: z.number().int(),
  lapses: z.number().int(),
  stability: z.number(),
  introducedAt: IsoDateTimeSchema.nullable(),
  learnedAt: IsoDateTimeSchema.nullable(),
  createdAt: IsoDateTimeSchema,
});
export type WordDto = z.infer<typeof WordDtoSchema>;

export const WordCountsSchema = z.object({
  queued: z.number().int(),
  learning: z.number().int(),
  learned: z.number().int(),
});
export type WordCounts = z.infer<typeof WordCountsSchema>;

export const WordListResponseSchema = z.object({
  words: z.array(WordDtoSchema),
  counts: WordCountsSchema,
});
export type WordListResponse = z.infer<typeof WordListResponseSchema>;

export const WordResponseSchema = z.object({ word: WordDtoSchema });
export type WordResponse = z.infer<typeof WordResponseSchema>;

export const BulkCreateResponseSchema = z.object({
  created: z.number().int(),
  skippedDuplicates: z.array(z.string()),
  queueSize: z.number().int(),
});
export type BulkCreateResponse = z.infer<typeof BulkCreateResponseSchema>;

export const DuplicateCheckQuerySchema = z.object({ term: z.string().trim().min(1).max(100) });
export const DuplicateCheckResponseSchema = z.object({
  duplicates: z.array(
    z.object({ id: z.string(), term: z.string(), status: z.enum(WORD_STATUSES) }),
  ),
});
export type DuplicateCheckResponse = z.infer<typeof DuplicateCheckResponseSchema>;

export const BulkDuplicateCheckBodySchema = z.object({
  terms: z.array(z.string().trim().min(1).max(100)).min(1).max(500),
});
export type BulkDuplicateCheckBody = z.infer<typeof BulkDuplicateCheckBodySchema>;

export const BulkDuplicateCheckResponseSchema = z.object({
  /** Only the requested terms that already exist; `term` is echoed as sent. */
  duplicates: z.array(
    z.object({
      term: z.string(),
      matches: z.array(
        z.object({ id: z.string(), term: z.string(), status: z.enum(WORD_STATUSES) }),
      ),
    }),
  ),
});
export type BulkDuplicateCheckResponse = z.infer<typeof BulkDuplicateCheckResponseSchema>;

export const SourceTitlesResponseSchema = z.object({
  /** The 10 most recently used titles (Add form autocomplete). */
  recent: z.array(z.string()),
  /** Every title in use, A–Z (word list filter). */
  all: z.array(z.string()),
});
export type SourceTitlesResponse = z.infer<typeof SourceTitlesResponseSchema>;
