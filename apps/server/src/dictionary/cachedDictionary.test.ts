import type { DictionaryEntry } from '@lexi/shared';
import { describe, expect, it, vi } from 'vitest';
import {
  CachedDictionary,
  type DictionaryCache,
  type DictionaryCacheRow,
} from './cachedDictionary.js';
import type { DictionaryProvider } from './DictionaryProvider.js';

const NOW = new Date('2026-12-02T12:00:00Z');
const DAY = 86_400_000;
const entry: DictionaryEntry = {
  term: 'candid',
  senses: [{ partOfSpeech: 'adjective', definition: 'honest' }],
  source: 'freedictionary',
};

function memoryCache(rows: Record<string, DictionaryCacheRow> = {}) {
  const put = vi.fn(async (term: string, e: DictionaryEntry | null, fetchedAt: Date) => {
    rows[term] = { payload: e, notFound: e === null, fetchedAt };
  });
  const cache: DictionaryCache = { get: async (t) => rows[t] ?? null, put };
  return { cache, put, rows };
}

const provider = (impl: DictionaryProvider['lookup']): DictionaryProvider => ({
  name: 'freedictionary',
  lookup: vi.fn(impl),
});

const options = { now: () => NOW, spacingMs: 0 };

describe('CachedDictionary', () => {
  it('fetches, caches, and serves the next lookup from the cache', async () => {
    const p = provider(async () => entry);
    const { cache, put } = memoryCache();
    const dict = new CachedDictionary(p, cache, options);
    expect(await dict.lookup(' Candid ')).toEqual({ status: 'found', entry });
    expect(await dict.lookup('candid')).toEqual({ status: 'found', entry });
    expect(p.lookup).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledWith('candid', entry, NOW);
  });

  it('refetches a found entry after 30 days', async () => {
    const p = provider(async () => entry);
    const { cache } = memoryCache({
      candid: { payload: entry, notFound: false, fetchedAt: new Date(NOW.getTime() - 31 * DAY) },
    });
    await new CachedDictionary(p, cache, options).lookup('candid');
    expect(p.lookup).toHaveBeenCalledTimes(1);
  });

  it('caches not-found for 7 days', async () => {
    const p = provider(async () => null);
    const fresh = memoryCache({
      zzz: { payload: null, notFound: true, fetchedAt: new Date(NOW.getTime() - 6 * DAY) },
    });
    expect(await new CachedDictionary(p, fresh.cache, options).lookup('zzz')).toEqual({
      status: 'notFound',
    });
    expect(p.lookup).not.toHaveBeenCalled();

    const stale = memoryCache({
      zzz: { payload: null, notFound: true, fetchedAt: new Date(NOW.getTime() - 8 * DAY) },
    });
    await new CachedDictionary(p, stale.cache, options).lookup('zzz');
    expect(p.lookup).toHaveBeenCalledTimes(1);
    expect(stale.rows.zzz?.notFound).toBe(true);
  });

  it('reports a timeout as failed and does not cache it', async () => {
    const p = provider(
      (_term, signal) =>
        new Promise((_resolve, reject) =>
          signal.addEventListener('abort', () => reject(new Error('aborted'))),
        ),
    );
    const { cache, put } = memoryCache();
    const result = await new CachedDictionary(p, cache, { ...options, timeoutMs: 20 }).lookup(
      'candid',
    );
    expect(result.status).toBe('failed');
    expect(put).not.toHaveBeenCalled();
  });

  it('still answers when the cache itself fails', async () => {
    const p = provider(async () => entry);
    const cache: DictionaryCache = {
      get: async () => {
        throw new Error('db down');
      },
      put: async () => {
        throw new Error('db down');
      },
    };
    expect(await new CachedDictionary(p, cache, options).lookup('candid')).toEqual({
      status: 'found',
      entry,
    });
  });

  it('keeps at most two requests in flight', async () => {
    let active = 0;
    let peak = 0;
    const p = provider(async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 10));
      active -= 1;
      return entry;
    });
    const dict = new CachedDictionary(p, memoryCache().cache, options);
    await Promise.all(['a1', 'b2', 'c3', 'd4', 'e5'].map((t) => dict.lookup(t)));
    expect(peak).toBe(2);
    expect(p.lookup).toHaveBeenCalledTimes(5);
  });
});
