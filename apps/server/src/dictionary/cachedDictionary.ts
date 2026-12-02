import { DictionaryEntrySchema, normalizeTerm, type DictionaryEntry } from '@lexi/shared';
import type { DictionaryProvider } from './DictionaryProvider.js';

const DAY_MS = 86_400_000;

export interface DictionaryCacheRow {
  payload: unknown;
  notFound: boolean;
  fetchedAt: Date;
}

export interface DictionaryCache {
  get(term: string): Promise<DictionaryCacheRow | null>;
  put(term: string, entry: DictionaryEntry | null, fetchedAt: Date): Promise<void>;
}

export interface DictionaryOptions {
  timeoutMs: number;
  maxConcurrent: number;
  /** Minimum gap between the starts of two requests (bulk lookups). */
  spacingMs: number;
  foundTtlMs: number;
  notFoundTtlMs: number;
  now: () => Date;
}

export const DEFAULT_DICTIONARY_OPTIONS: DictionaryOptions = {
  timeoutMs: 5000,
  maxConcurrent: 2,
  spacingMs: 300,
  foundTtlMs: 30 * DAY_MS,
  notFoundTtlMs: 7 * DAY_MS,
  now: () => new Date(),
};

/** found: entry; notFound: the dictionary has no such word; failed: we couldn't ask it. */
export type LookupResult =
  | { status: 'found'; entry: DictionaryEntry }
  | { status: 'notFound' }
  | { status: 'failed'; error: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Cache-first lookups with a timeout, at most `maxConcurrent` requests in flight and a
 * small gap between request starts — the Free Dictionary API is a free community service
 * without a documented rate limit. Never throws: callers fall back to AI-only on `failed`.
 */
export class CachedDictionary {
  private readonly opts: DictionaryOptions;
  private active = 0;
  private readonly waiting: (() => void)[] = [];
  private nextStart = 0;

  constructor(
    private readonly provider: DictionaryProvider,
    private readonly cache: DictionaryCache,
    options: Partial<DictionaryOptions> = {},
  ) {
    this.opts = { ...DEFAULT_DICTIONARY_OPTIONS, ...options };
  }

  async lookup(term: string): Promise<LookupResult> {
    const key = normalizeTerm(term);
    if (key === '') return { status: 'notFound' };
    try {
      const cached = await this.fromCache(key);
      if (cached) return cached;
    } catch {
      // A cache failure must not block the lookup.
    }

    let entry: DictionaryEntry | null;
    try {
      entry = await this.limited(() => this.fetchWithTimeout(key));
    } catch (error) {
      return { status: 'failed', error: error instanceof Error ? error.message : String(error) };
    }
    try {
      await this.cache.put(key, entry, this.opts.now());
    } catch {
      // Not cached this time; the result is still good.
    }
    return entry ? { status: 'found', entry } : { status: 'notFound' };
  }

  private async fromCache(key: string): Promise<LookupResult | null> {
    const row = await this.cache.get(key);
    if (!row) return null;
    const age = this.opts.now().getTime() - row.fetchedAt.getTime();
    if (row.notFound) return age < this.opts.notFoundTtlMs ? { status: 'notFound' } : null;
    if (age >= this.opts.foundTtlMs) return null;
    const parsed = DictionaryEntrySchema.safeParse(row.payload);
    return parsed.success ? { status: 'found', entry: parsed.data } : null;
  }

  private async fetchWithTimeout(key: string): Promise<DictionaryEntry | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.opts.timeoutMs);
    try {
      return await this.provider.lookup(key, controller.signal);
    } finally {
      clearTimeout(timer);
    }
  }

  private async limited<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.opts.maxConcurrent) {
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }
    this.active += 1;
    try {
      const now = Date.now();
      const start = Math.max(now, this.nextStart);
      this.nextStart = start + this.opts.spacingMs;
      if (start > now) await sleep(start - now);
      return await fn();
    } finally {
      this.active -= 1;
      this.waiting.shift()?.();
    }
  }
}
