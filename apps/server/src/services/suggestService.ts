import {
  ERROR_CODES,
  normalizeTerm,
  suggestionFromModel,
  type DictionaryEntry,
  type WordSuggestResponse,
  type WordSuggestResult,
} from '@lexi/shared';
import { aiProvider } from '../ai/index.js';
import type { AiProvider, AiUsage } from '../ai/AiProvider.js';
import { dictionary } from '../dictionary/index.js';
import type { LookupResult } from '../dictionary/cachedDictionary.js';
import { findConfusableCandidates, type CandidateWord } from '../domain/confusableCandidates.js';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { recordAiCalls, suggestTermsOn } from './aiCallService.js';
import { dayContext } from './sessionService.js';
import { getSettings } from './settingsService.js';

/** Senses passed to the AI per term. */
const MAX_CONTEXT_SENSES = 8;
const CANDIDATE_DEFINITION_CHARS = 80;

/** Throws 429 SUGGEST_LIMIT (with `remainingToday`) if the request needs more terms than are left. */
export function checkSuggestLimit(requested: number, usedToday: number, limit: number): number {
  const remaining = Math.max(0, limit - usedToday);
  if (requested > remaining) {
    throw new AppError(
      429,
      ERROR_CODES.SUGGEST_LIMIT,
      remaining === 0
        ? "Today's suggestion limit is reached."
        : `Only ${remaining} suggestion(s) left today.`,
      { remainingToday: remaining },
    );
  }
  return remaining - requested;
}

export function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code;
  } catch {
    return code;
  }
}

export interface SuggestDeps {
  provider: AiProvider;
  lookup: ((term: string) => Promise<LookupResult>) | null;
  words: readonly CandidateWord[];
}

/**
 * Dictionary (cache first) → candidate pre-filter → one AI call for all terms. The
 * dictionary never blocks: a failure or miss means AI-only, tagged "AI".
 */
export async function buildSuggestions(
  deps: SuggestDeps,
  terms: readonly string[],
  translateTo: string | null,
  nativeLanguage: string | null = null,
): Promise<{ results: WordSuggestResult[] | null; usage: AiUsage }> {
  const entries: (DictionaryEntry | null)[] = await Promise.all(
    terms.map(async (term) => {
      if (!deps.lookup) return null;
      try {
        const r = await deps.lookup(term);
        return r.status === 'found' ? r.entry : null;
      } catch {
        return null;
      }
    }),
  );

  const candidates = terms.map((term, i) =>
    findConfusableCandidates(term, entries[i]?.senses[0]?.partOfSpeech, deps.words),
  );

  const result = await deps.provider.suggestWordFields(
    {
      terms: terms.map((term, i) => ({
        term,
        ...(entries[i] ? { senses: entries[i].senses.slice(0, MAX_CONTEXT_SENSES) } : {}),
        candidates: (candidates[i] ?? []).map((c) => ({
          term: c.term,
          definition: c.definition.slice(0, CANDIDATE_DEFINITION_CHARS),
        })),
      })),
      translateTo,
      nativeLanguage,
    },
    { maxAttempts: 2 },
  );
  if (!result.ok) return { results: null, usage: result };

  const results = terms.map((term, i): WordSuggestResult => {
    const entry = entries[i] ?? null;
    const own = candidates[i] ?? [];
    const raw = result.suggestions[i];
    const suggestion = raw
      ? suggestionFromModel(
          raw,
          own.map((c) => c.term),
          { l1: nativeLanguage !== null },
        )
      : null;
    const byTerm = new Map(own.map((c) => [normalizeTerm(c.term), c]));
    return {
      term,
      source: entry ? 'DICTIONARY_AI' : 'AI',
      suggestion:
        suggestion && translateTo === null ? { ...suggestion, translation: null } : suggestion,
      phonetic: entry?.phonetic ?? null,
      audioUrl: entry?.audioUrl ?? null,
      senses: entry?.senses ?? [],
      similar: (suggestion?.confusableWith ?? []).flatMap((t) => {
        const c = byTerm.get(normalizeTerm(t));
        return c ? [{ id: c.id, term: c.term, confusableGroup: c.confusableGroup }] : [];
      }),
    };
  });
  return { results, usage: result };
}

/** POST /api/ai/word-suggest */
export async function suggestWords(
  rawTerms: readonly string[],
  now = new Date(),
): Promise<WordSuggestResponse> {
  if (!aiProvider) {
    throw new AppError(503, ERROR_CODES.AI_UNAVAILABLE, 'AI suggestions are turned off');
  }
  const seen = new Set<string>();
  const terms = rawTerms.filter((t) => {
    const key = normalizeTerm(t);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const ctx = await dayContext(now);
  const settings = await getSettings();
  const remainingAfter = checkSuggestLimit(
    terms.length,
    await suggestTermsOn(ctx.day),
    settings.dailySuggestLimit,
  );

  const dict = dictionary;
  const words = await prisma.word.findMany({
    select: { id: true, term: true, definition: true, partOfSpeech: true, confusableGroup: true },
  });
  const { results, usage } = await buildSuggestions(
    { provider: aiProvider, lookup: dict ? (t) => dict.lookup(t) : null, words },
    terms,
    settings.suggestTranslation ? languageName(settings.nativeLanguage) : null,
    languageName(settings.nativeLanguage),
  );
  await recordAiCalls('WORD_SUGGEST', ctx.day, usage, terms.length);
  if (!results) {
    throw new AppError(
      502,
      ERROR_CODES.AI_UNAVAILABLE,
      'Suggestions are unavailable right now. Try again, or fill the fields yourself.',
    );
  }
  return { results, remainingToday: remainingAfter };
}
