import type { DictionaryEntry, DictionarySense } from '@lexi/shared';
import { z } from 'zod';
import type { DictionaryProvider } from './DictionaryProvider.js';

const BASE_URL = 'https://api.dictionaryapi.dev/api/v2/entries/en/';
/** Senses kept per entry (the AI gets the first 8). */
const MAX_SENSES = 20;

/** The parts of a Free Dictionary API entry we use; everything else is ignored. */
const ApiEntrySchema = z.object({
  word: z.string(),
  phonetic: z.string().optional(),
  phonetics: z
    .array(z.object({ text: z.string().optional(), audio: z.string().optional() }))
    .optional()
    .default([]),
  meanings: z
    .array(
      z.object({
        partOfSpeech: z.string(),
        definitions: z.array(z.object({ definition: z.string(), example: z.string().optional() })),
      }),
    )
    .optional()
    .default([]),
  sourceUrls: z.array(z.string()).optional(),
});
const ApiResponseSchema = z.array(ApiEntrySchema);

/** "//ssl.gstatic.com/…" → "https://ssl.gstatic.com/…"; http is upgraded; anything else is dropped. */
export function normalizeAudioUrl(url: string | undefined): string | undefined {
  const u = url?.trim();
  if (!u) return undefined;
  if (u.startsWith('//')) return `https:${u}`;
  if (u.startsWith('https://')) return u;
  if (u.startsWith('http://')) return `https://${u.slice('http://'.length)}`;
  return undefined;
}

/** US recordings first, then UK, then any. */
function audioRank(url: string): number {
  if (/[-_]us[._-]/i.test(url)) return 0;
  if (/[-_](uk|gb)[._-]/i.test(url)) return 1;
  return 2;
}

/** Normalizes a Free Dictionary API response; null if it has no usable senses. */
export function normalizeFreeDictionary(term: string, data: unknown): DictionaryEntry | null {
  const parsed = ApiResponseSchema.safeParse(data);
  if (!parsed.success || parsed.data.length === 0) return null;
  const entries = parsed.data;

  const phonetics = entries.flatMap((e) => e.phonetics);
  const audio = phonetics
    .map((p) => ({ url: normalizeAudioUrl(p.audio), text: p.text?.trim() }))
    .filter((p): p is { url: string; text: string | undefined } => p.url !== undefined)
    .sort((a, b) => audioRank(a.url) - audioRank(b.url))[0];

  const phonetic =
    audio?.text ||
    entries.map((e) => e.phonetic?.trim()).find(Boolean) ||
    phonetics.map((p) => p.text?.trim()).find(Boolean);

  const senses: DictionarySense[] = entries
    .flatMap((e) => e.meanings)
    .flatMap((m) =>
      m.definitions.map((d) => ({
        partOfSpeech: m.partOfSpeech,
        definition: d.definition.trim(),
        ...(d.example?.trim() ? { example: d.example.trim() } : {}),
      })),
    )
    .filter((s) => s.definition !== '')
    .slice(0, MAX_SENSES);
  if (senses.length === 0) return null;

  const sourceUrl = entries.flatMap((e) => e.sourceUrls ?? [])[0];
  return {
    term: entries[0]?.word ?? term,
    ...(phonetic ? { phonetic } : {}),
    ...(audio ? { audioUrl: audio.url } : {}),
    senses,
    source: 'freedictionary',
    ...(sourceUrl ? { sourceUrl } : {}),
  };
}

/** https://dictionaryapi.dev — free, no key, data from Wiktionary. */
export class FreeDictionaryProvider implements DictionaryProvider {
  readonly name = 'freedictionary' as const;

  constructor(private readonly fetchFn: typeof fetch = fetch) {}

  async lookup(term: string, signal: AbortSignal): Promise<DictionaryEntry | null> {
    const res = await this.fetchFn(`${BASE_URL}${encodeURIComponent(term)}`, {
      signal,
      headers: { accept: 'application/json' },
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Free Dictionary API responded ${res.status}`);
    return normalizeFreeDictionary(term, await res.json());
  }
}
