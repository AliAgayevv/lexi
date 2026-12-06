/**
 * Fills `frequencyRank` of existing words from the bundled subtitle frequency list (local,
 * no network, no AI). Recomputes every word, so it also picks up list or lemmatizer changes.
 *
 *   npm run backfill:frequency            # update all words
 *   npm run backfill:frequency -- --dry   # show what would change
 */
import { frequencyBand, FREQUENCY_BAND_LABELS } from '@lexi/shared';
import { frequencyRankOf } from '@lexi/shared/frequency';
import { prisma } from '../src/lib/prisma.js';

async function main() {
  const dry = process.argv.includes('--dry');
  const words = await prisma.word.findMany({
    select: { id: true, term: true, entryType: true, frequencyRank: true },
    orderBy: { createdAt: 'asc' },
  });
  console.log(`${words.length} word(s)${dry ? ' (dry run)' : ''}.`);
  let changed = 0;
  for (const word of words) {
    const rank = frequencyRankOf(word.term, word.entryType);
    if (rank === word.frequencyRank) continue;
    changed += 1;
    const band = frequencyBand(rank, word.entryType);
    console.log(`  ${word.term}: ${rank ?? '—'}${band ? ` (${FREQUENCY_BAND_LABELS[band]})` : ''}`);
    if (!dry) await prisma.word.update({ where: { id: word.id }, data: { frequencyRank: rank } });
  }
  console.log(`Done. ${dry ? 'Would update' : 'Updated'} ${changed}.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
