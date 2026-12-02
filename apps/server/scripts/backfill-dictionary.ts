/**
 * Fills ONLY `phonetic` and `audioUrl` of existing words from the dictionary. It never
 * touches definitions, examples or translations, and only fills fields that are empty.
 * Lookups go through the cache and the rate limiter (max 2 in flight, spaced out).
 *
 *   npm run backfill:dictionary            # all words missing phonetic or audio
 *   npm run backfill:dictionary -- --dry   # show what would change
 */
import { dictionary } from '../src/dictionary/index.js';
import { prisma } from '../src/lib/prisma.js';

async function main() {
  const dry = process.argv.includes('--dry');
  if (!dictionary) {
    console.log('DICTIONARY_PROVIDER=none: nothing to do.');
    return;
  }
  const words = await prisma.word.findMany({
    where: { OR: [{ phonetic: null }, { audioUrl: null }] },
    select: { id: true, term: true, phonetic: true, audioUrl: true },
    orderBy: { createdAt: 'asc' },
  });
  console.log(`${words.length} word(s) without phonetic or audio${dry ? ' (dry run)' : ''}.`);

  const counts = { updated: 0, notFound: 0, failed: 0, nothingNew: 0 };
  for (const word of words) {
    const result = await dictionary.lookup(word.term);
    if (result.status !== 'found') {
      counts[result.status === 'notFound' ? 'notFound' : 'failed'] += 1;
      console.log(
        `  ${word.term}: ${result.status === 'failed' ? `failed (${result.error})` : 'not found'}`,
      );
      continue;
    }
    const data = {
      ...(word.phonetic === null && result.entry.phonetic
        ? { phonetic: result.entry.phonetic }
        : {}),
      ...(word.audioUrl === null && result.entry.audioUrl
        ? { audioUrl: result.entry.audioUrl }
        : {}),
    };
    if (Object.keys(data).length === 0) {
      counts.nothingNew += 1;
      continue;
    }
    if (!dry) await prisma.word.update({ where: { id: word.id }, data });
    counts.updated += 1;
    console.log(`  ${word.term}: ${Object.keys(data).join(', ')}`);
  }
  console.log(
    `Done. ${dry ? 'Would update' : 'Updated'} ${counts.updated}, not found ${counts.notFound}, failed ${counts.failed}, nothing new ${counts.nothingNew}.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
