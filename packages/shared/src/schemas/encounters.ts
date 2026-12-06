import { z } from 'zod';
import { ENCOUNTER_KINDS } from '../enums.js';
import { IsoDateTimeSchema } from './common.js';
import { CONTEXT_SENTENCE_MAX, SOURCE_TITLE_MAX } from './words.js';

export const EncounterSchema = z.object({
  id: z.string(),
  kind: z.enum(ENCOUNTER_KINDS),
  sourceTitle: z.string().nullable(),
  contextSentence: z.string().nullable(),
  createdAt: IsoDateTimeSchema,
});
export type Encounter = z.infer<typeof EncounterSchema>;

/** "I met it again": a WILD encounter, optionally with where and the sentence. */
export const CreateEncounterBodySchema = z.object({
  sourceTitle: z
    .string()
    .trim()
    .max(SOURCE_TITLE_MAX)
    .nullish()
    .transform((v) => v || null),
  contextSentence: z
    .string()
    .trim()
    .max(CONTEXT_SENTENCE_MAX)
    .nullish()
    .transform((v) => v || null),
});
export type CreateEncounterBody = z.input<typeof CreateEncounterBodySchema>;

export const EncountersResponseSchema = z.object({
  /** "Seen N× outside reviews". */
  count: z.number().int(),
  /** The most recent ones, newest first. */
  encounters: z.array(EncounterSchema),
});
export type EncountersResponse = z.infer<typeof EncountersResponseSchema>;
