import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  FreeDictionaryProvider,
  normalizeAudioUrl,
  normalizeFreeDictionary,
} from './freeDictionary.js';

const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'));

describe('normalizeFreeDictionary', () => {
  it('flattens senses across meanings, skipping empty definitions', () => {
    const entry = normalizeFreeDictionary('candid', fixture('candid'));
    expect(entry?.senses).toEqual([
      {
        partOfSpeech: 'adjective',
        definition: 'Straightforward, open and sincere; honest.',
        example: 'a candid account of her years in politics',
      },
      {
        partOfSpeech: 'adjective',
        definition: 'Not posed or rehearsed.',
        example: 'a candid photo',
      },
      { partOfSpeech: 'noun', definition: 'A photograph taken without the subject posing.' },
    ]);
    expect(entry).toMatchObject({
      term: 'candid',
      source: 'freedictionary',
      sourceUrl: 'https://en.wiktionary.org/wiki/candid',
    });
  });

  it('prefers the US recording and uses its phonetic text', () => {
    const entry = normalizeFreeDictionary('candid', fixture('candid'));
    expect(entry?.audioUrl).toBe(
      'https://api.dictionaryapi.dev/media/pronunciations/en/candid-us.mp3',
    );
    expect(entry?.phonetic).toBe('/ˈkændɪd/');
  });

  it('falls back to the UK recording, made absolute', () => {
    const [first] = fixture('candid') as { phonetics: { audio?: string }[] }[];
    if (!first) throw new Error('fixture');
    const data = [
      { ...first, phonetics: first.phonetics.filter((p) => !p.audio?.includes('-us')) },
    ];
    expect(normalizeFreeDictionary('candid', data)?.audioUrl).toBe(
      'https://ssl.gstatic.com/dictionary/static/sounds/20200429/candid--_gb_1.mp3',
    );
  });

  it('works without audio and without a top-level phonetic', () => {
    const entry = normalizeFreeDictionary('lather', fixture('lather-no-audio'));
    expect(entry?.audioUrl).toBeUndefined();
    expect(entry?.phonetic).toBe('/ˈlɑːðə/');
    expect(entry?.senses).toHaveLength(2);
  });

  it('returns null for a not-found body or an unexpected shape', () => {
    expect(normalizeFreeDictionary('zzz', fixture('not-found'))).toBeNull();
    expect(normalizeFreeDictionary('zzz', [])).toBeNull();
    expect(normalizeFreeDictionary('zzz', [{ word: 'zzz', meanings: [] }])).toBeNull();
  });
});

describe('normalizeAudioUrl', () => {
  it('handles protocol-relative, http and junk values', () => {
    expect(normalizeAudioUrl('//ssl.gstatic.com/a.mp3')).toBe('https://ssl.gstatic.com/a.mp3');
    expect(normalizeAudioUrl('http://x.test/a.mp3')).toBe('https://x.test/a.mp3');
    expect(normalizeAudioUrl('')).toBeUndefined();
    expect(normalizeAudioUrl('javascript:alert(1)')).toBeUndefined();
  });
});

describe('FreeDictionaryProvider', () => {
  const respond = (status: number, body: unknown) =>
    vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

  it('maps 404 to null (not found)', async () => {
    const provider = new FreeDictionaryProvider(respond(404, fixture('not-found')));
    expect(await provider.lookup('zzz', new AbortController().signal)).toBeNull();
  });

  it('throws on other HTTP errors', async () => {
    const provider = new FreeDictionaryProvider(respond(503, {}));
    await expect(provider.lookup('candid', new AbortController().signal)).rejects.toThrow('503');
  });

  it('requests the encoded term and normalizes the body', async () => {
    const fetchFn = respond(200, fixture('candid'));
    const entry = await new FreeDictionaryProvider(fetchFn).lookup(
      'candid',
      new AbortController().signal,
    );
    expect(entry?.senses).toHaveLength(3);
    expect(vi.mocked(fetchFn).mock.calls[0]?.[0]).toBe(
      'https://api.dictionaryapi.dev/api/v2/entries/en/candid',
    );
  });
});
