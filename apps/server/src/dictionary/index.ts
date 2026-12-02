import type { DictionaryEntry } from '@lexi/shared';
import { env } from '../config/env.js';
import { prisma, Prisma } from '../lib/prisma.js';
import { CachedDictionary, type DictionaryCache } from './cachedDictionary.js';
import { FreeDictionaryProvider } from './freeDictionary.js';

/** DictionaryEntry table as the lookup cache. */
export const prismaDictionaryCache: DictionaryCache = {
  get: (term) =>
    prisma.dictionaryEntry.findUnique({
      where: { term },
      select: { payload: true, notFound: true, fetchedAt: true },
    }),
  async put(term, entry: DictionaryEntry | null, fetchedAt) {
    const data = {
      payload: entry ? (entry as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
      notFound: entry === null,
      fetchedAt,
    };
    await prisma.dictionaryEntry.upsert({
      where: { term },
      create: { term, ...data },
      update: data,
    });
  },
};

/** The configured dictionary, or null when DICTIONARY_PROVIDER=none. */
export const dictionary: CachedDictionary | null =
  env.DICTIONARY_PROVIDER === 'freedictionary'
    ? new CachedDictionary(new FreeDictionaryProvider(), prismaDictionaryCache)
    : null;

export type { LookupResult } from './cachedDictionary.js';
