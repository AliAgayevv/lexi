import { ERROR_CODES, mnemonicOptions, type MnemonicSuggestResponse } from '@lexi/shared';
import { aiProvider } from '../ai/index.js';
import { AppError } from '../lib/errors.js';
import { recordAiCalls, suggestTermsOn } from './aiCallService.js';
import { dayContext } from './sessionService.js';
import { getSettings } from './settingsService.js';
import { checkSuggestLimit, languageName } from './suggestService.js';
import { getWord } from './wordService.js';

/**
 * POST /api/ai/mnemonic: one AI call (purpose MNEMONIC) for two memory-hint options. It
 * counts as one term toward the daily suggestion limit. Nothing is saved: the user picks,
 * edits and saves a hint through the normal word update.
 */
export async function suggestMnemonic(
  wordId: string,
  now = new Date(),
): Promise<MnemonicSuggestResponse> {
  if (!aiProvider) {
    throw new AppError(503, ERROR_CODES.AI_UNAVAILABLE, 'AI suggestions are turned off');
  }
  const word = await getWord(wordId);
  const ctx = await dayContext(now);
  const settings = await getSettings();
  const remainingToday = checkSuggestLimit(
    1,
    await suggestTermsOn(ctx.day),
    settings.dailySuggestLimit,
  );

  const result = await aiProvider.mnemonicHints(
    {
      term: word.term,
      definition: word.definition,
      partOfSpeech: word.partOfSpeech,
      nativeLanguage: languageName(settings.nativeLanguage),
    },
    { maxAttempts: 2 },
  );
  await recordAiCalls('MNEMONIC', ctx.day, result, 1);
  if (!result.ok) {
    throw new AppError(
      502,
      ERROR_CODES.AI_UNAVAILABLE,
      'Hints are unavailable right now. Try again, or write your own.',
    );
  }
  return { options: mnemonicOptions(result.mnemonic), remainingToday };
}
