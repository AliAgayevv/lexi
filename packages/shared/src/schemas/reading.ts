import { z } from 'zod';
import { IsoDateTimeSchema } from './common.js';

/** What the model returns (no limits: also the structured-output schema). */
export const ReadingModelSchema = z.object({
  title: z.string(),
  paragraphs: z.array(z.string()),
  targets: z.array(z.object({ term: z.string(), surfaceForms: z.array(z.string()) })),
  questions: z.array(
    z.object({
      question: z.string(),
      options: z.array(z.string()),
      answerIndex: z.number().int(),
    }),
  ),
});
export type ReadingModel = z.infer<typeof ReadingModelSchema>;

export const ReadingQuestionSchema = z.object({
  question: z.string(),
  options: z.array(z.string()).length(3),
  answerIndex: z.number().int().min(0).max(2),
});
export type ReadingQuestion = z.infer<typeof ReadingQuestionSchema>;

export const ReadingTargetSchema = z.object({
  wordId: z.string(),
  term: z.string(),
  definition: z.string(),
  translation: z.string().nullable(),
  /** Forms to underline (the term plus inflections the text uses). */
  surfaceForms: z.array(z.string()),
  /** False if the word does not appear in the text: it is not underlined or logged. */
  found: z.boolean(),
});
export type ReadingTarget = z.infer<typeof ReadingTargetSchema>;

/** Stored in ReadingPassage.payload. */
export const ReadingPayloadSchema = z.object({
  title: z.string(),
  paragraphs: z.array(z.string()).min(1),
  targets: z.array(ReadingTargetSchema),
  questions: z.array(ReadingQuestionSchema).length(2),
});
export type ReadingPayload = z.infer<typeof ReadingPayloadSchema>;

export const ReadingPassageSchema = ReadingPayloadSchema.extend({
  id: z.string(),
  day: z.string(),
  topic: z.string(),
  completed: z.boolean(),
  createdAt: IsoDateTimeSchema,
});
export type ReadingPassage = z.infer<typeof ReadingPassageSchema>;

export const ReadingTodayResponseSchema = z.object({
  /** Today's latest passage, if one was generated. */
  passage: ReadingPassageSchema.nullable(),
  /** Enough recent words for a passage (at least 3). */
  available: z.boolean(),
  /** Passages left today ("New text" included). */
  remainingToday: z.number().int(),
  aiConfigured: z.boolean(),
});
export type ReadingTodayResponse = z.infer<typeof ReadingTodayResponseSchema>;
