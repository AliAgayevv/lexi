import { z } from 'zod';
import { MNEMONIC_MAX } from './words.js';

/** What the model returns (no length limits: also the structured-output schema). */
export const MnemonicModelSchema = z.object({
  /** Word parts or a short story, only if the word really has meaningful parts. */
  parts: z.string().nullable(),
  /** Similar-sounding native-language word + a vivid image linking it to the meaning. */
  keyword: z.string().nullable(),
});
export type MnemonicModel = z.infer<typeof MnemonicModelSchema>;

export const MNEMONIC_KINDS = ['PARTS', 'KEYWORD'] as const;
export type MnemonicKind = (typeof MNEMONIC_KINDS)[number];

export const MnemonicOptionSchema = z.object({
  kind: z.enum(MNEMONIC_KINDS),
  text: z.string().min(1).max(MNEMONIC_MAX),
});
export type MnemonicOption = z.infer<typeof MnemonicOptionSchema>;

export const MnemonicSuggestBodySchema = z.object({ wordId: z.string().min(1).max(64) });
export type MnemonicSuggestBody = z.infer<typeof MnemonicSuggestBodySchema>;

export const MnemonicSuggestResponseSchema = z.object({
  /** Up to 2 options (word parts first); empty if the model had nothing usable. */
  options: z.array(MnemonicOptionSchema).max(2),
  /** Suggestions left today (shared with word-suggest). */
  remainingToday: z.number().int(),
});
export type MnemonicSuggestResponse = z.infer<typeof MnemonicSuggestResponseSchema>;

/** Model output → options: blanks and anything over 200 characters are dropped. */
export function mnemonicOptions(raw: MnemonicModel): MnemonicOption[] {
  const out: MnemonicOption[] = [];
  for (const [kind, text] of [
    ['PARTS', raw.parts],
    ['KEYWORD', raw.keyword],
  ] as const) {
    const t = text?.trim().replace(/\s+/g, ' ');
    if (t && t.length <= MNEMONIC_MAX) out.push({ kind, text: t });
  }
  return out;
}
